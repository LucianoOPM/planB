// Carga inicial o reconstrucción del catálogo desde data/consolidated/: catálogo principal, registros de origen y catálogo OSM.
// NO es una sincronización: en una sola transacción borra y vuelve a insertar places, place_sources y osm_places.
// Si el catálogo ya tiene datos, exige --reconstruir para evitar borrados accidentales (p. ej. sobre datos enriquecidos).
// No usa ON CONFLICT a propósito: un ID repetido en los archivos es un error de integridad y debe abortar.
// Requiere las migraciones aplicadas (incluyen los datos de referencia). Uso: bun run db:import [-- --reconstruir]
import { readFileSync } from "node:fs";
import { count, eq } from "drizzle-orm";
import type { db as Db } from "../../src/db/client";
import { dataSources, osmPlaces, places, placeSources } from "../../src/db/schema";

const DIR = "data/consolidated";
const LOTE = 500; // filas por INSERT: ~12 000 parámetros, lejos del límite de 65 535 de PostgreSQL

type Origen = { id: string; fuente: string; nombre: string | null; categoria: string | null; subcategoria: string | null;
  estado_uso: string; motivos_estado: string[]; licencias: string[]; atribucion: string; datasets?: unknown };
type Lugar = Record<string, any> & { id: string; ancla: string; registros_origen: Origen[] };
export type Edicion = { fuente: string; edicion: string; fecha_consulta: string };

const leer = (ruta: string) => readFileSync(ruta, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));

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

type Resumen = { catalogo_principal: { lugares: number; registros_por_fuente_en_lugares: Record<string, number> }; catalogo_osm: { lugares: number } };

/** Rechaza archivos vacíos o incompletos: las filas deben coincidir con los conteos que escribió la consolidación. */
export function comprobarCompleto(filas: ReturnType<typeof mapear>, resumen: Resumen) {
  const esperado = [resumen.catalogo_principal.lugares, Object.values(resumen.catalogo_principal.registros_por_fuente_en_lugares).reduce((a, b) => a + b, 0), resumen.catalogo_osm.lugares];
  const leido = [filas.filasLugares.length, filas.filasOrigen.length, filas.filasOsm.length];
  if (!esperado.every((n) => n > 0) || leido.join() !== esperado.join())
    throw new Error(`Entrada vacía o incompleta: leídos ${leido.join("/")}, resumen.json indica ${esperado.join("/")} (lugares/registros/OSM)`);
}

/** Edición y fecha de consulta de cada fuente: primer registro de los archivos normalizados que usó la consolidación. */
export function ediciones(): Edicion[] {
  const { entrada } = JSON.parse(readFileSync(`${DIR}/resumen.json`, "utf8")) as { entrada: { ruta: string }[] };
  return entrada.filter((e) => e.ruta.startsWith("data/normalized/")).map((e) => {
    const texto = readFileSync(e.ruta, "utf8");
    const r = JSON.parse(texto.slice(0, texto.indexOf("\n")));
    if (!r.fuente || !r.fuente_edicion || !r.fecha_consulta) throw new Error(`${e.ruta}: sin fuente, edición o fecha de consulta`);
    return { fuente: r.fuente, edicion: r.fuente_edicion, fecha_consulta: r.fecha_consulta };
  });
}

/** Recarga las tres tablas y la edición de las fuentes en una transacción; cualquier error revierte todo. */
export async function importar(db: typeof Db, filas: ReturnType<typeof mapear>, eds: Edicion[]) {
  await db.transaction(async (tx) => {
    await tx.delete(placeSources);
    await tx.delete(places);
    await tx.delete(osmPlaces);
    for (let i = 0; i < filas.filasLugares.length; i += LOTE) await tx.insert(places).values(filas.filasLugares.slice(i, i + LOTE));
    for (let i = 0; i < filas.filasOrigen.length; i += LOTE) await tx.insert(placeSources).values(filas.filasOrigen.slice(i, i + LOTE));
    for (let i = 0; i < filas.filasOsm.length; i += LOTE) await tx.insert(osmPlaces).values(filas.filasOsm.slice(i, i + LOTE));
    for (const e of eds) {
      const r = await tx.update(dataSources).set({ edition: e.edicion, retrievedOn: e.fecha_consulta }).where(eq(dataSources.id, e.fuente)).returning();
      if (r.length !== 1) throw new Error(`Fuente «${e.fuente}» sin fila en data_sources: ¿faltan migraciones?`);
    }
  });
}

if (import.meta.main) {
  const { db } = await import("../../src/db/client");
  const filas = mapear(leer(`${DIR}/lugares.ndjson`), leer(`${DIR}/osm/lugares_osm.ndjson`));
  comprobarCompleto(filas, JSON.parse(readFileSync(`${DIR}/resumen.json`, "utf8")));
  const existentes = (await db.select({ n: count() }).from(places))[0]!.n + (await db.select({ n: count() }).from(osmPlaces))[0]!.n;
  if (existentes > 0 && !process.argv.includes("--reconstruir")) {
    console.error(`El catálogo ya tiene ${existentes} lugares. Esta herramienta lo borra y lo reconstruye; si es lo que quieres: bun run db:import -- --reconstruir`);
    process.exit(1);
  }
  await importar(db, filas, ediciones());
  console.log(JSON.stringify({ places: filas.filasLugares.length, place_sources: filas.filasOrigen.length, osm_places: filas.filasOsm.length }));
  await db.$client.close();
}
