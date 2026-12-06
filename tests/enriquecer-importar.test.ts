// Importador del enriquecimiento (fase 3, etapa 3.4): validación previa y escritura en PostgreSQL.
// La parte de base de datos usa TEST_DATABASE_URL (nunca la de desarrollo) y filas sintéticas; se omite si no está definida.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { count, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import { REFERENCIAS_ECONOMICAS } from "../src/config/referencias-economicas";
import { importar, mapear } from "../scripts/db/importar";
import { fusionarSemana, importarEnriquecimiento, leerEntrada, validarEntrada, type Entrada } from "../scripts/enriquecer/importar";
import { events, openingHourDays, openingHourSlots, openingHours, prices } from "../src/db/schema";
import { filasASemana, type Intervalo, type Semana } from "../src/db/semana";
import { lugar, origen, vaciar, guardaBasePruebas } from "./fixtures-catalogo";

const HOY = "2026-12-10"; // «hoy» fijo de las pruebas
const semana = (d: Intervalo[] = [[540, 1080]]): Semana => Array.from({ length: 7 }, () => d);
const horario = (o: Record<string, unknown> = {}) => ({
  place_record_id: "denue:910001", osm_record_id: null, week: semana(), original_text: "Mo-Su 09:00-18:00", match: { metodo: "identificador" },
  source_id: "sic", source_ref: "sic:museo:1", source_url: "https://sic.example/1", source_date: "2025-10-17", checked_on: "2026-12-01", contexto: { nota: "no se guarda" }, ...o,
});
const precio = (o: Record<string, unknown> = {}) => ({
  place_record_id: "sic:910002", osm_record_id: null, kind: "publicado", min_cents: 8000, max_cents: 8000, currency: "MXN", unit: "persona", condition: "general",
  original_text: "Entrada general: $80", match: { metodo: "identificador" }, source_id: "sic", source_ref: "sic:museo:2", source_url: "https://sic.example/2",
  source_date: "2025-10-17", checked_on: "2026-12-01", contexto: {}, ...o,
});
const por = (xs: Record<string, any>[]) => xs.reduce<Record<string, number>>((a, x) => ((a[x.source_id] = (a[x.source_id] ?? 0) + 1), a), {});
/** Entrada coherente: el resumen se deriva de las filas (como lo escribe la normalización). */
const entradaDe = (h: Record<string, any>[], p: Record<string, any>[] = [], obtenido = { atp: "2026-12-01", sic: "2026-12-01" }): Entrada => ({
  resumen: { entradas: { atp: { obtenido: obtenido.atp }, sic: { obtenido: obtenido.sic } }, salida: { opening_hours: h.length, opening_hours_por_fuente: por(h), prices: p.length, prices_por_fuente: por(p), events: 0 } },
  horarios: h, precios: p, eventos: null,
});
const rechaza = (e: Entrada, patron: RegExp) => expect(() => validarEntrada(e, HOY)).toThrow(patron);

describe("validación previa", () => {
  test("una entrada coherente se acepta y solo conserva las columnas de la tabla", () => {
    const v = validarEntrada(entradaDe([horario()], [precio()]), HOY);
    expect(v.horarios[0]).toMatchObject({ placeRecordId: "denue:910001", sourceId: "sic", checkedOn: "2026-12-01" });
    expect(v.horarios[0]).not.toHaveProperty("contexto");
    expect(v.precios[0]).toMatchObject({ minCents: 8000, unit: "persona", condition: "general" });
  });
  test("vacío solo es válido si el resumen declara cero; sin eventos ni referencias económicas es normal", () => {
    expect(validarEntrada(entradaDe([], []), HOY)).toEqual({ horarios: [], precios: [] });
    const e = entradaDe([horario()]);
    e.horarios = []; // archivo vacío o truncado con un resumen que declara 1
    rechaza(e, /0 filas y resumen\.json declara 1/);
    expect(REFERENCIAS_ECONOMICAS.entradas).toEqual([]); // las referencias generales no pasan por este importador
  });
  test("eventos: sin fuente autorizada, solo se acepta la ausencia declarada", () => {
    const e = entradaDe([horario()]);
    rechaza({ ...e, resumen: { ...e.resumen, salida: { ...e.resumen.salida, events: 2 } } }, /ninguna fuente de eventos autorizada/);
    rechaza({ ...e, eventos: [{ title: "x" }] }, /ninguna fuente de eventos autorizada/);
    expect(() => validarEntrada({ ...e, eventos: [] }, HOY)).not.toThrow();
  });
  test("los conteos deben coincidir con el resumen, en total y por fuente", () => {
    const e = entradaDe([horario(), horario({ source_ref: "sic:museo:3" })]);
    rechaza({ ...e, horarios: e.horarios.slice(0, 1) }, /1 filas y resumen\.json declara 2/);
    rechaza({ ...e, resumen: { ...e.resumen, salida: { ...e.resumen.salida, opening_hours_por_fuente: { sic: 1, osm: 1 } } } }, /por fuente/);
  });
  test("fuente no autorizada, destino ambiguo y campos desconocidos", () => {
    rechaza(entradaDe([horario({ source_id: "metro", source_ref: "m1" })]), /fuente «metro» no autorizada/);
    rechaza(entradaDe([], [precio({ source_id: "alltheplaces" })]), /no autorizada para precios/);
    rechaza(entradaDe([horario({ osm_record_id: "osm:node/1" })]), /exactamente un registro de origen/);
    rechaza(entradaDe([horario({ place_record_id: null })]), /exactamente un registro de origen/);
    rechaza(entradaDe([horario({ cerrado_definitivo: true })]), /campo desconocido «cerrado_definitivo»/);
  });
  test("el horario respeta el contrato de la semana", () => {
    rechaza(entradaDe([horario({ week: Array(7).fill(null) })]), /ningún día conocido/);
    rechaza(entradaDe([horario({ week: semana().slice(0, 6) })]), /7 días/);
    rechaza(entradaDe([horario({ week: semana([[600, 500]]) })]), /posterior a la apertura/);
  });
  test("importes, unidad, moneda y condición", () => {
    for (const mal of [{ min_cents: 80.5 }, { min_cents: -1 }, { min_cents: 9000 }, { max_cents: 3_000_000_000 }]) rechaza(entradaDe([], [precio(mal)]), /importes inválidos/);
    rechaza(entradaDe([], [precio({ kind: "estimado", min_cents: 0, max_cents: 0 })]), /estimación no puede ser gratuita/);
    rechaza(entradaDe([], [precio({ kind: "gratis" })]), /kind «gratis»/);
    rechaza(entradaDe([], [precio({ unit: "kilo" })]), /unidad «kilo»/);
    rechaza(entradaDe([], [precio({ currency: "pesos" })]), /moneda inválida/);
    rechaza(entradaDe([], [precio({ condition: "  " })]), /condition/);
    expect(() => validarEntrada(entradaDe([], [precio({ min_cents: 0, max_cents: 0, condition: null })]), HOY)).not.toThrow(); // gratuito publicado
  });
  test("fechas de adquisición y comprobación", () => {
    rechaza(entradaDe([horario({ checked_on: "2026-12-30" })], [], { atp: "2026-12-01", sic: "2026-12-30" }), /futura/);
    rechaza(entradaDe([horario({ checked_on: "2026-02-30" })], [], { atp: "x", sic: "2026-02-30" }), /checked_on inválida/);
    rechaza(entradaDe([horario({ source_date: "2026-12-05" })]), /source_date inválida o posterior/);
    rechaza(entradaDe([horario()], [], { atp: "2026-12-01", sic: "2026-11-20" }), /no coincide con la adquisición declarada/);
  });
  test("claves repetidas, aunque el contenido difiera", () => {
    rechaza(entradaDe([horario(), horario({ original_text: "otro" })]), /observación repetida/);
    rechaza(entradaDe([], [precio(), precio({ min_cents: 9000, max_cents: 9000 })]), /precio repetido/);
    expect(() => validarEntrada(entradaDe([], [precio(), precio({ condition: "niño" }), precio({ unit: "entrada" })]), HOY)).not.toThrow();
  });
  test("se informan todos los problemas a la vez", () => {
    expect(() => validarEntrada(entradaDe([horario({ source_id: "metro" }), horario({ source_ref: "b", week: [] })]), HOY)).toThrow(/3 problemas|2 problemas|4 problemas/);
  });
});

describe("lectura de archivos", () => {
  const dir = mkdtempSync(join(tmpdir(), "enriquecer-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const escribir = (sub: string, archivos: Record<string, string>) => { const d = join(dir, sub); mkdirSync(d); for (const [n, c] of Object.entries(archivos)) writeFileSync(join(d, n), c); return d; };
  const resumen = JSON.stringify(entradaDe([horario()]).resumen);

  test("un archivo requerido ausente es un error, no «sin datos»", () => {
    expect(() => leerEntrada(escribir("a", { "resumen.json": resumen, "opening_hours.ndjson": "" }))).toThrow(/Faltan archivos.*prices\.ndjson/);
    expect(() => leerEntrada(join(dir, "no-existe"))).toThrow(/Faltan archivos/);
  });
  test("un archivo truncado o dañado se rechaza con su línea", () => {
    const l = JSON.stringify(horario());
    expect(() => leerEntrada(escribir("b", { "resumen.json": resumen, "opening_hours.ndjson": `${l}\n${l.slice(0, 40)}`, "prices.ndjson": "" }))).toThrow(/línea 2.*truncado/);
    expect(() => leerEntrada(escribir("c", { "resumen.json": "{", "opening_hours.ndjson": "", "prices.ndjson": "" }))).toThrow(/JSON inválido/);
  });
  test("archivos completos se leen; events.ndjson es opcional", () => {
    const e = leerEntrada(escribir("d", { "resumen.json": resumen, "opening_hours.ndjson": JSON.stringify(horario()) + "\n", "prices.ndjson": "" }));
    expect([e.horarios.length, e.precios.length, e.eventos]).toEqual([1, 0, null]);
    expect(() => validarEntrada(e, HOY)).not.toThrow();
  });
});

test("fusionar horarios: lo desconocido no pisa lo conocido, lo cerrado sí", () => {
  const guardada: Semana = [[[540, 1080]], [[540, 1080]], null, [[600, 700]], [[540, 1080]], [[540, 1080]], [[540, 1080]]];
  expect(fusionarSemana(guardada, [null, [], [[480, 900]], null, null, null, null])).toEqual([[[540, 1080]], [], [[480, 900]], [[600, 700]], [[540, 1080]], [[540, 1080]], [[540, 1080]]]);
});

// ---------- PostgreSQL ----------
const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)("importación en PostgreSQL (base de pruebas)", () => {
  if (url) guardaBasePruebas(url, process.env.DATABASE_URL);
  const db = drizzle({ connection: { url: url! } });
  const catalogo = () => mapear([lugar("lugar-enr-a", [origen("denue:910001")]), lugar("lugar-enr-b", [origen("sic:910002"), origen("denue:910004")])], [lugar("osm-enr-a", [origen("osm:node/910003")])]);
  const importa = (h: Record<string, any>[], p: Record<string, any>[] = [], obtenido?: { atp: string; sic: string }) => importarEnriquecimiento(db, validarEntrada(entradaDe(h, p, obtenido), HOY));
  const filasH = () => db.select().from(openingHours).orderBy(openingHours.sourceId, openingHours.sourceRef);
  const total = async (t: typeof openingHours | typeof prices | typeof events | typeof openingHourDays | typeof openingHourSlots) => (await db.select({ n: count() }).from(t))[0]!.n;
  /** La semana guardada de una observación, reconstruida desde sus días y franjas. */
  const semanaDe = async (id: number) => filasASemana(
    await db.select({ weekday: openingHourDays.weekday, is_closed: openingHourDays.isClosed }).from(openingHourDays).where(eq(openingHourDays.openingHourId, id)),
    await db.select({ weekday: openingHourSlots.weekday, opens_at: openingHourSlots.opensAt, closes_at: openingHourSlots.closesAt, closes_next_day: openingHourSlots.closesNextDay }).from(openingHourSlots).where(eq(openingHourSlots.openingHourId, id)),
  );
  const semanaUnica = async () => semanaDe((await filasH())[0]!.id);
  /** Semana con solo los días indicados conocidos (índice 0 = lunes). */
  const conDias = (dias: Record<number, Intervalo[]>): Semana => Array.from({ length: 7 }, (_, i) => dias[i] ?? null);
  const limpiar = async () => { await db.delete(prices); await db.delete(events); await db.delete(openingHours); };

  beforeAll(async () => { await migrate(db, { migrationsFolder: "drizzle" }); await vaciar(db); await importar(db, catalogo(), []); });
  beforeEach(limpiar);
  afterAll(() => vaciar(db)); // db.test.ts reconstruye otro catálogo: no deben quedar asociaciones que lo bloqueen

  test("importación inicial: inserta, conserva la fecha real y no guarda el contexto de revisión", async () => {
    const r = await importa([horario(), horario({ place_record_id: null, osm_record_id: "osm:node/910003", source_id: "osm", source_ref: "osm:node/910003", checked_on: "2026-12-02" })], [precio()]);
    expect(r).toMatchObject({ opening_hours: { insertadas: 2 }, prices: { insertadas: 1 }, events: 0, otra_asociacion: [] });
    const [osm, sic] = await filasH();
    expect([osm!.osmRecordId, osm!.checkedOn, sic!.placeRecordId, sic!.checkedOn, sic!.sourceDate]).toEqual(["osm:node/910003", "2026-12-02", "denue:910001", "2026-12-01", "2025-10-17"]);
    expect(await semanaDe(sic!.id)).toEqual(semana());
    expect([await total(openingHourDays), await total(openingHourSlots)]).toEqual([14, 14]);
    expect(await total(prices)).toBe(1);
    expect(await total(events)).toBe(0); // sin eventos: ausencia legítima
  });

  test("reimportar es idempotente: sin cambios, mismas filas, días y franjas", async () => {
    await importa([horario()], [precio()]);
    const antes = await filasH(), franjas = await db.select().from(openingHourSlots);
    const r = await importa([horario()], [precio()]);
    expect(r).toMatchObject({ opening_hours: { insertadas: 0, actualizadas: 0, sin_cambios: 1 }, prices: { insertadas: 0, actualizadas: 0, sin_cambios: 1 } });
    expect(await filasH()).toEqual(antes);
    expect(await db.select().from(openingHourSlots)).toEqual(franjas);
  });

  test("una comprobación más reciente actualiza la observación, su semana y su fecha", async () => {
    await importa([horario()], [precio()]);
    const [antes] = await filasH();
    const r = await importa([horario({ week: semana([[600, 1200]]), original_text: "Mo-Su 10:00-20:00", checked_on: "2026-12-05" })], [precio({ min_cents: 9000, max_cents: 9000, checked_on: "2026-12-05" })], { atp: "2026-12-05", sic: "2026-12-05" });
    expect(r).toMatchObject({ opening_hours: { actualizadas: 1 }, prices: { actualizadas: 1 } });
    const [despues] = await filasH();
    expect([despues!.id, despues!.checkedOn, await semanaDe(despues!.id)]).toEqual([antes!.id, "2026-12-05", semana([[600, 1200]])]);
    expect((await db.select().from(prices))[0]!.minCents).toBe(9000);
    expect(await total(openingHours)).toBe(1); // actualiza, no duplica
    expect(await total(openingHourSlots)).toBe(7); // reemplaza las franjas, no las acumula
  });

  test("reprocesar la misma comprobación corrige el contenido sin renovar checked_on", async () => {
    await importa([horario()]);
    await importa([horario({ original_text: "texto corregido" })]);
    const [f] = await filasH();
    expect([f!.originalText, f!.checkedOn]).toEqual(["texto corregido", "2026-12-01"]);
  });

  test("una observación más antigua no sustituye a la guardada, ni sus días ni sus franjas", async () => {
    await importa([horario({ checked_on: "2026-12-05" })], [], { atp: "2026-12-05", sic: "2026-12-05" });
    const r = await importa([horario({ week: semana([[0, 100]]), checked_on: "2026-11-01" })], [], { atp: "2026-11-01", sic: "2026-11-01" });
    expect(r.opening_hours).toMatchObject({ omitidas_mas_antiguas: 1, actualizadas: 0 });
    const [f] = await filasH();
    expect([await semanaDe(f!.id), f!.checkedOn]).toEqual([semana(), "2026-12-05"]);
  });

  test("lo desconocido no pisa lo conocido: solo se reemplazan los días que la nueva observación conoce", async () => {
    await importa([horario()]);
    await importa([horario({ week: conDias({ 2: [[480, 900]] }), source_date: null, checked_on: "2026-12-03" })], [], { atp: "2026-12-03", sic: "2026-12-03" });
    const [f] = await filasH();
    expect(await semanaDe(f!.id)).toEqual([[[540, 1080]], [[540, 1080]], [[480, 900]], [[540, 1080]], [[540, 1080]], [[540, 1080]], [[540, 1080]]]);
    expect(f!.sourceDate).toBe("2025-10-17");
    expect(await total(openingHourSlots)).toBe(7);
  });

  test("cerrado y desconocido son distintos: un día cerrado tiene fila sin franjas, uno desconocido no tiene fila", async () => {
    await importa([horario({ week: conDias({ 0: [[540, 1080]], 1: [] }) })]);
    const [f] = await filasH();
    expect((await db.select().from(openingHourDays).where(eq(openingHourDays.openingHourId, f!.id)).orderBy(openingHourDays.weekday)).map((d) => [d.weekday, d.isClosed])).toEqual([[1, false], [2, true]]);
    expect(await semanaDe(f!.id)).toEqual(conDias({ 0: [[540, 1080]], 1: [] }));
    // Un día conocido pasa a cerrado: sus franjas desaparecen y el resto se conserva.
    await importa([horario({ week: conDias({ 0: [] }), checked_on: "2026-12-03" })], [], { atp: "2026-12-03", sic: "2026-12-03" });
    expect(await semanaDe(f!.id)).toEqual(conDias({ 0: [], 1: [] }));
    expect(await total(openingHourSlots)).toBe(0);
    // Y un día cerrado puede volver a abrir.
    await importa([horario({ week: conDias({ 1: [[600, 700]] }), checked_on: "2026-12-04" })], [], { atp: "2026-12-04", sic: "2026-12-04" });
    expect(await semanaDe(f!.id)).toEqual(conDias({ 0: [], 1: [[600, 700]] }));
  });

  test("horarios de 24 horas, nocturnos y de varias franjas se guardan y se leen sin pérdida", async () => {
    const sem = conDias({ 0: [[1320, 1560]], 1: [[120, 1440]], 2: [[0, 1440]], 3: [[600, 840], [1080, 1500]], 6: [[1380, 1500]] });
    await importa([horario({ week: sem })]);
    const [f] = await filasH();
    expect(await semanaDe(f!.id)).toEqual(sem);
    const lunes = await db.select().from(openingHourSlots).where(eq(openingHourSlots.weekday, 1));
    expect(lunes.map((s) => [s.opensAt, s.closesAt, s.closesNextDay])).toEqual([["22:00:00", "02:00:00", true]]);
    expect((await db.select().from(openingHourSlots).where(eq(openingHourSlots.weekday, 3)))[0]).toMatchObject({ opensAt: "00:00:00", closesAt: "24:00:00", closesNextDay: false });
  });

  test("la semana efectiva se valida: un intervalo nocturno nuevo no puede traslapar el día siguiente ya guardado", async () => {
    await importa([horario({ week: conDias({ 1: [[60, 300]] }) })]); // martes 01:00-05:00
    const antes = await db.select().from(openingHourSlots);
    // La entrada nueva es válida por sí sola (lunes 22:00-02:00), pero combinada con el martes guardado traslapa.
    await expect(importa([horario({ week: conDias({ 0: [[1320, 1560]] }), checked_on: "2026-12-03" })], [], { atp: "2026-12-03", sic: "2026-12-03" })).rejects.toThrow(/semana resultante.*traslapa|traslapa/);
    expect(await db.select().from(openingHourSlots)).toEqual(antes);
    expect((await filasH())[0]!.checkedOn).toBe("2026-12-01");
  });

  test("una observación que apunta a otro registro no reasocia en silencio", async () => {
    await importa([horario()]);
    const r = await importa([horario({ place_record_id: "sic:910002", checked_on: "2026-12-03" })], [], { atp: "2026-12-03", sic: "2026-12-03" });
    expect(r.opening_hours.omitidas_otra_asociacion).toBe(1);
    expect(r.otra_asociacion).toEqual(["sic:sic:museo:1"]);
    expect((await filasH())[0]!.placeRecordId).toBe("denue:910001");
  });

  test("las observaciones de distintas fuentes sobre un mismo lugar conviven, cada una con su semana", async () => {
    await importa([
      horario(),
      horario({ source_id: "alltheplaces", source_ref: "burger_king_mx:1", match: { metodo: "proximidad_nombre", distancia_m: 12, similitud: 1, regla: "telefono_y_direccion", telefono: "coincide", direccion: "coincide" }, week: semana([[600, 1380]]) }),
    ]);
    const filas = await filasH();
    expect(filas.map((f) => [f.sourceId, f.placeRecordId])).toEqual([["alltheplaces", "denue:910001"], ["sic", "denue:910001"]]);
    expect(await semanaDe(filas[0]!.id)).toEqual(semana([[600, 1380]]));
    expect(await semanaDe(filas[1]!.id)).toEqual(semana());
  });

  test("lo que no aparece en una nueva importación se conserva", async () => {
    await importa([horario(), horario({ source_ref: "sic:museo:9" })]);
    await importa([horario()]);
    expect(await total(openingHours)).toBe(2);
    expect(await total(openingHourDays)).toBe(14);
  });

  test("registros de origen inexistentes: no se escribe nada", async () => {
    await importa([horario()]);
    await expect(importa([horario({ source_ref: "sic:museo:7" }), horario({ source_ref: "sic:museo:8", place_record_id: "denue:no-existe" })])).rejects.toThrow(/no existen en el catálogo.*denue:no-existe/);
    expect(await total(openingHours)).toBe(1);
    expect(await total(openingHourDays)).toBe(7);
  });

  test("fuente no registrada en data_sources: no se escribe nada", async () => {
    const v = validarEntrada(entradaDe([horario()]), HOY);
    v.horarios.push({ ...v.horarios[0]!, sourceId: "fuente-fantasma", sourceRef: "f1" });
    await expect(importarEnriquecimiento(db, v)).rejects.toThrow(/sin fila en data_sources: fuente-fantasma/);
    expect(await total(openingHours)).toBe(0);
  });

  test("un fallo durante la escritura revierte la transacción y conserva lo anterior, con sus días y franjas", async () => {
    await importa([horario()]);
    const antes = await semanaUnica();
    const v = validarEntrada(entradaDe([horario({ source_ref: "sic:museo:5" })], [precio()]), HOY);
    v.precios[0]!.minCents = 3_000_000_000; // desborda integer: falla después de insertar el horario nuevo
    v.precios[0]!.maxCents = 3_000_000_000;
    await expect(importarEnriquecimiento(db, v)).rejects.toThrow();
    expect((await filasH()).map((f) => f.sourceRef)).toEqual(["sic:museo:1"]);
    expect(await total(prices)).toBe(0);
    expect([await total(openingHourDays), await total(openingHourSlots), await semanaUnica()]).toEqual([7, 7, antes]);
  });

  test("las asociaciones sobreviven a la reconstrucción del catálogo y la protegen", async () => {
    await importa([horario(), horario({ place_record_id: null, osm_record_id: "osm:node/910003", source_id: "osm", source_ref: "osm:node/910003" })], [precio()]);
    // Una fusión cambia ancla e id de lugar: los registros siguen, las asociaciones también.
    const fusion = mapear([lugar("lugar-enr-c", [origen("sic:910002"), origen("denue:910001")]), lugar("lugar-enr-d", [origen("denue:910004")])], [lugar("osm-enr-a", [origen("osm:node/910003")])]);
    await importar(db, fusion, []);
    expect(await total(openingHours)).toBe(2);
    expect(await total(openingHourSlots)).toBe(14);
    expect(await total(prices)).toBe(1);
    // Si desaparece un registro asociado, la reconstrucción se bloquea y el enriquecimiento queda intacto.
    const sinDenue = mapear([lugar("lugar-enr-c", [origen("sic:910002")]), lugar("lugar-enr-d", [origen("denue:910004")])], [lugar("osm-enr-a", [origen("osm:node/910003")])]);
    await expect(importar(db, sinDenue, [])).rejects.toThrow(/bloqueada[\s\S]*denue:910001/);
    expect(await total(openingHours)).toBe(2);
    expect(await total(openingHourSlots)).toBe(14);
    expect((await db.select().from(openingHours).where(eq(openingHours.placeRecordId, "denue:910001"))).length).toBe(1);
    await importar(db, catalogo(), []); // deja el catálogo de arranque (sin borrar nada asociado)
  });

  test("el lugar de una observación se resuelve por el registro, también tras la fusión", async () => {
    await importa([horario()]);
    await importar(db, mapear([lugar("lugar-enr-c", [origen("sic:910002"), origen("denue:910001")]), lugar("lugar-enr-d", [origen("denue:910004")])], [lugar("osm-enr-a", [origen("osm:node/910003")])]), []);
    const r = await db.execute<{ lugar: string }>(sql`select ps.place_id as lugar from opening_hours oh join place_sources ps on ps.record_id = oh.place_record_id`);
    expect(r.map((x) => x.lugar)).toEqual(["lugar-enr-c"]);
  });
});
