// Importa data/consolidated/ (catálogo principal, registros de origen y catálogo OSM) en una sola transacción.
// Recarga completa: borra y vuelve a insertar las tablas del catálogo, así que es idempotente y nunca deja cargas parciales.
// No usa ON CONFLICT a propósito: un ID repetido en los archivos es un error de integridad y debe abortar.
// Requiere los datos de referencia (bun run db:seed). Uso: bun run db:import
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { count } from "drizzle-orm";
import type { db as Db } from "../../src/db/client";
import { osmPlaces, places, placeSources } from "../../src/db/schema";

const DIR = "data/consolidated";
export const ARCHIVOS = { lugares: `${DIR}/lugares.ndjson`, osm: `${DIR}/osm/lugares_osm.ndjson`, correspondencia: `${DIR}/correspondencia.ndjson` };
const LOTE = 500; // filas por INSERT: ~12 000 parámetros, lejos del límite de 65 535 de PostgreSQL

type Origen = { id: string; fuente: string; nombre: string | null; categoria: string | null; subcategoria: string | null;
  estado_uso: string; motivos_estado: string[]; licencias: string[]; atribucion: string; datasets?: unknown };
type Lugar = Record<string, any> & { id: string; ancla: string; registros_origen: Origen[] };

const leer = (ruta: string) => readFileSync(ruta, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));
export const huellas = () => Object.values(ARCHIVOS).map((r) => createHash("sha256").update(readFileSync(r)).digest("hex"));

const ESTADOS = new Set(["recomendable", "contextual", "pendiente"]);
const estado = (e: string, id: string) => {
  if (!ESTADOS.has(e)) throw new Error(`${id}: estado «${e}» no importable (los excluidos no entran al catálogo)`);
  return e as "recomendable" | "contextual" | "pendiente";
};

const columnasLugar = (l: Lugar) => ({
  id: l.id, name: l.nombre, genericName: l.nombre_generico, category: l.categoria, subcategory: l.subcategoria,
  interests: l.intereses, activities: l.actividades, status: estado(l.estado_uso, l.id), statusReasons: l.motivos_estado,
  lat: l.lat, lon: l.lon, municipalityCode: l.municipio_cve, municipalityMethod: l.municipio_metodo,
  address: l.direccion, phones: l.telefonos, website: l.sitio_web, socialLinks: l.redes,
});

/** Convierte los archivos consolidados en filas; falla ante datos que no cumplen el contrato. */
export function mapear(lugares: Lugar[], osm: Lugar[]) {
  const filasLugares: (typeof places.$inferInsert)[] = [], filasOrigen: (typeof placeSources.$inferInsert)[] = [];
  for (const l of lugares) {
    if (!l.registros_origen.some((r) => r.id === l.ancla)) throw new Error(`${l.id}: el ancla no está entre sus registros`);
    filasLugares.push({ ...columnasLugar(l), anchorRecordId: l.ancla, sources: l.fuentes, statusReasonsResolved: l.motivos_resueltos_por_fusion,
      licenses: l.licencias, attributions: l.atribuciones, provenance: l.procedencia, conflicts: l.conflictos });
    for (const r of l.registros_origen) filasOrigen.push({
      recordId: r.id, placeId: l.id, sourceId: r.fuente, externalId: r.id.slice(r.fuente.length + 1), isAnchor: r.id === l.ancla,
      name: r.nombre, category: r.categoria, subcategory: r.subcategoria, recordStatus: estado(r.estado_uso, r.id),
      recordStatusReasons: r.motivos_estado, licenses: r.licencias, attribution: r.atribucion,
      overtureDatasets: (r.datasets as (typeof placeSources.$inferInsert)["overtureDatasets"]) ?? null,
    });
  }
  const filasOsm = osm.map((l): typeof osmPlaces.$inferInsert => {
    const [r] = l.registros_origen;
    if (l.registros_origen.length !== 1 || r!.fuente !== "osm") throw new Error(`${l.id}: el catálogo OSM admite un solo registro OSM por lugar`);
    return { ...columnasLugar(l), recordId: r!.id, license: l.licencias[0], attribution: l.atribuciones[0] };
  });
  return { filasLugares, filasOrigen, filasOsm };
}

/** Recarga las tres tablas en una transacción; cualquier error revierte todo. */
export async function importar(db: typeof Db, filas: ReturnType<typeof mapear>) {
  return db.transaction(async (tx) => {
    await tx.delete(placeSources);
    await tx.delete(places);
    await tx.delete(osmPlaces);
    const insertar = async <T>(tabla: typeof places | typeof placeSources | typeof osmPlaces, xs: T[]) => {
      for (let i = 0; i < xs.length; i += LOTE) await tx.insert(tabla).values(xs.slice(i, i + LOTE) as any);
    };
    await insertar(places, filas.filasLugares);
    await insertar(placeSources, filas.filasOrigen);
    await insertar(osmPlaces, filas.filasOsm);
    const total = async (t: typeof places | typeof placeSources | typeof osmPlaces) => (await tx.select({ n: count() }).from(t))[0]!.n;
    const conteos = { places: await total(places), place_sources: await total(placeSources), osm_places: await total(osmPlaces) };
    const esperado = { places: filas.filasLugares.length, place_sources: filas.filasOrigen.length, osm_places: filas.filasOsm.length };
    if (JSON.stringify(conteos) !== JSON.stringify(esperado)) throw new Error(`Conteos distintos: ${JSON.stringify({ conteos, esperado })}`);
    return conteos;
  });
}

if (import.meta.main) {
  const { db } = await import("../../src/db/client");
  const antes = huellas();
  const lugares: Lugar[] = leer(ARCHIVOS.lugares), osm: Lugar[] = leer(ARCHIVOS.osm);
  // La correspondencia debe cubrir exactamente los registros importados (los excluidos quedan sin lugar).
  const corr: { registro: string; lugar: string | null; catalogo: string }[] = leer(ARCHIVOS.correspondencia);
  const filas = mapear(lugares, osm);
  const enCorr = corr.filter((c) => c.catalogo === "principal").length, enOsm = corr.filter((c) => c.catalogo === "osm").length;
  if (enCorr !== filas.filasOrigen.length || enOsm !== filas.filasOsm.length) throw new Error("La correspondencia no coincide con los lugares");
  const conteos = await importar(db, filas);
  if (huellas().join() !== antes.join()) throw new Error("Los archivos de entrada cambiaron durante la importación");
  console.log(JSON.stringify({ ...conteos, excluidos_no_importados: corr.filter((c) => c.catalogo === "excluido").length }));
  await db.$client.close();
}
