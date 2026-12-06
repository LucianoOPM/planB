// Carga inicial o reconstrucción del catálogo desde data/consolidated/: catálogo principal, registros de origen, catálogo OSM y
// sus tablas hijas. NO es una sincronización incremental: en una sola transacción deja las tablas del catálogo iguales a los
// archivos (inserta o actualiza cada fila y borra las que ya no están). No borra tablas completas del catálogo para no
// arrastrar, por cascada, datos de otras tablas que referencien un registro de origen (enriquecimiento, D2/D3 en
// docs/VIABILIDAD.md §11.8): esas asociaciones deben referenciar place_sources.record_id u osm_places.record_id, estable ante
// fusiones y cambios de ancla, con ON DELETE NO ACTION/RESTRICT; si alguna se perdería, la importación se bloquea.
//
// Los archivos NDJSON conservan su contrato; la transformación al modelo relacional ocurre aquí (contactos, dirección,
// procedencia por campo, datasets, actividades). Las tablas hijas del catálogo se reconstruyen completas en la misma
// transacción (nada las referencia desde fuera). Un ID repetido en los archivos, un contrato incumplido o una derivación que
// no reproduce lo consolidado aborta antes de dejar nada escrito. Si el catálogo ya tiene datos, exige --reconstruir.
// Requiere las migraciones aplicadas (incluyen los datos de referencia). Uso: bun run db:import [-- --reconstruir] [--base=<nombre>]
import { readFileSync } from "node:fs";
import { count, eq, getColumns, getTableName, inArray, notInArray, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { db as Db } from "../../src/db/client";
import { validarConflictos } from "../../src/db/conflictos";
import { sitioPrincipal, validarContactos, type Contacto, type Contactos } from "../../src/db/contactos";
import {
  dataSources, osmPlaceActivities, osmPlaces, placeFieldSources, placeSourceDatasets, places, placeSources,
} from "../../src/db/schema";
import { CAMPOS_PROCEDENCIA, ESTADOS_USO, METODOS_MUNICIPIO, MOTIVOS_ESTADO, type TipoContacto } from "../../src/db/vocabularios";
import { normalizarTelefono } from "../deduplicar/comparar";

const DIR = "data/consolidated";
const LOTE = 500; // filas por INSERT: ~12 000 parámetros, lejos del límite de 65 535 de PostgreSQL

type Dataset = { dataset: string; record_id: string | null; license: string; update_time: string | null };
type Origen = { id: string; fuente: string; nombre: string | null; categoria: string | null; subcategoria: string | null;
  estado_uso: string; motivos_estado: string[]; licencias: string[]; atribucion: string; datasets?: Dataset[] };
type Lugar = Record<string, any> & { id: string; ancla: string; registros_origen: Origen[] };
export type Edicion = { fuente: string; edicion: string; fecha_consulta: string };

const leer = (ruta: string) => readFileSync(ruta, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));

const ESTADOS = new Set<string>(ESTADOS_USO);
const estado = (e: string, id: string) => {
  if (!ESTADOS.has(e)) throw new Error(`${id}: estado «${e}» no importable (los excluidos no entran al catálogo)`);
  return e as (typeof ESTADOS_USO)[number];
};

const MOTIVOS = new Set<string>(MOTIVOS_ESTADO);
/** Motivos de estado: del vocabulario, sin repetir. `noVacio` para los de un lugar, que siempre tiene alguno. */
function motivos(m: unknown, id: string, noVacio: boolean): (typeof MOTIVOS_ESTADO)[number][] {
  if (!Array.isArray(m)) throw new Error(`${id}: los motivos de estado deben ser una lista`);
  if (noVacio && !m.length) throw new Error(`${id}: un lugar necesita al menos un motivo de estado`);
  const vistos = new Set<string>();
  for (const x of m) {
    if (!MOTIVOS.has(x)) throw new Error(`${id}: motivo de estado «${String(x)}» fuera del vocabulario`);
    if (vistos.has(x)) throw new Error(`${id}: motivo de estado repetido «${x}»`);
    vistos.add(x);
  }
  return m as (typeof MOTIVOS_ESTADO)[number][];
}

// ---------- Transformaciones al modelo relacional ----------

/**
 * Código postal (D5): 5 dígitos tal cual; con un «\n» literal (o saltos de línea) pegado, se recupera quitándolo; todo lo
 * demás (`<<not-applicable>>`, 3 o 6 dígitos, decimales…) queda sin código. El texto original de la dirección no se toca.
 */
export function normalizarCp(cp: string | null | undefined): { valor: string | null; accion: "sin_dato" | "igual" | "recuperado" | "descartado" } {
  if (cp == null || cp === "") return { valor: null, accion: "sin_dato" };
  if (/^[0-9]{5}$/.test(cp)) return { valor: cp, accion: "igual" };
  const limpio = cp.replace(/\\n|[\r\n]/g, "").trim();
  return /^[0-9]{5}$/.test(limpio) ? { valor: limpio, accion: "recuperado" } : { valor: null, accion: "descartado" };
}

/** Fecha de un dataset: instante si trae zona horaria; fecha civil si no la trae (medianoche sin zona o solo fecha). Nunca se supone una zona. */
export function fechaDataset(v: string | null | undefined): { time: Date | null; date: string | null } {
  if (v == null || v === "") return { time: null, date: null };
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return { time: null, date: v };
  const sinZona = /^(\d{4}-\d{2}-\d{2})T00:00:00(?:\.0+)?$/.exec(v);
  if (sinZona) return { time: null, date: sinZona[1]! };
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/.test(v)) {
    const t = new Date(v);
    if (!Number.isNaN(t.getTime())) return { time: t, date: null };
  }
  throw new Error(`fecha «${v}»: sin zona horaria y con hora distinta de medianoche, o con formato desconocido; no se inventa un instante`);
}

const clasificarRed = (v: string): TipoContacto => {
  const host = v.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^(www|m|mobile)\./, "").split(/[/?#]/)[0]!;
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(host)) return "facebook";
  if (/(^|\.)instagram\.com$/.test(host)) return "instagram";
  if (/(^|\.)(twitter\.com|x\.com)$/.test(host)) return "twitter";
  return "other";
};

// Clave de duplicado dentro de un tipo: el teléfono por sus dígitos significativos (normalizarTelefono); una URL por esquema,
// «www.» y barras finales ignorados, conservando ruta y consulta (dos páginas del mismo sitio no son el mismo contacto).
const claveContacto = (tipo: TipoContacto, v: string) =>
  tipo === "phone" ? (normalizarTelefono(v) ?? v.trim()) : v.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^(www|m|mobile)\./, "").replace(/\/+$/, "");

/**
 * Teléfonos, sitios web y redes del lugar en `contacts`. Cada valor conserva su texto original y los registros que lo
 * aportan; un valor repetido (misma clave normalizada) se fusiona uniendo sus registros. El sitio web seleccionado por la
 * consolidación es el `primary`, y debe coincidir con `sitio_web` y con la procedencia `sitio_web`. `registros`: los del lugar
 * (catálogo principal); null en OSM, donde no hay procedencia por valor ni selección.
 */
export function construirContactos(l: Lugar, registros: ReadonlySet<string> | null): Contactos {
  const grupos = new Map<TipoContacto, Map<string, Contacto>>();
  const agregar = (tipo: TipoContacto, valor: string, fuentes: string[] | null, principal = false) => {
    const porClave = grupos.get(tipo) ?? new Map<string, Contacto>(); grupos.set(tipo, porClave);
    const k = claveContacto(tipo, valor);
    const c = porClave.get(k) ?? { value: valor, ...(fuentes ? { source_records: [] as string[] } : {}) };
    if (fuentes) for (const f of fuentes) if (!c.source_records!.includes(f)) c.source_records!.push(f);
    if (principal) c.primary = true;
    porClave.set(k, c);
  };
  const sel: string | null = l.sitio_web ?? null, procSitio: { registro: string } | null = l.procedencia?.sitio_web ?? null;
  if (registros) {
    if (sel && !(procSitio && registros.has(procSitio.registro))) throw new Error(`${l.id}: el sitio web seleccionado no tiene procedencia en un registro del lugar`);
    if (!sel && procSitio) throw new Error(`${l.id}: hay procedencia de sitio web sin sitio web seleccionado`);
    if (sel) agregar("website", sel, [procSitio!.registro], true);
    for (const c of l.conflictos ?? []) if (c.campo === "sitio_web") for (const v of c.valores) agregar("website", v.valor, [v.registro]);
  } else if (sel) agregar("website", sel, null);
  for (const t of l.telefonos ?? []) agregar("phone", t.valor, registros ? t.registros : null);
  for (const r of l.redes ?? []) agregar(clasificarRed(r.valor), r.valor, registros ? r.registros : null);
  const contactos = Object.fromEntries([...grupos].map(([tipo, m]) => [tipo, [...m.values()]])) as Contactos;
  try { validarContactos(contactos, registros); } catch (e) { throw new Error(`${l.id}: ${(e as Error).message}`); }
  if (registros && sel) {
    const p = sitioPrincipal(contactos);
    if (!p || p.value !== sel || !p.source_records!.includes(procSitio!.registro)) throw new Error(`${l.id}: el sitio web principal no coincide con el seleccionado ni con su procedencia`);
  }
  return contactos;
}

type Fila<T extends { $inferInsert: unknown }> = T["$inferInsert"];

const columnasLugar = (l: Lugar, avisos: Avisos) => {
  const d = l.direccion as { texto: string | null; calle: string | null; numero: string | null; colonia: string | null; cp: string | null } | null;
  const cp = normalizarCp(d?.cp);
  avisos.codigos_postales[cp.accion]++;
  if (d && !d.texto && (d.calle || d.numero || d.colonia || cp.valor)) throw new Error(`${l.id}: la dirección tiene componentes pero no texto`);
  if (l.municipio_metodo != null && !(METODOS_MUNICIPIO as readonly string[]).includes(l.municipio_metodo)) throw new Error(`${l.id}: método de municipio «${l.municipio_metodo}» fuera del vocabulario`);
  return {
    id: l.id, name: l.nombre, genericName: l.nombre_generico, category: l.categoria, subcategory: l.subcategoria,
    status: estado(l.estado_uso, l.id), statusReasons: motivos(l.motivos_estado, l.id, true),
    lat: l.lat, lon: l.lon, municipalityCode: l.municipio_cve, municipalityMethod: l.municipio_metodo,
    addressText: d?.texto ?? null, street: d?.calle ?? null, streetNumber: d?.numero ?? null, neighborhood: d?.colonia ?? null, postalCode: cp.valor,
  };
};

type Avisos = { codigos_postales: Record<"sin_dato" | "igual" | "recuperado" | "descartado", number>; datasets_duplicados_exactos: number };
/** Lo que debe cumplirse entre un lugar y los vocabularios de la base (se comprueba dentro de la transacción). */
export type Derivacion = {
  id: string; catalogo: "principal" | "osm"; categoria: string | null; subcategoria: string | null; intereses: string[];
  registros: { id: string; categoria: string | null; subcategoria: string | null; actividad: string | null }[];
  actividades: { clave: string; tipo: string; registro: string }[];
};

/** Convierte los archivos consolidados en filas; falla ante datos que no cumplen el contrato. */
export function mapear(lugares: Lugar[], osm: Lugar[]) {
  const avisos: Avisos = { codigos_postales: { sin_dato: 0, igual: 0, recuperado: 0, descartado: 0 }, datasets_duplicados_exactos: 0 };
  const filasLugares: Fila<typeof places>[] = [], filasOrigen: Fila<typeof placeSources>[] = [];
  const filasProcedencia: Fila<typeof placeFieldSources>[] = [], filasDatasets: Fila<typeof placeSourceDatasets>[] = [];
  const derivaciones: Derivacion[] = [];
  const campos = new Set<string>(CAMPOS_PROCEDENCIA);

  for (const l of lugares) {
    if (!l.registros_origen.some((r) => r.id === l.ancla)) throw new Error(`${l.id}: el ancla no está entre sus registros`);
    const ids = new Set(l.registros_origen.map((r) => r.id));
    if (ids.size !== l.registros_origen.length) throw new Error(`${l.id}: registros de origen repetidos`);
    const evidencia = new Map<string, string>();
    for (const a of l.actividades as { clave: string; tipo: string; evidencia: string; registro: string }[]) {
      if (a.tipo !== "inferida") throw new Error(`${l.id}: el catálogo principal solo deriva actividades inferidas de la categoría (${a.clave} es «${a.tipo}»)`);
      if (!ids.has(a.registro)) throw new Error(`${l.id}: la actividad ${a.clave} apunta a un registro ajeno (${a.registro})`);
      if (evidencia.has(a.registro)) throw new Error(`${l.id}: más de una actividad para ${a.registro}`);
      evidencia.set(a.registro, a.evidencia);
    }
    const resueltos = motivos(l.motivos_resueltos_por_fusion, l.id, false);
    let conflictos;
    try { conflictos = validarConflictos(l.conflictos, ids); } catch (e) { throw new Error(`${l.id}: ${(e as Error).message}`); }
    filasLugares.push({ ...columnasLugar(l, avisos), statusReasonsResolved: resueltos, contacts: construirContactos(l, ids), conflicts: conflictos });
    for (const r of l.registros_origen) {
      filasOrigen.push({
        recordId: r.id, placeId: l.id, sourceId: r.fuente, externalId: r.id.slice(r.fuente.length + 1), isAnchor: r.id === l.ancla,
        name: r.nombre, category: r.categoria, subcategory: r.subcategoria, recordStatus: estado(r.estado_uso, r.id),
        recordStatusReasons: motivos(r.motivos_estado, r.id, false), activityEvidence: evidencia.get(r.id) ?? null,
      });
      if (r.datasets && r.fuente !== "overture") throw new Error(`${r.id}: solo los registros de Overture traen datasets`);
      const vistos = new Map<string, { license: string; time: number | null; date: string | null }>();
      for (const d of r.datasets ?? []) {
        let f;
        try { f = fechaDataset(d.update_time); } catch (e) { throw new Error(`${r.id} (${d.dataset}): ${(e as Error).message}`); }
        const k = `${d.dataset}\u0000${d.record_id ?? ""}`, v = { license: d.license, time: f.time?.getTime() ?? null, date: f.date };
        const previo = vistos.get(k);
        if (previo) {
          if (previo.license !== v.license || previo.time !== v.time || previo.date !== v.date)
            throw new Error(`${r.id}: dos observaciones distintas del dataset ${d.dataset} comparten identificador; no se descarta ninguna en silencio`);
          avisos.datasets_duplicados_exactos++;
          continue;
        }
        vistos.set(k, v);
        filasDatasets.push({ recordId: r.id, dataset: d.dataset, providerRecordId: d.record_id, license: d.license, updateTime: f.time, updateDate: f.date });
      }
    }
    for (const [campo, p] of Object.entries(l.procedencia as Record<string, { registro: string; fuente: string } | null>)) {
      if (!campos.has(campo)) throw new Error(`${l.id}: campo de procedencia «${campo}» fuera del vocabulario`);
      if (!p) continue;
      if (!ids.has(p.registro)) throw new Error(`${l.id}: la procedencia de ${campo} apunta a un registro ajeno (${p.registro})`);
      if (!p.registro.startsWith(`${p.fuente}:`)) throw new Error(`${l.id}: la fuente de la procedencia de ${campo} no concuerda con ${p.registro}`);
      filasProcedencia.push({ placeId: l.id, field: campo as (typeof CAMPOS_PROCEDENCIA)[number], recordId: p.registro });
    }
    derivaciones.push({ id: l.id, catalogo: "principal", categoria: l.categoria, subcategoria: l.subcategoria, intereses: l.intereses,
      registros: l.registros_origen.map((r) => ({ id: r.id, categoria: r.categoria, subcategoria: r.subcategoria, actividad: evidencia.has(r.id) ? (l.actividades as { clave: string; registro: string }[]).find((a) => a.registro === r.id)!.clave : null })),
      actividades: l.actividades });
  }

  const filasActividadesOsm: Fila<typeof osmPlaceActivities>[] = [];
  const filasOsm = osm.map((l): Fila<typeof osmPlaces> => {
    const [r] = l.registros_origen;
    if (l.registros_origen.length !== 1 || r!.fuente !== "osm") throw new Error(`${l.id}: el catálogo OSM admite un solo registro OSM por lugar`);
    let inferida: { clave: string; evidencia: string } | null = null;
    for (const a of l.actividades as { clave: string; tipo: string; evidencia: string; registro: string }[]) {
      if (a.registro !== r!.id) throw new Error(`${l.id}: la actividad ${a.clave} apunta a un registro ajeno (${a.registro})`);
      if (a.tipo === "explicita") filasActividadesOsm.push({ osmPlaceId: l.id, activity: a.clave, evidence: a.evidencia });
      else if (a.tipo === "inferida") { if (inferida) throw new Error(`${l.id}: más de una actividad inferida`); inferida = a; }
      else throw new Error(`${l.id}: tipo de actividad «${a.tipo}» desconocido`);
    }
    derivaciones.push({ id: l.id, catalogo: "osm", categoria: l.categoria, subcategoria: l.subcategoria, intereses: l.intereses,
      registros: [{ id: r!.id, categoria: r!.categoria, subcategoria: r!.subcategoria, actividad: inferida?.clave ?? null }], actividades: l.actividades });
    return { ...columnasLugar(l, avisos), recordId: r!.id, activityEvidence: inferida?.evidencia ?? null, contacts: construirContactos(l, null) };
  });
  for (const [nombre, ids] of [["lugar", filasLugares.map((l) => l.id)], ["registro", filasOrigen.map((r) => r.recordId)], ["lugar OSM", filasOsm.map((l) => l.id)]] as const) {
    const vistos = new Set<string>();
    for (const id of ids) { if (vistos.has(id)) throw new Error(`ID de ${nombre} repetido: ${id}`); vistos.add(id); }
  }
  return { filasLugares, filasOrigen, filasProcedencia, filasDatasets, filasOsm, filasActividadesOsm, derivaciones, avisos };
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

// ---------- Clasificación de las tablas ----------
// Propias del catálogo: este importador las reconstruye; ninguna fila externa debe depender de ellas.
// De referencia (categories, interests, activities, municipalities, data_sources, category_*): las siembran las migraciones;
// el catálogo apunta a ellas y este importador solo actualiza la edición de las fuentes.
// De enriquecimiento (opening_hours, prices, events y los días y franjas de cada horario): no son del catálogo; referencian
// place_sources.record_id u osm_places.record_id con RESTRICT y están protegidas.
// Cualquier otra tabla con una clave hacia el catálogo (p. ej. una futura) se trata igual que la de enriquecimiento.
export const TABLAS_CATALOGO = ["places", "place_sources", "place_field_sources", "place_source_datasets", "osm_places", "osm_place_activities"] as const;
const CATALOGO = sql`(${sql.join(TABLAS_CATALOGO.map((t) => sql`${t}::regclass`), sql`, `)})`;

/**
 * Comprueba las claves foráneas de tablas ajenas al catálogo hacia él antes de reconstruirlo. Bloquea si una referencia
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

/**
 * Intereses y actividades no se guardan por lugar: se derivan de la categoría (category_interests, category_activities) y, en
 * OSM, de las explícitas. Comprueba que esa derivación reproduce exactamente lo consolidado: ni una actividad o interés de
 * más ni de menos, y que cada registro con actividad la tenga por su propia categoría.
 */
async function comprobarDerivaciones(tx: Tx, derivaciones: Derivacion[]) {
  const clave = (c: string | null, s: string | null) => `${c}/${s}`;
  const intereses = new Map<string, string[]>(), actividades = new Map<string, string>();
  for (const r of await tx.execute<{ category: string; subcategory: string; interest: string }>(sql`select category, subcategory, interest from category_interests order by 3`)) {
    const k = clave(r.category, r.subcategory); intereses.set(k, [...(intereses.get(k) ?? []), r.interest]);
  }
  for (const r of await tx.execute<{ category: string; subcategory: string; activity: string }>(sql`select category, subcategory, activity from category_activities`)) {
    const k = clave(r.category, r.subcategory);
    if (actividades.has(k)) throw new Error(`${k}: la categoría tiene más de una actividad; la derivación asume una`);
    actividades.set(k, r.activity);
  }
  const problemas: string[] = [];
  for (const d of derivaciones) {
    const esperados = d.categoria ? intereses.get(clave(d.categoria, d.subcategoria)) ?? [] : [];
    if ([...d.intereses].sort().join() !== esperados.join()) problemas.push(`${d.id}: intereses consolidados [${d.intereses}] ≠ derivados de su categoría [${esperados}]`);
    for (const r of d.registros) {
      const base = r.categoria ? actividades.get(clave(r.categoria, r.subcategoria)) ?? null : null;
      if (r.actividad !== base) problemas.push(`${r.id}: actividad consolidada ${r.actividad ?? "ninguna"} ≠ derivada de su categoría ${base ?? "ninguna"}`);
    }
    const explicitas = d.actividades.filter((a) => a.tipo === "explicita").map((a) => a.clave);
    const efectivas = new Set([...d.registros.map((r) => (r.categoria ? actividades.get(clave(r.categoria, r.subcategoria)) : null)).filter((a): a is string => !!a), ...explicitas]);
    const consolidadas = new Set(d.actividades.map((a) => a.clave));
    if (efectivas.size !== consolidadas.size || [...efectivas].some((a) => !consolidadas.has(a))) problemas.push(`${d.id}: actividades efectivas [${[...efectivas].sort()}] ≠ consolidadas [${[...consolidadas].sort()}]`);
  }
  if (problemas.length) throw new Error(`La derivación de intereses y actividades no reproduce lo consolidado (${problemas.length}):\n- ${problemas.slice(0, 15).join("\n- ")}`);
}

/**
 * Inserta o actualiza todas las columnas de cada fila, por lotes. Una fila existente solo se reescribe si alguna columna
 * cambió (IS DISTINCT FROM trata NULL como un valor): reimportar los mismos datos no genera versiones nuevas de fila.
 */
async function upsert(tx: Tx, tabla: typeof places | typeof placeSources | typeof osmPlaces, clave: PgColumn, filas: object[]) {
  const columnas = Object.entries(getColumns(tabla));
  const set = Object.fromEntries(columnas.map(([k, c]) => [k, sql.raw(`excluded."${c.name}"`)]));
  const lista = (prefijo: string) => sql.raw(columnas.map(([, c]) => `${prefijo}."${c.name}"`).join(", "));
  const setWhere = sql`(${lista(`"${getTableName(tabla)}"`)}) is distinct from (${lista("excluded")})`;
  // Los tipos de Drizzle no admiten una unión de tablas: las filas ya vienen tipadas de mapear().
  for (let i = 0; i < filas.length; i += LOTE) await tx.insert(tabla).values(filas.slice(i, i + LOTE) as never).onConflictDoUpdate({ target: clave, set: set as never, setWhere });
}
async function insertar(tx: Tx, tabla: typeof placeFieldSources | typeof placeSourceDatasets | typeof osmPlaceActivities, filas: object[]) {
  for (let i = 0; i < filas.length; i += LOTE) await tx.insert(tabla).values(filas.slice(i, i + LOTE) as never);
}

/**
 * Deja las tablas del catálogo iguales a los archivos y registra la edición de las fuentes en una transacción; cualquier
 * error (incluida una asociación que se perdería) revierte todo. Devuelve qué cambió respecto del catálogo anterior.
 */
export async function importar(db: typeof Db, filas: ReturnType<typeof mapear>, eds: Edicion[]) {
  return db.transaction(async (tx) => {
    await comprobarAsociaciones(tx, filas);
    await comprobarDerivaciones(tx, filas.derivaciones);
    const origenesAntes = await tx.select({ r: placeSources.recordId, l: placeSources.placeId, ancla: placeSources.isAnchor }).from(placeSources);
    const antes = new Map(origenesAntes.map((x) => [x.r, x.l]));
    const lugaresAntes = new Set((await tx.select({ id: places.id }).from(places)).map((x) => x.id));
    const osmAntes = new Set((await tx.select({ id: osmPlaces.id }).from(osmPlaces)).map((x) => x.id));
    const ids = { lugares: filas.filasLugares.map((l) => l.id), registros: filas.filasOrigen.map((r) => r.recordId), osm: filas.filasOsm.map((l) => l.id) };

    // Las tablas hijas se reconstruyen completas: nada externo las referencia, y la clave compuesta de procedencia impide
    // mover un registro a otro lugar mientras exista una fila que lo apunte con el lugar anterior. TRUNCATE (sin CASCADE:
    // si alguna tabla las referenciara, PostgreSQL lo rechaza) no deja filas muertas y es transaccional: un error posterior
    // las restituye. Toma un bloqueo exclusivo hasta el final de la transacción, aceptable en una reconstrucción manual.
    await tx.execute(sql`truncate table ${sql.identifier("place_field_sources")}, ${sql.identifier("place_source_datasets")}, ${sql.identifier("osm_place_activities")}`);
    // El índice único parcial admite un ancla por lugar y se comprueba fila a fila: se retira la marca solo de los registros
    // que dejan de ser ancla de su lugar actual (ancla nueva, otro lugar o registro retirado), así un cambio de ancla nunca
    // coincide con el anterior (sin desactivar nada). Los anclas que no cambian no se tocan.
    const anclaNueva = new Map(filas.filasOrigen.filter((r) => r.isAnchor).map((r) => [r.recordId, r.placeId]));
    const sueltos = origenesAntes.filter((x) => x.ancla && anclaNueva.get(x.r) !== x.l).map((x) => x.r);
    for (let i = 0; i < sueltos.length; i += LOTE) await tx.update(placeSources).set({ isAnchor: false }).where(inArray(placeSources.recordId, sueltos.slice(i, i + LOTE)));

    await upsert(tx, places, places.id, filas.filasLugares);
    await upsert(tx, placeSources, placeSources.recordId, filas.filasOrigen); // un registro fusionado pasa a su lugar nuevo
    await upsert(tx, osmPlaces, osmPlaces.id, filas.filasOsm);
    await tx.delete(placeSources).where(notInArray(placeSources.recordId, ids.registros));
    await tx.delete(places).where(notInArray(places.id, ids.lugares)); // ya sin registros: se movieron o se borraron arriba
    await tx.delete(osmPlaces).where(notInArray(osmPlaces.id, ids.osm));
    await insertar(tx, placeFieldSources, filas.filasProcedencia);
    await insertar(tx, placeSourceDatasets, filas.filasDatasets);
    await insertar(tx, osmPlaceActivities, filas.filasActividadesOsm);

    // La base garantiza a lo sumo un ancla por lugar; que haya exactamente una lo exige este importador.
    const sinAncla = await tx.execute<{ id: string }>(sql`select p.id from places p where not exists (select 1 from place_sources s where s.place_id = p.id and s.is_anchor) order by 1 limit 10`);
    if (sinAncla.length) throw new Error(`Lugares sin registro ancla tras la importación: ${sinAncla.map((x) => x.id).join(", ")}`);

    const fuentes = new Map((await tx.select({ id: dataSources.id, edition: dataSources.edition, retrievedOn: dataSources.retrievedOn }).from(dataSources)).map((f) => [f.id, f]));
    for (const e of eds) {
      const f = fuentes.get(e.fuente);
      if (!f) throw new Error(`Fuente «${e.fuente}» sin fila en data_sources: ¿faltan migraciones?`);
      if (f.edition !== e.edicion || f.retrievedOn !== e.fecha_consulta) await tx.update(dataSources).set({ edition: e.edicion, retrievedOn: e.fecha_consulta }).where(eq(dataSources.id, e.fuente));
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
  // Antes de escribir se informa la base efectiva; con --base=<nombre> se niega a escribir si no es esa.
  const base = (await db.execute<{ base: string }>(sql`select current_database() as base`))[0]!.base;
  const esperada = process.argv.find((x) => x.startsWith("--base="))?.slice(7);
  if (esperada && esperada !== base) { console.error(`La conexión apunta a «${base}», no a «${esperada}»; no se escribió nada.`); process.exit(1); }
  console.error(`Base de datos efectiva: ${base}`);
  const existentes = (await db.select({ n: count() }).from(places))[0]!.n + (await db.select({ n: count() }).from(osmPlaces))[0]!.n;
  if (existentes > 0 && !process.argv.includes("--reconstruir")) {
    console.error(`El catálogo ya tiene ${existentes} lugares. Esta herramienta lo reemplaza por el de data/consolidated/ (conserva las asociaciones por registro de origen o se bloquea); si es lo que quieres: bun run db:import -- --reconstruir`);
    process.exit(1);
  }
  const cambios = await importar(db, filas, ediciones());
  console.log(JSON.stringify({
    places: filas.filasLugares.length, place_sources: filas.filasOrigen.length, osm_places: filas.filasOsm.length,
    place_field_sources: filas.filasProcedencia.length, place_source_datasets: filas.filasDatasets.length, osm_place_activities: filas.filasActividadesOsm.length,
    avisos: filas.avisos, cambios,
  }));
  await db.$client.close();
}
