// Importa a PostgreSQL el enriquecimiento normalizado (data/enrichment/: horarios y precios; eventos todavía no).
// NO es parte de db:import: el catálogo base y el enriquecimiento tienen ciclos de actualización distintos.
//
// Todo se valida ANTES de escribir (archivos, formato, conteos contra resumen.json, horarios, importes, fechas, fuentes,
// claves repetidas); después, en una sola transacción, se comprueba que las fuentes estén registradas y que cada registro
// de origen exista, y se inserta o actualiza. Cualquier error revierte todo. Nunca se borra nada: lo que no aparece en
// los archivos se conserva (envejece según checked_on y la frecuencia de su fuente).
//
// Al actualizar una observación existente (misma fuente y referencia):
//   - una observación con checked_on anterior a la guardada se ignora (no se pisa lo más reciente con lo viejo);
//   - una que apunta a otro registro de origen se ignora y se informa (no se reasocia en silencio);
//   - lo desconocido no pisa lo conocido: los días sin dato conservan el horario guardado y source_date no se borra. Un horario
//     se guarda como días y franjas (opening_hour_days y opening_hour_slots); al actualizar, solo se sustituyen los días que la
//     observación nueva conoce, y la semana efectiva (guardada + nueva) se valida completa antes de escribir;
//   - checked_on solo cambia si el archivo trae una comprobación más reciente, nunca por reprocesar una caché.
// No decide qué fuente prevalece cuando varias describen el mismo lugar: las observaciones de fuentes distintas conviven.
//
// Antes de escribir, informa la base de datos efectiva (current_database()); con --base=<nombre> se niega a escribir si no es esa.
//
// Uso: bun run enriquecer:importar [-- --dir=data/enrichment] [--base=hangout]
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { db as Db } from "../../src/db/client";
import { validarMatch } from "../../src/db/match";
import { dataSources, openingHourDays, openingHourSlots, openingHours, osmPlaces, placeSources, prices } from "../../src/db/schema";
import { filasASemana, semanaAFilas, validarSemana, type Semana } from "../../src/db/semana";
import { PRECIO_UNIDADES } from "../../src/db/vocabularios";

/** Fuentes cuya reutilización está confirmada, por tipo de dato. Una fuente nueva se añade aquí al aprobarla. */
export const FUENTES_AUTORIZADAS = { horarios: ["alltheplaces", "sic", "osm"], precios: ["sic"] } as const;

// La semana viaja en el contrato intermedio (NDJSON); solo al escribir se reparte en días y franjas.
type FilaHorario = typeof openingHours.$inferInsert & { week: Semana };
type FilaPrecio = typeof prices.$inferInsert;
export type Entrada = { resumen: any; horarios: Record<string, any>[]; precios: Record<string, any>[]; eventos: Record<string, any>[] | null };
export type Validada = { horarios: FilaHorario[]; precios: FilaPrecio[] };

// ---------- Lectura ----------

function leerNdjson(ruta: string): Record<string, any>[] {
  return readFileSync(ruta, "utf8").split("\n").map((l, i) => [l, i + 1] as const).filter(([l]) => l.trim()).map(([l, i]) => {
    try { const x = JSON.parse(l); if (x && typeof x === "object" && !Array.isArray(x)) return x; } catch { /* se informa abajo */ }
    throw new Error(`${ruta}, línea ${i}: no es un objeto JSON válido (¿archivo truncado o dañado?)`);
  });
}

/** Lee los archivos del enriquecimiento. Falta cualquiera de los requeridos → error: nunca se interpreta como «sin datos». */
export function leerEntrada(dir: string): Entrada {
  const ruta = (f: string) => join(dir, f);
  const faltan = ["resumen.json", "opening_hours.ndjson", "prices.ndjson"].filter((f) => !existsSync(ruta(f)));
  if (faltan.length) throw new Error(`Faltan archivos en ${dir}: ${faltan.join(", ")}. Ejecuta bun run enriquecer:normalizar.`);
  let resumen: any;
  try { resumen = JSON.parse(readFileSync(ruta("resumen.json"), "utf8")); } catch { throw new Error(`${ruta("resumen.json")}: JSON inválido`); }
  return {
    resumen, horarios: leerNdjson(ruta("opening_hours.ndjson")), precios: leerNdjson(ruta("prices.ndjson")),
    eventos: existsSync(ruta("events.ndjson")) ? leerNdjson(ruta("events.ndjson")) : null,
  };
}

// ---------- Validación (sin base de datos) ----------

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fechaValida = (s: unknown): s is string => typeof s === "string" && FECHA.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
export const hoyLocal = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Monterrey" }).format(new Date());
const texto = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const MAX_CENTAVOS = 2_147_483_647; // límite de la columna integer
const UNIDADES: readonly string[] = PRECIO_UNIDADES;

const COMUNES = ["place_record_id", "osm_record_id", "match", "original_text", "source_id", "source_ref", "source_url", "source_date", "checked_on", "contexto"];
const CLAVES = { horarios: [...COMUNES, "week"], precios: [...COMUNES, "kind", "min_cents", "max_cents", "currency", "unit", "condition"] };

function matchValido(m: unknown) {
  try { validarMatch(m); return true; } catch { return false; }
}

/** Campos comunes a horarios y precios: destino único, procedencia, fuente autorizada y fechas. */
function validarComun(f: Record<string, any>, tipo: "horarios" | "precios", id: string, hoy: string, e: string[]) {
  for (const k of Object.keys(f)) if (!CLAVES[tipo].includes(k)) e.push(`${id}: campo desconocido «${k}»`);
  const destinos = [f.place_record_id, f.osm_record_id].filter((x) => x != null);
  if (destinos.length !== 1 || !destinos.every(texto)) e.push(`${id}: debe tener exactamente un registro de origen (place_record_id u osm_record_id)`);
  if (!texto(f.source_id) || !(FUENTES_AUTORIZADAS[tipo] as readonly string[]).includes(f.source_id)) e.push(`${id}: fuente «${f.source_id}» no autorizada para ${tipo}`);
  for (const k of ["source_ref", "source_url", "original_text"]) if (!texto(f[k])) e.push(`${id}: «${k}» vacío o ausente`);
  if (!matchValido(f.match)) e.push(`${id}: «match» inválido`);
  if (!fechaValida(f.checked_on)) e.push(`${id}: checked_on inválida (${f.checked_on})`);
  else if (f.checked_on > hoy) e.push(`${id}: checked_on ${f.checked_on} es futura`);
  if (f.source_date != null && (!fechaValida(f.source_date) || (fechaValida(f.checked_on) && f.source_date > f.checked_on))) e.push(`${id}: source_date inválida o posterior a checked_on (${f.source_date})`);
}

const comunes = (f: Record<string, any>) => ({
  placeRecordId: f.place_record_id ?? null, osmRecordId: f.osm_record_id ?? null, originalText: f.original_text, match: f.match,
  sourceId: f.source_id, sourceRef: f.source_ref, sourceUrl: f.source_url, sourceDate: f.source_date ?? null, checkedOn: f.checked_on,
});

const iguales = (a: Record<string, number>, b: Record<string, number>) => estable(a) === estable(b);
const contar = (xs: Record<string, any>[]) => xs.reduce<Record<string, number>>((a, x) => ((a[x.source_id] = (a[x.source_id] ?? 0) + 1), a), {});

/**
 * Valida el contenido completo y lo contrasta con resumen.json. Reúne todos los errores antes de fallar. Un archivo vacío
 * solo es válido si el resumen declara explícitamente cero registros de ese tipo.
 */
export function validarEntrada(entrada: Entrada, hoy = hoyLocal()): Validada {
  const e: string[] = [], { resumen, horarios, precios, eventos } = entrada;
  const s = resumen?.salida;
  if (!s || ![s.opening_hours, s.prices, s.events].every((n) => Number.isInteger(n) && n >= 0)) throw new Error("resumen.json: falta «salida» con los conteos de opening_hours, prices y events");

  // Eventos: todavía no hay fuente autorizada ni contrato de normalización; solo se acepta la ausencia declarada.
  if (s.events !== 0 || (eventos?.length ?? 0) > 0) e.push("eventos: no hay ninguna fuente de eventos autorizada; resumen.json debe declarar 0 y events.ndjson, si existe, estar vacío");
  if (horarios.length !== s.opening_hours) e.push(`opening_hours.ndjson tiene ${horarios.length} filas y resumen.json declara ${s.opening_hours}`);
  if (precios.length !== s.prices) e.push(`prices.ndjson tiene ${precios.length} filas y resumen.json declara ${s.prices}`);
  if (!iguales(contar(horarios), s.opening_hours_por_fuente ?? {})) e.push(`opening_hours por fuente (${JSON.stringify(contar(horarios))}) no coincide con resumen.json (${JSON.stringify(s.opening_hours_por_fuente)})`);
  if (!iguales(contar(precios), s.prices_por_fuente ?? {})) e.push(`prices por fuente (${JSON.stringify(contar(precios))}) no coincide con resumen.json (${JSON.stringify(s.prices_por_fuente)})`);

  // La fecha de comprobación de cada fuente con caché debe ser la de su adquisición declarada en el resumen.
  const obtenido: Record<string, string | undefined> = { alltheplaces: resumen.entradas?.atp?.obtenido, sic: resumen.entradas?.sic?.obtenido };
  const salidaH: FilaHorario[] = [], salidaP: FilaPrecio[] = [];

  const vistosH = new Set<string>();
  horarios.forEach((f, i) => {
    const id = `opening_hours línea ${i + 1} (${f.source_id}:${f.source_ref})`, antes = e.length;
    validarComun(f, "horarios", id, hoy, e);
    try { validarSemana(f.week); } catch (x) { e.push(`${id}: ${(x as Error).message}`); }
    if (obtenido[f.source_id] && f.checked_on !== obtenido[f.source_id]) e.push(`${id}: checked_on ${f.checked_on} no coincide con la adquisición declarada (${obtenido[f.source_id]})`);
    const k = estable([f.source_id, f.source_ref]);
    if (vistosH.has(k)) e.push(`${id}: observación repetida`);
    vistosH.add(k);
    if (e.length === antes) salidaH.push({ ...comunes(f), week: f.week });
  });

  const vistosP = new Set<string>();
  precios.forEach((f, i) => {
    const id = `prices línea ${i + 1} (${f.source_id}:${f.source_ref}${f.condition ? ` · ${f.condition}` : ""})`, antes = e.length;
    validarComun(f, "precios", id, hoy, e);
    if (f.kind !== "publicado" && f.kind !== "estimado") e.push(`${id}: kind «${f.kind}» inválido`);
    if (![f.min_cents, f.max_cents].every((n) => Number.isInteger(n) && n >= 0 && n <= MAX_CENTAVOS) || f.min_cents > f.max_cents) e.push(`${id}: importes inválidos (enteros en centavos, 0 ≤ mínimo ≤ máximo ≤ ${MAX_CENTAVOS})`);
    else if (f.kind === "estimado" && f.min_cents === 0) e.push(`${id}: una estimación no puede ser gratuita`);
    if (typeof f.currency !== "string" || !/^[A-Z]{3}$/.test(f.currency)) e.push(`${id}: moneda inválida`);
    if (!UNIDADES.includes(f.unit)) e.push(`${id}: unidad «${f.unit}» inválida`);
    if (f.condition != null && !texto(f.condition)) e.push(`${id}: condition debe ser texto o null`);
    if (obtenido[f.source_id] && f.checked_on !== obtenido[f.source_id]) e.push(`${id}: checked_on ${f.checked_on} no coincide con la adquisición declarada (${obtenido[f.source_id]})`);
    const k = estable([f.source_id, f.source_ref, f.unit, f.condition ?? null]);
    if (vistosP.has(k)) e.push(`${id}: precio repetido (misma fuente, referencia, unidad y condición)`);
    vistosP.add(k);
    if (e.length === antes) salidaP.push({ ...comunes(f), kind: f.kind, minCents: f.min_cents, maxCents: f.max_cents, currency: f.currency, unit: f.unit, condition: f.condition ?? null });
  });

  if (e.length) throw new Error(`Entrada inválida (${e.length} problemas); no se escribió nada:\n- ${e.slice(0, 25).join("\n- ")}${e.length > 25 ? `\n- … y ${e.length - 25} más` : ""}`);
  return { horarios: salidaH, precios: salidaP };
}

// ---------- Escritura ----------

/** JSON con las claves ordenadas: jsonb no conserva el orden de las claves, y una comparación debe ignorarlo. */
function estable(x: unknown): string {
  return JSON.stringify(x, (_, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v);
}

/** Lo desconocido no pisa lo conocido: cada día sin dato (null) en la observación nueva conserva el que ya estaba guardado. */
export function fusionarSemana(guardada: Semana, nueva: Semana): Semana {
  return nueva.map((d, i) => d ?? guardada[i] ?? null);
}

type Contadores = { insertadas: number; actualizadas: number; sin_cambios: number; omitidas_mas_antiguas: number; omitidas_otra_asociacion: number };
const vacios = (): Contadores => ({ insertadas: 0, actualizadas: 0, sin_cambios: 0, omitidas_mas_antiguas: 0, omitidas_otra_asociacion: 0 });

/** Decide qué hacer con una observación frente a la guardada con la misma clave. `unir` produce la fila final de una actualización. */
function decidir<T extends { checkedOn: string; placeRecordId: string | null; osmRecordId: string | null }>(previa: T | undefined, nueva: T, campos: (keyof T)[], unir: (previa: T, nueva: T) => T, contadores: Contadores, otraAsociacion: string[], ref: string) {
  if (!previa) { contadores.insertadas++; return { accion: "insertar" as const, fila: nueva }; }
  if (nueva.checkedOn < previa.checkedOn) { contadores.omitidas_mas_antiguas++; return null; }
  if (nueva.placeRecordId !== previa.placeRecordId || nueva.osmRecordId !== previa.osmRecordId) { contadores.omitidas_otra_asociacion++; otraAsociacion.push(ref); return null; }
  const fila = unir(previa, nueva);
  if (campos.every((c) => estable(fila[c]) === estable(previa[c]))) { contadores.sin_cambios++; return null; }
  contadores.actualizadas++;
  return { accion: "actualizar" as const, fila };
}

// Columnas que una actualización puede cambiar; si todas coinciden con lo guardado, la fila queda intacta.
const CAMPOS_H = ["week", "originalText", "match", "sourceUrl", "sourceDate", "checkedOn"]; // week: la semana efectiva
const CAMPOS_P = ["kind", "minCents", "maxCents", "originalText", "match", "sourceUrl", "sourceDate", "checkedOn"];
const LOTE = 500;
const porLotes = <T>(xs: T[]) => Array.from({ length: Math.ceil(xs.length / LOTE) }, (_, i) => xs.slice(i * LOTE, (i + 1) * LOTE));

type Tx = Parameters<Parameters<typeof Db.transaction>[0]>[0];

/** Semana guardada de cada observación, reconstruida de sus días y franjas (día sin fila = desconocido). */
async function leerSemanas(tx: Tx, ids: number[]) {
  const semanas = new Map<number, Semana>();
  for (const lote of porLotes(ids)) {
    const dias = await tx.select().from(openingHourDays).where(inArray(openingHourDays.openingHourId, lote));
    const franjas = await tx.select().from(openingHourSlots).where(inArray(openingHourSlots.openingHourId, lote));
    for (const id of lote) {
      semanas.set(id, filasASemana(
        dias.filter((d) => d.openingHourId === id).map((d) => ({ weekday: d.weekday, is_closed: d.isClosed })),
        franjas.filter((f) => f.openingHourId === id).map((f) => ({ weekday: f.weekday, opens_at: f.opensAt, closes_at: f.closesAt, closes_next_day: f.closesNextDay })),
      ));
    }
  }
  return semanas;
}

/** Escribe los días conocidos de `semana` (abiertos con sus franjas, o cerrados); los desconocidos no tienen fila. */
async function escribirDias(tx: Tx, id: number, semana: Semana) {
  const { dias, franjas } = semanaAFilas(semana);
  if (dias.length) await tx.insert(openingHourDays).values(dias.map((d) => ({ openingHourId: id, weekday: d.weekday, isClosed: d.is_closed })));
  if (franjas.length) await tx.insert(openingHourSlots).values(franjas.map((f) => ({ openingHourId: id, weekday: f.weekday, opensAt: f.opens_at, closesAt: f.closes_at, closesNextDay: f.closes_next_day })));
}

/**
 * Escribe las observaciones validadas en una transacción. Comprueba antes de escribir que las fuentes estén registradas y
 * que cada registro de origen exista; si no, falla y no cambia nada.
 */
export async function importarEnriquecimiento(db: typeof Db, v: Validada) {
  return db.transaction(async (tx) => {
    const fuentes = new Set((await tx.select({ id: dataSources.id }).from(dataSources)).map((f) => f.id));
    const usadas = new Set([...v.horarios, ...v.precios].map((f) => f.sourceId));
    const noRegistradas = [...usadas].filter((f) => !fuentes.has(f));
    if (noRegistradas.length) throw new Error(`Fuentes sin fila en data_sources: ${noRegistradas.join(", ")} (¿faltan migraciones?); no se escribió nada`);

    const filas = [...v.horarios, ...v.precios];
    const pedidos = (campo: "placeRecordId" | "osmRecordId") => [...new Set(filas.map((f) => f[campo]).filter((x): x is string => !!x))];
    const existentes = new Set<string>();
    for (const lote of porLotes(pedidos("placeRecordId"))) for (const r of await tx.select({ r: placeSources.recordId }).from(placeSources).where(inArray(placeSources.recordId, lote))) existentes.add(r.r);
    for (const lote of porLotes(pedidos("osmRecordId"))) for (const r of await tx.select({ r: osmPlaces.recordId }).from(osmPlaces).where(inArray(osmPlaces.recordId, lote))) existentes.add(r.r);
    const sinRegistro = [...pedidos("placeRecordId"), ...pedidos("osmRecordId")].filter((r) => !existentes.has(r));
    if (sinRegistro.length) throw new Error(`${sinRegistro.length} registros de origen no existen en el catálogo (${sinRegistro.slice(0, 10).join(", ")}${sinRegistro.length > 10 ? ", …" : ""}); no se escribió nada. ¿El catálogo de esta base es el que se usó al normalizar?`);

    const otraAsociacion: string[] = [];
    // Horarios
    const ch = vacios(), previasH = new Map((await tx.select().from(openingHours).where(inArray(openingHours.sourceId, [...new Set(v.horarios.map((h) => h.sourceId))]))).map((r) => [estable([r.sourceId, r.sourceRef]), r]));
    const semanasGuardadas = await leerSemanas(tx, [...previasH.values()].map((r) => r.id));
    const nuevosH: FilaHorario[] = [], cambiosH: { id: number; fila: FilaHorario; nueva: Semana }[] = [];
    for (const n of v.horarios) {
      const guardada = previasH.get(estable([n.sourceId, n.sourceRef]));
      const ref = `${n.sourceId}:${n.sourceRef}`;
      const previa = guardada && { ...guardada, week: semanasGuardadas.get(guardada.id)! };
      const d = decidir<any>(previa, n, CAMPOS_H, (p, x) => {
        const efectiva = fusionarSemana(p.week, x.week);
        try { validarSemana(efectiva); } catch (e) { throw new Error(`${ref}: la semana resultante de combinar la guardada con la nueva no es válida (${(e as Error).message}); no se escribió nada`); }
        return { ...x, week: efectiva, sourceDate: x.sourceDate ?? p.sourceDate };
      }, ch, otraAsociacion, ref);
      if (d?.accion === "insertar") nuevosH.push(d.fila); else if (d) cambiosH.push({ id: previa!.id, fila: d.fila, nueva: n.week });
    }
    for (const lote of porLotes(nuevosH)) {
      const ids = await tx.insert(openingHours).values(lote.map(({ week: _, ...fila }) => fila)).returning({ id: openingHours.id, sourceId: openingHours.sourceId, sourceRef: openingHours.sourceRef });
      const porClave = new Map(ids.map((r) => [estable([r.sourceId, r.sourceRef]), r.id]));
      for (const h of lote) await escribirDias(tx, porClave.get(estable([h.sourceId, h.sourceRef]))!, h.week);
    }
    for (const { id, fila, nueva } of cambiosH) {
      await tx.update(openingHours).set({ originalText: fila.originalText, match: fila.match, sourceUrl: fila.sourceUrl, sourceDate: fila.sourceDate, checkedOn: fila.checkedOn }).where(eq(openingHours.id, id));
      // Solo los días que la observación nueva conoce se sustituyen (sus franjas caen en cascada); los demás quedan como estaban.
      const conocidos = nueva.flatMap((d, i) => (d ? [i + 1] : []));
      if (conocidos.length) await tx.delete(openingHourDays).where(and(eq(openingHourDays.openingHourId, id), inArray(openingHourDays.weekday, conocidos)));
      await escribirDias(tx, id, nueva);
    }

    // Precios
    const clavePrecio = (r: { sourceId: string; sourceRef: string; unit: string; condition?: string | null }) => estable([r.sourceId, r.sourceRef, r.unit, r.condition ?? null]);
    const cp = vacios(), previasP = new Map((await tx.select().from(prices).where(inArray(prices.sourceId, [...new Set(v.precios.map((p) => p.sourceId))]))).map((r) => [clavePrecio(r), r]));
    const nuevosP: FilaPrecio[] = [], cambiosP: { id: number; fila: FilaPrecio }[] = [];
    for (const n of v.precios) {
      const previa = previasP.get(clavePrecio(n));
      const d = decidir<any>(previa, n, CAMPOS_P, (p, x) => ({ ...x, sourceDate: x.sourceDate ?? p.sourceDate }), cp, otraAsociacion, `${n.sourceId}:${n.sourceRef}${n.condition ? ` · ${n.condition}` : ""}`);
      if (d?.accion === "insertar") nuevosP.push(d.fila); else if (d) cambiosP.push({ id: previa!.id, fila: d.fila });
    }
    for (const lote of porLotes(nuevosP)) await tx.insert(prices).values(lote);
    for (const { id, fila } of cambiosP) await tx.update(prices).set({ kind: fila.kind, minCents: fila.minCents, maxCents: fila.maxCents, originalText: fila.originalText, match: fila.match, sourceUrl: fila.sourceUrl, sourceDate: fila.sourceDate, checkedOn: fila.checkedOn }).where(eq(prices.id, id));

    return { opening_hours: ch, prices: cp, events: 0, otra_asociacion: otraAsociacion };
  });
}

if (import.meta.main) {
  const dir = process.argv.find((a) => a.startsWith("--dir="))?.slice(6) ?? "data/enrichment";
  try {
    const validada = validarEntrada(leerEntrada(dir));
    const { db } = await import("../../src/db/client");
    const base = (await db.execute<{ base: string }>(sql`select current_database() as base`))[0]!.base;
    const esperada = process.argv.find((a) => a.startsWith("--base="))?.slice(7);
    if (esperada && esperada !== base) throw new Error(`La conexión apunta a «${base}», no a «${esperada}»; no se escribió nada.`);
    console.error(`Base de datos efectiva: ${base}`);
    const r = await importarEnriquecimiento(db, validada);
    console.log(JSON.stringify({ base_de_datos: base, entrada: { opening_hours: validada.horarios.length, prices: validada.precios.length, events: 0 }, ...r }, null, 2));
    await db.$client.close();
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
  }
}
