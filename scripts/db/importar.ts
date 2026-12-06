// Carga inicial o reconstrucción del catálogo desde data/consolidated/: catálogo principal, registros de origen y catálogo OSM.
// NO es una sincronización incremental: en una sola transacción deja places, place_sources y osm_places iguales a los archivos
// (inserta o actualiza cada fila y borra las que ya no están). No borra tablas completas para no arrastrar, por cascada,
// datos de otras tablas que referencien el catálogo (enriquecimiento, D2/D3 en docs/VIABILIDAD.md §11.8).
// Esas asociaciones deben referenciar el registro de origen (place_sources.record_id u osm_places.record_id), estable
// ante fusiones y cambios de ancla, con ON DELETE NO ACTION/RESTRICT; si alguna se perdería, la importación se bloquea.
// Un ID repetido en los archivos aborta antes de escribir. Si el catálogo ya tiene datos, exige --reconstruir.
// Requiere las migraciones aplicadas (incluyen los datos de referencia). Uso: bun run db:import [-- --reconstruir]
import { readFileSync } from "node:fs";
import { count, eq, getColumns, notInArray, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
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
  for (const [nombre, ids] of [["lugar", filasLugares.map((l) => l.id)], ["registro", filasOrigen.map((r) => r.recordId)], ["lugar OSM", filasOsm.map((l) => l.id)]] as const) {
    const vistos = new Set<string>();
    for (const id of ids) { if (vistos.has(id)) throw new Error(`ID de ${nombre} repetido: ${id}`); vistos.add(id); }
  }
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

type Tx = Parameters<Parameters<typeof Db.transaction>[0]>[0];
const CATALOGO = sql`('places'::regclass, 'place_sources'::regclass, 'osm_places'::regclass)`;

/**
 * Comprueba las claves foráneas de otras tablas hacia el catálogo antes de reconstruirlo. Bloquea si una referencia
 * un id interno (cambia al consolidar), si su ON DELETE borraría o desvincularía filas en silencio, o si algún registro
 * referenciado desaparece del catálogo nuevo. PostgreSQL vuelve a garantizarlo al borrar (NO ACTION/RESTRICT).
 */
async function comprobarAsociaciones(tx: Tx, filas: ReturnType<typeof mapear>) {
  const refs = await tx.execute<{ restriccion: string; tabla: string; columna: string; destino: string; accion: string; columnas: number }>(sql`
    select c.conname as restriccion, c.conrelid::regclass::text as tabla, a.attname as columna,
      c.confrelid::regclass::text || '.' || af.attname as destino, c.confdeltype::text as accion, cardinality(c.conkey) as columnas
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    join pg_attribute af on af.attrelid = c.confrelid and af.attnum = c.confkey[1]
    where c.contype = 'f' and c.confrelid in ${CATALOGO} and c.conrelid not in ${CATALOGO}`);
  const vigentes: Record<string, Set<string>> = {
    "place_sources.record_id": new Set(filas.filasOrigen.map((r) => r.recordId)),
    "osm_places.record_id": new Set(filas.filasOsm.map((r) => r.recordId)),
  };
  const problemas: string[] = [];
  for (const f of refs) {
    if (f.columnas !== 1 || !vigentes[f.destino]) {
      problemas.push(`${f.restriccion}: ${f.tabla} referencia ${f.destino}; las asociaciones deben referenciar place_sources.record_id u osm_places.record_id (los id de lugar cambian al consolidar)`);
      continue;
    }
    if (f.accion !== "a" && f.accion !== "r") {
      problemas.push(`${f.restriccion}: su ON DELETE borraría o desvincularía filas de ${f.tabla} en silencio; usar NO ACTION o RESTRICT`);
      continue;
    }
    const usados = await tx.execute<{ v: string }>(sql`select distinct ${sql.identifier(f.columna)} as v from ${sql.raw(f.tabla)} where ${sql.identifier(f.columna)} is not null`);
    const perdidos = usados.map((u) => u.v).filter((v) => !vigentes[f.destino]!.has(v)).sort();
    if (perdidos.length) problemas.push(`${f.tabla}.${f.columna}: ${perdidos.length} asociaciones con registros que ya no están en el catálogo (${perdidos.slice(0, 10).join(", ")}${perdidos.length > 10 ? ", …" : ""})`);
  }
  if (problemas.length) throw new Error(`Importación bloqueada para no perder asociaciones con el catálogo:\n- ${problemas.join("\n- ")}\nResuélvelas de forma explícita (corrigiendo la consolidación o eliminando esas asociaciones) y vuelve a importar.`);
}

/** Inserta o actualiza todas las columnas de cada fila, por lotes. */
async function upsert(tx: Tx, tabla: typeof places | typeof placeSources | typeof osmPlaces, clave: PgColumn, filas: object[]) {
  const set = Object.fromEntries(Object.entries(getColumns(tabla)).map(([k, c]) => [k, sql.raw(`excluded."${c.name}"`)]));
  // Los tipos de Drizzle no admiten una unión de tablas: las filas ya vienen tipadas de mapear().
  for (let i = 0; i < filas.length; i += LOTE) await tx.insert(tabla).values(filas.slice(i, i + LOTE) as never).onConflictDoUpdate({ target: clave, set: set as never });
}

/**
 * Deja las tres tablas iguales a los archivos y registra la edición de las fuentes en una transacción; cualquier error
 * (incluida una asociación que se perdería) revierte todo. Devuelve qué cambió respecto del catálogo anterior.
 */
export async function importar(db: typeof Db, filas: ReturnType<typeof mapear>, eds: Edicion[]) {
  return db.transaction(async (tx) => {
    await comprobarAsociaciones(tx, filas);
    const antes = new Map((await tx.select({ r: placeSources.recordId, l: placeSources.placeId }).from(placeSources)).map((x) => [x.r, x.l]));
    const lugaresAntes = new Set((await tx.select({ id: places.id }).from(places)).map((x) => x.id));
    const osmAntes = new Set((await tx.select({ id: osmPlaces.id }).from(osmPlaces)).map((x) => x.id));
    const ids = { lugares: filas.filasLugares.map((l) => l.id), registros: filas.filasOrigen.map((r) => r.recordId), osm: filas.filasOsm.map((l) => l.id) };

    await upsert(tx, places, places.id, filas.filasLugares);
    await upsert(tx, placeSources, placeSources.recordId, filas.filasOrigen); // un registro fusionado pasa a su lugar nuevo
    await upsert(tx, osmPlaces, osmPlaces.id, filas.filasOsm);
    await tx.delete(placeSources).where(notInArray(placeSources.recordId, ids.registros));
    await tx.delete(places).where(notInArray(places.id, ids.lugares)); // ya sin registros: se movieron o se borraron arriba
    await tx.delete(osmPlaces).where(notInArray(osmPlaces.id, ids.osm));
    for (const e of eds) {
      const r = await tx.update(dataSources).set({ edition: e.edicion, retrievedOn: e.fecha_consulta }).where(eq(dataSources.id, e.fuente)).returning();
      if (r.length !== 1) throw new Error(`Fuente «${e.fuente}» sin fila en data_sources: ¿faltan migraciones?`);
    }
    const nuevosLugares = new Set(ids.lugares), nuevosOsm = new Set(ids.osm), nuevosReg = new Set(ids.registros);
    return {
      lugares_nuevos: ids.lugares.filter((id) => !lugaresAntes.has(id)).length,
      lugares_eliminados: [...lugaresAntes].filter((id) => !nuevosLugares.has(id)).length,
      registros_nuevos: ids.registros.filter((id) => !antes.has(id)).length,
      registros_eliminados: [...antes.keys()].filter((id) => !nuevosReg.has(id)).length,
      registros_que_cambian_de_lugar: filas.filasOrigen.filter((r) => antes.has(r.recordId) && antes.get(r.recordId) !== r.placeId).length,
      osm_nuevos: ids.osm.filter((id) => !osmAntes.has(id)).length,
      osm_eliminados: [...osmAntes].filter((id) => !nuevosOsm.has(id)).length,
    };
  });
}

if (import.meta.main) {
  const { db } = await import("../../src/db/client");
  const filas = mapear(leer(`${DIR}/lugares.ndjson`), leer(`${DIR}/osm/lugares_osm.ndjson`));
  comprobarCompleto(filas, JSON.parse(readFileSync(`${DIR}/resumen.json`, "utf8")));
  const existentes = (await db.select({ n: count() }).from(places))[0]!.n + (await db.select({ n: count() }).from(osmPlaces))[0]!.n;
  if (existentes > 0 && !process.argv.includes("--reconstruir")) {
    console.error(`El catálogo ya tiene ${existentes} lugares. Esta herramienta lo reemplaza por el de data/consolidated/ (conserva las asociaciones por registro de origen o se bloquea); si es lo que quieres: bun run db:import -- --reconstruir`);
    process.exit(1);
  }
  const cambios = await importar(db, filas, ediciones());
  console.log(JSON.stringify({ places: filas.filasLugares.length, place_sources: filas.filasOrigen.length, osm_places: filas.filasOsm.length, cambios }));
  await db.$client.close();
}
