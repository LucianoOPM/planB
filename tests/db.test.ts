// Importación del catálogo al modelo relacional: transformación de los archivos consolidados, escritura en PostgreSQL,
// idempotencia, reconstrucción con enriquecimiento y protección de las asociaciones.
//
// Las garantías puramente de esquema (datos de referencia, RESTRICT, vista de licencias, restricciones) viven en
// tests/esquema.test.ts; los contratos de contactos, conflictos y semanas, en tests/contratos.test.ts; el importador del
// enriquecimiento, en tests/enriquecer-importar.test.ts. Aquí: lo que depende de `mapear`/`importar`.
// Las pruebas de PostgreSQL usan TEST_DATABASE_URL (base aislada cuyo nombre termina en _test, nunca la de desarrollo) y
// filas sintéticas (tests/fixtures-catalogo.ts); se omiten si no está definida.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { count, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import { comprobarCompleto, construirContactos, fechaDataset, importar, mapear, normalizarCp } from "../scripts/db/importar";
import { dataSources, openingHourDays, openingHourSlots, openingHours, osmPlaces, places, placeSources, prices } from "../src/db/schema";
import { lugar, origen, vaciar, guardaBasePruebas } from "./fixtures-catalogo";

const reg = (...ids: string[]) => new Set(ids);

describe("Mapeo de archivos consolidados", () => {
  test("cada registro de origen conserva su id externo, ancla y licencias; el lugar ya no guarda el ancla", () => {
    const f = mapear([lugar("lugar-sint1", [origen("denue:123"), origen("overture:abc-1")])], []);
    expect(f.filasOrigen.map((r) => [r.sourceId, r.externalId, r.isAnchor])).toEqual([["denue", "123", true], ["overture", "abc-1", false]]);
    expect(f.filasLugares[0]).not.toHaveProperty("anchorRecordId");
  });
  test("el ancla debe ser uno de los registros del lugar y los registros no se repiten", () => {
    expect(() => mapear([lugar("lugar-a", [origen("denue:1")], { ancla: "denue:9" })], [])).toThrow(/el ancla no está/);
    expect(() => mapear([lugar("lugar-b", [origen("denue:1"), origen("denue:1")])], [])).toThrow(/registros de origen repetidos/);
  });
  test("los excluidos nunca entran al catálogo", () => {
    expect(() => mapear([lugar("lugar-sint2", [origen("denue:1")], { estado_uso: "excluido" })], [])).toThrow(/no importable/);
    expect(() => mapear([lugar("lugar-sint2", [origen("denue:1", { estado_uso: "excluido" })])], [])).toThrow(/no importable/);
  });
  test("un lugar OSM no puede mezclar fuentes", () => {
    expect(() => mapear([], [lugar("osm-sint", [origen("osm:node/1"), origen("denue:2")])])).toThrow(/un solo registro OSM/);
  });
  test("un ID repetido aborta antes de escribir", () => {
    expect(() => mapear([lugar("lugar-rep", [origen("denue:5")]), lugar("lugar-rep", [origen("denue:6")])], [])).toThrow(/lugar repetido/);
    expect(() => mapear([lugar("lugar-x", [origen("denue:7")]), lugar("lugar-y", [origen("denue:7")])], [])).toThrow(/registro repetido/);
  });
  test("archivos vacíos o incompletos no reconstruyen el catálogo", () => {
    const resumen = { catalogo_principal: { lugares: 1, registros_por_fuente_en_lugares: { denue: 1 } }, catalogo_osm: { lugares: 1 } };
    const completo = mapear([lugar("lugar-sint3", [origen("denue:3")])], [lugar("osm-sint3", [origen("osm:node/3")])]);
    expect(() => comprobarCompleto(completo, resumen)).not.toThrow();
    expect(() => comprobarCompleto(mapear([], []), resumen)).toThrow(/vacía o incompleta/);
    expect(() => comprobarCompleto(mapear([], []), { ...resumen, catalogo_principal: { lugares: 0, registros_por_fuente_en_lugares: {} }, catalogo_osm: { lugares: 0 } })).toThrow(/vacía o incompleta/);
    expect(() => comprobarCompleto(completo, { ...resumen, catalogo_principal: { lugares: 1, registros_por_fuente_en_lugares: { denue: 2 } } })).toThrow(/vacía o incompleta/); // falta un registro
  });
  test("los motivos de estado deben ser del vocabulario, sin repetir, y los de un lugar no pueden estar vacíos", () => {
    expect(() => mapear([lugar("l1", [origen("denue:1")], { motivos_estado: [] })], [])).toThrow(/al menos un motivo/);
    expect(() => mapear([lugar("l2", [origen("denue:1")], { motivos_estado: ["inventado"] })], [])).toThrow(/fuera del vocabulario/);
    expect(() => mapear([lugar("l3", [origen("denue:1")], { motivos_estado: ["subcategoria", "subcategoria"] })], [])).toThrow(/repetido/);
    expect(() => mapear([lugar("l4", [origen("denue:1")], { motivos_resueltos_por_fusion: ["inventado"] })], [])).toThrow(/fuera del vocabulario/);
    expect(mapear([lugar("l5", [origen("denue:1", { motivos_estado: [] })])], []).filasOrigen[0]!.recordStatusReasons).toEqual([]); // un registro puede no tener motivos
  });
  test("registros SIC con la licencia y la atribución históricas se importan sin cambios", () => {
    const sic = origen("sic:42", { licencias: ["Uso público de datos abiertos (SIC)"], atribucion: "Sistema de Información Cultural (texto anterior)" });
    const f = mapear([lugar("lugar-sic", [sic])], []);
    expect(f.filasOrigen[0]).toMatchObject({ recordId: "sic:42", sourceId: "sic", externalId: "42", isAnchor: true });
  });
});

describe("Dirección y código postal (D5)", () => {
  test("5 dígitos tal cual; con un salto pegado se recupera; lo demás queda sin código", () => {
    expect(normalizarCp("89000")).toEqual({ valor: "89000", accion: "igual" });
    expect(normalizarCp("89000\\n")).toEqual({ valor: "89000", accion: "recuperado" });
    expect(normalizarCp("89000\r\n")).toEqual({ valor: "89000", accion: "recuperado" });
    for (const malo of ["<<not-applicable>>", "890", "890001", "89000.0", "abcde"]) expect(normalizarCp(malo)).toEqual({ valor: null, accion: "descartado" });
    expect([normalizarCp(null).accion, normalizarCp("").accion, normalizarCp(undefined).accion]).toEqual(["sin_dato", "sin_dato", "sin_dato"]);
  });
  test("las columnas de dirección se llenan, el texto original no se toca y se cuentan las acciones", () => {
    const direccion = { texto: "Av. Hidalgo 12, Centro, 89000", calle: "Av. Hidalgo", numero: "12", colonia: "Centro", cp: "89000\\n" };
    const f = mapear([lugar("l1", [origen("denue:1")], { direccion }), lugar("l2", [origen("denue:2")], { direccion: { ...direccion, cp: "<<not-applicable>>" } }), lugar("l3", [origen("denue:3")])], []);
    expect(f.filasLugares.map((l) => [l.addressText, l.street, l.streetNumber, l.neighborhood, l.postalCode])).toEqual([
      [direccion.texto, "Av. Hidalgo", "12", "Centro", "89000"], [direccion.texto, "Av. Hidalgo", "12", "Centro", null], [null, null, null, null, null]]);
    expect(f.avisos.codigos_postales).toEqual({ sin_dato: 1, igual: 0, recuperado: 1, descartado: 1 });
  });
  test("una dirección con componentes pero sin texto no es válida", () => {
    expect(() => mapear([lugar("l1", [origen("denue:1")], { direccion: { texto: null, calle: "Hidalgo", numero: null, colonia: null, cp: null } })], [])).toThrow(/componentes pero no texto/);
  });
});

describe("Fechas de datasets: instante con zona, fecha civil sin ella", () => {
  test("confirmado por los datos: con zona horaria es un instante", () => {
    for (const v of ["2026-11-02T10:30:00Z", "2026-11-02T10:30:00.000+00:00", "2026-11-02T04:30:00-06:00", "2026-11-02T04:30:00-0600"]) {
      const f = fechaDataset(v);
      expect([f.date, f.time!.toISOString()]).toEqual([null, "2026-11-02T10:30:00.000Z"]);
    }
  });
  test("inferido: sin zona y a medianoche (Foursquare) o solo fecha (OpenTravel) es una fecha civil, nunca un instante", () => {
    expect(fechaDataset("2026-04-05T00:00:00")).toEqual({ time: null, date: "2026-04-05" });
    expect(fechaDataset("2026-04-05T00:00:00.000")).toEqual({ time: null, date: "2026-04-05" });
    expect(fechaDataset("2026-04-05")).toEqual({ time: null, date: "2026-04-05" });
    expect(fechaDataset(null)).toEqual({ time: null, date: null });
  });
  test("sin zona y con una hora distinta de medianoche, o con formato desconocido, es un error: no se supone una zona", () => {
    expect(() => fechaDataset("2026-04-05T10:30:00")).toThrow(/no se inventa un instante/);
    expect(() => fechaDataset("05/04/2026")).toThrow(/formato desconocido/);
    expect(() => fechaDataset("2026-13-45T10:00:00Z")).toThrow(/formato desconocido/);
  });
  test("datasets: solo Overture los trae; los duplicados exactos se descartan y se cuentan; los distintos con el mismo identificador abortan", () => {
    const d = (o: object = {}) => ({ dataset: "meta", record_id: "123", license: "CDLA-Permissive-2.0", update_time: "2026-11-02T00:00:00Z", ...o });
    const ov = (datasets: object[]) => mapear([lugar("l1", [origen("overture:a", { datasets })])], []);
    const f = ov([d(), d(), d({ record_id: "124" }), d({ dataset: "Overture", record_id: null })]);
    expect(f.filasDatasets.map((x) => [x.dataset, x.providerRecordId])).toEqual([["meta", "123"], ["meta", "124"], ["Overture", null]]);
    expect(f.avisos.datasets_duplicados_exactos).toBe(1);
    expect(() => ov([d(), d({ update_time: "2026-11-03T00:00:00Z" })])).toThrow(/comparten identificador/);
    expect(() => ov([d(), d({ license: "Apache-2.0" })])).toThrow(/comparten identificador/);
    expect(() => mapear([lugar("l2", [origen("denue:1", { datasets: [d()] })])], [])).toThrow(/solo los registros de Overture/);
    expect(() => ov([d({ update_time: "2026-11-02T09:00:00" })])).toThrow(/no se inventa un instante/);
  });
});

describe("Contactos y sitio web principal", () => {
  const base = { id: "l1", ancla: "denue:1", registros_origen: [], procedencia: {} as Record<string, unknown>, conflictos: [] as unknown[] };
  const con = (o: Record<string, unknown>) => ({ ...base, ...o }) as never;
  test("teléfonos repetidos se fusionan uniendo sus registros; las redes se clasifican por dominio", () => {
    const c = construirContactos(con({
      telefonos: [{ valor: "+52 833 111 2233", registros: ["denue:1"] }, { valor: "(833) 111-2233", registros: ["overture:a"] }, { valor: "833 999 8877", registros: ["denue:1"] }],
      redes: [{ valor: "https://www.facebook.com/cafe", registros: ["denue:1"] }, { valor: "https://instagram.com/cafe", registros: ["denue:1"] }, { valor: "https://x.com/cafe", registros: ["denue:1"] }, { valor: "https://wa.me/1", registros: ["denue:1"] }],
    }), reg("denue:1", "overture:a"));
    expect(c.phone).toEqual([{ value: "+52 833 111 2233", source_records: ["denue:1", "overture:a"] }, { value: "833 999 8877", source_records: ["denue:1"] }]);
    expect([c.facebook!.length, c.instagram!.length, c.twitter!.length, c.other!.length]).toEqual([1, 1, 1, 1]);
  });
  test("el sitio seleccionado es el único principal y respeta la procedencia; los sitios en conflicto se conservan sin marca", () => {
    const l = {
      sitio_web: "https://cafe.mx", procedencia: { sitio_web: { registro: "denue:1", fuente: "denue" } },
      conflictos: [{ campo: "sitio_web", detalle: "d", valores: [{ registro: "denue:1", valor: "https://cafe.mx" }, { registro: "overture:a", valor: "https://otro.mx/" }] }],
    };
    const c = construirContactos(con(l), reg("denue:1", "overture:a"));
    expect(c.website).toEqual([{ value: "https://cafe.mx", source_records: ["denue:1"], primary: true }, { value: "https://otro.mx/", source_records: ["overture:a"] }]);
    // El mismo sitio escrito distinto no se duplica: suma el registro y conserva la marca.
    const igual = construirContactos(con({ ...l, conflictos: [{ ...l.conflictos[0], valores: [{ registro: "denue:1", valor: "https://cafe.mx" }, { registro: "overture:a", valor: "http://www.cafe.mx/" }] }] }), reg("denue:1", "overture:a"));
    expect(igual.website).toEqual([{ value: "https://cafe.mx", source_records: ["denue:1", "overture:a"], primary: true }]);
  });
  test("incoherencias entre sitio seleccionado, procedencia y registros del lugar abortan", () => {
    const r = reg("denue:1");
    expect(() => construirContactos(con({ sitio_web: "https://a.mx" }), r)).toThrow(/no tiene procedencia/);
    expect(() => construirContactos(con({ sitio_web: "https://a.mx", procedencia: { sitio_web: { registro: "sic:9", fuente: "sic" } } }), r)).toThrow(/no tiene procedencia/);
    expect(() => construirContactos(con({ procedencia: { sitio_web: { registro: "denue:1", fuente: "denue" } } }), r)).toThrow(/procedencia de sitio web sin sitio web/);
    expect(() => construirContactos(con({ telefonos: [{ valor: "8331112233", registros: ["sic:9"] }] }), r)).toThrow(/no pertenece/);
  });
  test("en OSM no hay procedencia por valor ni sitio principal", () => {
    expect(construirContactos(con({ sitio_web: "https://osm.mx", telefonos: [{ valor: "8331112233", registros: ["osm:node/1"] }] }), null)).toEqual({ website: [{ value: "https://osm.mx" }], phone: [{ value: "8331112233" }] });
    expect(construirContactos(con({}), null)).toEqual({});
  });
});

describe("Procedencia por campo y actividades", () => {
  test("la procedencia debe apuntar a un registro del lugar, de su fuente y a un campo del vocabulario", () => {
    const con = (procedencia: object) => () => mapear([lugar("l1", [origen("denue:1")], { procedencia })], []);
    expect(con({ nombre: { registro: "sic:9", fuente: "sic" } })).toThrow(/registro ajeno/);
    expect(con({ nombre: { registro: "denue:1", fuente: "sic" } })).toThrow(/no concuerda/);
    expect(con({ apodo: { registro: "denue:1", fuente: "denue" } })).toThrow(/fuera del vocabulario/);
    const f = mapear([lugar("l1", [origen("denue:1")], { procedencia: { nombre: { registro: "denue:1", fuente: "denue" }, categoria: null } })], []);
    expect(f.filasProcedencia).toEqual([{ placeId: "l1", field: "nombre", recordId: "denue:1" }]);
  });
  test("el catálogo principal solo trae actividades inferidas, una por registro y de sus propios registros", () => {
    const act = (o: object) => ({ clave: "tomar_cafe_o_postre", tipo: "inferida", evidencia: "e", registro: "denue:1", ...o });
    const con = (a: object[]) => () => mapear([lugar("l1", [origen("denue:1")], { actividades: a })], []);
    expect(con([act({ tipo: "explicita" })])).toThrow(/solo deriva actividades inferidas/);
    expect(con([act({ registro: "sic:9" })])).toThrow(/registro ajeno/);
    expect(con([act({}), act({})])).toThrow(/más de una actividad para denue:1/);
    expect(mapear([lugar("l1", [origen("denue:1")])], []).filasOrigen[0]!.activityEvidence).toBe("evidencia denue:1");
  });
  test("OSM: las explícitas van a su tabla; la inferida, a la evidencia del lugar", () => {
    const f = mapear([], [lugar("osm-1", [origen("osm:node/1")], { actividades: [
      { clave: "tomar_cafe_o_postre", tipo: "inferida", evidencia: "por categoría", registro: "osm:node/1" },
      { clave: "visitar_exposicion", tipo: "explicita", evidencia: "tag museum", registro: "osm:node/1" }] })]);
    expect(f.filasActividadesOsm).toEqual([{ osmPlaceId: "osm-1", activity: "visitar_exposicion", evidence: "tag museum" }]);
    expect(f.filasOsm[0]).toMatchObject({ recordId: "osm:node/1", activityEvidence: "por categoría" });
    expect(() => mapear([], [lugar("osm-2", [origen("osm:node/2")], { actividades: [{ clave: "x", tipo: "otra", evidencia: "e", registro: "osm:node/2" }] })])).toThrow(/desconocido/);
    expect(() => mapear([], [lugar("osm-3", [origen("osm:node/3")], { actividades: [{ clave: "x", tipo: "explicita", evidencia: "e", registro: "osm:node/9" }] })])).toThrow(/registro ajeno/);
  });
});

// ---------- PostgreSQL ----------
const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)("PostgreSQL: importación (base de pruebas)", () => {
  if (url) guardaBasePruebas(url, process.env.DATABASE_URL);
  const db = drizzle({ connection: { url: url! } });
  const TABLAS = ["places", "place_sources", "place_field_sources", "place_source_datasets", "osm_places", "osm_place_activities"] as const;
  const n = async (t: typeof places | typeof placeSources | typeof osmPlaces) => (await db.select({ n: count() }).from(t))[0]!.n;
  // Consultas SECUENCIALES a propósito: con Promise.all sobre el pool de Bun SQL (1.4.4), la transacción siguiente se quedaba
  // intermitentemente en BEGIN sin enviar su primera consulta (≈70 % de las ejecuciones de este archivo); en serie, 0 de 30.
  const conteos = async () => { const r: Record<string, number> = {}; for (const t of TABLAS) r[t] = Number((await db.execute<{ n: string }>(sql.raw(`select count(*) n from ${t}`)))[0]!.n); return r as Record<(typeof TABLAS)[number], number>; };
  /** Contenido completo de las tablas del catálogo, para comparar antes y después. */
  const foto = async () => { const r: unknown[] = []; for (const t of TABLAS) r.push((await db.execute<{ j: unknown }>(sql.raw(`select to_jsonb(t) ${t === "place_source_datasets" ? "- 'id'" : ""} as j from ${t} t order by 1`))).map((x) => x.j)); return JSON.stringify(r); };
  const limpiarEnriquecimiento = async () => { await db.delete(prices); await db.delete(openingHours); };
  const soltarPruebas = () => db.execute(sql`drop table if exists prueba_enriquecimiento, prueba_cascada, prueba_por_lugar`);

  const datasets = [
    { dataset: "Overture", record_id: null, license: "CDLA-Permissive-2.0", update_time: "2026-11-02T10:30:00Z" },
    { dataset: "meta", record_id: "123", license: "CDLA-Permissive-2.0", update_time: "2026-11-02T00:00:00.000+00:00" },
    { dataset: "meta", record_id: "123", license: "CDLA-Permissive-2.0", update_time: "2026-11-02T00:00:00.000+00:00" }, // duplicado exacto
    { dataset: "Foursquare", record_id: "f1", license: "Apache-2.0", update_time: "2026-04-05T00:00:00" }, // fecha civil inferida
    { dataset: "OpenTravel", record_id: "t1", license: "CDLA-Permissive-2.0", update_time: null },
  ];
  const lugarA = (ancla = "denue:900001", extra: Record<string, unknown> = {}) => {
    const regs = [origen("denue:900001"), origen("overture:sint-1", { datasets })];
    return lugar("lugar-sint-a", ancla === "denue:900001" ? regs : [...regs].reverse(), {
      direccion: { texto: "Av. Hidalgo 12, Centro, 89000", calle: "Av. Hidalgo", numero: "12", colonia: "Centro", cp: "89000\\n" },
      telefonos: [{ valor: "+52 833 111 2233", registros: ["denue:900001"] }, { valor: "8331112233", registros: ["overture:sint-1"] }],
      sitio_web: "https://cafe.mx", redes: [{ valor: "https://facebook.com/cafe", registros: ["overture:sint-1"] }],
      procedencia: { nombre: { registro: "denue:900001", fuente: "denue" }, sitio_web: { registro: "denue:900001", fuente: "denue" }, direccion: { registro: "denue:900001", fuente: "denue" } },
      conflictos: [{ campo: "sitio_web", detalle: "difieren", valores: [{ registro: "denue:900001", valor: "https://cafe.mx" }, { registro: "overture:sint-1", valor: "https://otro.mx" }] }],
      ...extra,
    });
  };
  const lugarB = () => lugar("lugar-sint-b", [origen("sic:900002")]);
  const lugarOsm = () => lugar("osm-sint-a", [origen("osm:node/900003", { licencias: ["ODbL 1.0"] })], {
    actividades: [
      { clave: "tomar_cafe_o_postre", tipo: "inferida", evidencia: "por categoría", registro: "osm:node/900003" },
      { clave: "visitar_exposicion", tipo: "explicita", evidencia: "tag museum=yes", registro: "osm:node/900003" }],
  });
  const validas = () => mapear([lugarA(), lugarB()], [lugarOsm()]);
  const EDS = [{ fuente: "denue", edicion: "2099-01", fecha_consulta: "2099-01-31" }, { fuente: "overture", edicion: "2099-02", fecha_consulta: "2099-02-15" }];

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: "drizzle" });
    await soltarPruebas(); // restos de una ejecución interrumpida bloquearían la limpieza
    await vaciar(db);
  });
  afterAll(async () => { await soltarPruebas(); await vaciar(db); });

  describe("base vacía", () => {
    beforeAll(async () => { await vaciar(db); });

    test("primera importación: cada tabla recibe sus filas y la edición de las fuentes queda registrada", async () => {
      const cambios = await importar(db, validas(), EDS);
      expect(cambios).toMatchObject({ lugares_nuevos: 2, lugares_eliminados: 0, registros_nuevos: 3, osm_nuevos: 1 });
      expect(await conteos()).toEqual({ places: 2, place_sources: 3, place_field_sources: 4, place_source_datasets: 4, osm_places: 1, osm_place_activities: 1 }); // 5 datasets, 1 duplicado exacto
      const [denue] = await db.select().from(dataSources).where(eq(dataSources.id, "denue"));
      expect([denue!.edition, denue!.retrievedOn]).toEqual(["2099-01", "2099-01-31"]);
    });

    test("exactamente un ancla por lugar, y es la que marcan los archivos", async () => {
      const filas = await db.execute<{ place_id: string; anclas: number; ancla: string }>(sql`
        select place_id, count(*) filter (where is_anchor)::int as anclas, max(record_id) filter (where is_anchor) as ancla from place_sources group by place_id order by 1`);
      expect(filas.map((f) => ({ ...f }))).toEqual([{ place_id: "lugar-sint-a", anclas: 1, ancla: "denue:900001" }, { place_id: "lugar-sint-b", anclas: 1, ancla: "sic:900002" }]);
    });

    test("dirección, contactos y sitio principal quedan en el lugar con su procedencia", async () => {
      const [a] = await db.select().from(places).where(eq(places.id, "lugar-sint-a"));
      expect([a!.addressText, a!.street, a!.streetNumber, a!.neighborhood, a!.postalCode]).toEqual(["Av. Hidalgo 12, Centro, 89000", "Av. Hidalgo", "12", "Centro", "89000"]);
      expect(a!.contacts).toEqual({
        phone: [{ value: "+52 833 111 2233", source_records: ["denue:900001", "overture:sint-1"] }],
        website: [{ value: "https://cafe.mx", source_records: ["denue:900001"], primary: true }, { value: "https://otro.mx", source_records: ["overture:sint-1"] }],
        facebook: [{ value: "https://facebook.com/cafe", source_records: ["overture:sint-1"] }],
      });
      // Coherencia: el principal es el de la procedencia «sitio_web».
      const r = await db.execute<{ principal: string; registro: string }>(sql`
        select w->>'value' as principal, f.record_id as registro from places p, jsonb_array_elements(p.contacts->'website') w
        join place_field_sources f on f.place_id = 'lugar-sint-a' and f.field = 'sitio_web' where p.id = 'lugar-sint-a' and w ? 'primary'`);
      expect(r.map((x) => ({ ...x }))).toEqual([{ principal: "https://cafe.mx", registro: "denue:900001" }]);
      const [b] = await db.select().from(places).where(eq(places.id, "lugar-sint-b"));
      expect([b!.contacts, b!.postalCode]).toEqual([{}, null]);
    });

    test("datasets: sin el duplicado exacto, con la fecha como instante o como fecha civil según lo que dice el dato", async () => {
      const filas = await db.execute<{ dataset: string; provider_record_id: string | null; update_time: Date | null; update_date: string | null }>(sql`
        select dataset, provider_record_id, update_time, update_date::text as update_date from place_source_datasets order by dataset collate "C", provider_record_id nulls first`);
      expect(filas.map((f) => [f.dataset, f.provider_record_id, f.update_time?.toISOString() ?? null, f.update_date])).toEqual([
        ["Foursquare", "f1", null, "2026-04-05"], ["OpenTravel", "t1", null, null], ["Overture", null, "2026-11-02T10:30:00.000Z", null], ["meta", "123", "2026-11-02T00:00:00.000Z", null]]);
    });

    test("la vista de licencias devuelve la licencia y la atribución que corresponden a cada fuente", async () => {
      const v = Object.fromEntries((await db.execute<{ record_id: string; licenses: string[]; attribution: string }>(sql`select * from place_source_licensing`)).map((r) => [r.record_id, { ...r }]));
      expect(v["overture:sint-1"]!.licenses).toEqual(["Apache-2.0", "CDLA-Permissive-2.0"]);
      expect(v["overture:sint-1"]!.attribution).toBe("© Overture Maps Foundation, Places 2099-02 (datasets: Foursquare, meta, OpenTravel, Overture)");
      const fuentes = Object.fromEntries((await db.select().from(dataSources)).map((f) => [f.id, f]));
      expect(v["denue:900001"]).toMatchObject({ licenses: [fuentes.denue!.license], attribution: fuentes.denue!.attribution });
      expect(v["sic:900002"]).toMatchObject({ licenses: [fuentes.sic!.license], attribution: fuentes.sic!.attribution });
    });

    test("intereses y actividades derivados de la categoría, y las explícitas de OSM, se consultan por las relaciones aprobadas", async () => {
      const inter = await db.execute<{ id: string; intereses: string[] }>(sql`
        select p.id, array_agg(ci.interest order by ci.interest) as intereses from places p join category_interests ci on ci.category = p.category and ci.subcategory = p.subcategory group by p.id order by 1`);
      expect(inter.map((x) => ({ ...x }))).toEqual([{ id: "lugar-sint-a", intereses: ["comer", "relajarse"] }, { id: "lugar-sint-b", intereses: ["comer", "relajarse"] }]);
      const act = await db.execute<{ record_id: string; actividad: string; evidencia: string | null }>(sql`
        select s.record_id, ca.activity as actividad, s.activity_evidence as evidencia from place_sources s join category_activities ca on ca.category = s.category and ca.subcategory = s.subcategory order by 1`);
      expect(act.map((x) => [x.record_id, x.actividad, x.evidencia])).toEqual([
        ["denue:900001", "tomar_cafe_o_postre", "evidencia denue:900001"], ["overture:sint-1", "tomar_cafe_o_postre", "evidencia overture:sint-1"], ["sic:900002", "tomar_cafe_o_postre", "evidencia sic:900002"]]);
      const osm = await db.execute<{ activity: string; evidence: string }>(sql`select activity, evidence from osm_place_activities`);
      expect(osm.map((x) => ({ ...x }))).toEqual([{ activity: "visitar_exposicion", evidence: "tag museum=yes" }]);
      expect((await db.select().from(osmPlaces))[0]!.activityEvidence).toBe("por categoría");
    });

    test("importar dos veces deja exactamente el mismo contenido", async () => {
      await importar(db, validas(), EDS);
      const antes = await foto();
      const cambios = await importar(db, validas(), EDS);
      expect(cambios).toMatchObject({ lugares_nuevos: 0, lugares_eliminados: 0, registros_nuevos: 0, registros_eliminados: 0, registros_que_cambian_de_lugar: 0, osm_nuevos: 0, osm_eliminados: 0 });
      expect(await foto()).toBe(antes);
      expect([await n(places), await n(placeSources), await n(osmPlaces)]).toEqual([2, 3, 1]);
    });

    // xmin identifica la transacción que escribió la versión de la fila: si no cambia, la fila no se reescribió.
    const versiones = async () => JSON.stringify(await Promise.all(["places", "place_sources", "osm_places", "data_sources"].map(async (t) =>
      (await db.execute<{ k: string; x: string }>(sql.raw(`select ${t === "places" || t === "osm_places" || t === "data_sources" ? "id" : "record_id"} k, xmin::text x from ${t} order by 1`))).map((r) => [r.k, r.x]))));

    test("reimportar los mismos datos no reescribe ninguna fila del catálogo ni de las fuentes", async () => {
      await importar(db, validas(), EDS);
      const antes = await versiones();
      await importar(db, validas(), EDS);
      expect(await versiones()).toBe(antes);
    });

    test("cambiar de ancla en una nueva importación solo reescribe los registros afectados", async () => {
      await importar(db, validas(), EDS);
      const antes = JSON.parse(await versiones()) as [string, string][][];
      await importar(db, mapear([lugarA("overture:sint-1"), lugarB()], [lugarOsm()]), EDS);
      const despues = JSON.parse(await versiones()) as [string, string][][];
      const cambian = antes[1]!.filter(([k, x], i) => despues[1]![i]![1] !== x).map(([k]) => k);
      expect(cambian).toEqual(["denue:900001", "overture:sint-1"]);
      expect(despues[0]).toEqual(antes[0]); // places no cambia
      await importar(db, validas(), EDS);
    });

    test("cambiar de ancla en una nueva importación deja un ancla por lugar, sin desactivar nada", async () => {
      await importar(db, mapear([lugarA("overture:sint-1"), lugarB()], [lugarOsm()]), EDS);
      const anclas = await db.execute<{ record_id: string }>(sql`select record_id from place_sources where is_anchor order by 1`);
      expect(anclas.map((x) => x.record_id)).toEqual(["overture:sint-1", "sic:900002"]);
      await importar(db, validas(), EDS); // y vuelve
      expect((await db.execute<{ record_id: string }>(sql`select record_id from place_sources where is_anchor order by 1`)).map((x) => x.record_id)).toEqual(["denue:900001", "sic:900002"]);
    });

    test("la procedencia por campo se reconstruye completa en cada importación, sin filas huérfanas", async () => {
      await importar(db, mapear([lugarA("denue:900001", { procedencia: { nombre: { registro: "denue:900001", fuente: "denue" } }, sitio_web: null, conflictos: [] }), lugarB()], [lugarOsm()]), EDS);
      expect((await conteos()).place_field_sources).toBe(2);
      await importar(db, validas(), EDS);
      expect((await conteos()).place_field_sources).toBe(4);
    });

    test("un error de integridad revierte toda la importación", async () => {
      const antes = await foto();
      // Un lugar habilitado sin municipio viola places_enabled_complete después de vaciar las tablas hijas en la transacción.
      const malas = mapear([lugar("lugar-sint-c", [origen("denue:900004")]), lugar("lugar-sint-d", [origen("denue:900005")], { municipio_cve: null })], []);
      await expect(importar(db, malas, [])).rejects.toThrow();
      expect(await foto()).toBe(antes);
    });

    test("un fallo al escribir las tablas hijas (ya vaciadas) restituye todo el catálogo", async () => {
      const antes = await foto();
      const actividadInexistente = mapear([lugarA(), lugarB()], [lugar("osm-sint-a", [origen("osm:node/900003")], {
        actividades: [{ clave: "tomar_cafe_o_postre", tipo: "inferida", evidencia: "e", registro: "osm:node/900003" }, { clave: "actividad_inexistente", tipo: "explicita", evidencia: "e", registro: "osm:node/900003" }] })]);
      await expect(importar(db, actividadInexistente, EDS)).rejects.toThrow();
      expect(await foto()).toBe(antes);
    });

    test("si la derivación de intereses o actividades no reproduce lo consolidado, no se escribe nada", async () => {
      const antes = await foto();
      await expect(importar(db, mapear([lugarA("denue:900001", { intereses: ["comer"] })], []), [])).rejects.toThrow(/derivación.*no reproduce/);
      await expect(importar(db, mapear([lugarA("denue:900001", { actividades: [] })], []), [])).rejects.toThrow(/actividad consolidada ninguna/);
      expect(await foto()).toBe(antes);
    });

    test("una fuente sin fila en data_sources revierte la importación", async () => {
      const antes = await foto();
      await expect(importar(db, validas(), [{ fuente: "fantasma", edicion: "1", fecha_consulta: "2099-01-01" }])).rejects.toThrow(/sin fila en data_sources/);
      expect(await foto()).toBe(antes);
    });
  });

  // Enriquecimiento sintético (horarios reales de la base y una tabla futura): asociado por registro de origen, no por id de lugar.
  describe("asociaciones con el catálogo al reconstruir (D2/D3)", () => {
    const ENR = sql.identifier("prueba_enriquecimiento");
    const valores = async () => (await db.execute<{ r: string; lugar: string | null; v: string }>(sql`
      select e.record_id as r, coalesce(ps.place_id, op.id) as lugar, e.valor as v from ${ENR} e
      left join place_sources ps on ps.record_id = e.record_id left join osm_places op on op.record_id = e.osm_record_id order by 1, 2`)).map((x) => ({ ...x }));
    const anclaDenue = () => mapear([lugar("lugar-sint-a", [origen("denue:900001"), origen("overture:sint-1")]), lugar("lugar-sint-b", [origen("sic:900002")])], [lugar("osm-sint-a", [origen("osm:node/900003")])]);

    beforeAll(async () => {
      await soltarPruebas();
      await vaciar(db);
      await importar(db, anclaDenue(), []);
      await db.execute(sql`create table prueba_enriquecimiento (
        record_id text references place_sources(record_id), osm_record_id text references osm_places(record_id), valor text not null)`);
      await db.execute(sql`insert into prueba_enriquecimiento values ('overture:sint-1', null, 'horario A'), ('sic:900002', null, 'precio B'), (null, 'osm:node/900003', 'horario C')`);
    });
    afterAll(soltarPruebas);

    test("una fusión con cambio de ancla e id de lugar conserva las asociaciones", async () => {
      // La consolidación nueva fusiona sic:900002 con overture:sint-1 (ancla SIC: id nuevo) y deja denue:900001 solo.
      const fusion = mapear([lugar("lugar-sint-c", [origen("sic:900002"), origen("overture:sint-1")]), lugar("lugar-sint-d", [origen("denue:900001")])], [lugar("osm-sint-a", [origen("osm:node/900003")])]);
      const cambios = await importar(db, fusion, []);
      expect(cambios).toMatchObject({ lugares_nuevos: 2, lugares_eliminados: 2, registros_eliminados: 0, registros_que_cambian_de_lugar: 3 });
      expect(await valores()).toEqual([
        { r: "overture:sint-1", lugar: "lugar-sint-c", v: "horario A" }, { r: "sic:900002", lugar: "lugar-sint-c", v: "precio B" },
        { r: null as never, lugar: "osm-sint-a", v: "horario C" },
      ]);
      expect((await db.execute<{ n: number }>(sql`select count(*)::int as n from place_sources where is_anchor`))[0]!.n).toBe(2);
    });

    test("se bloquea si un registro asociado desaparece, sin cambiar nada", async () => {
      const antes = [await foto(), await valores()];
      const sinOverture = mapear([lugar("lugar-sint-c", [origen("sic:900002")]), lugar("lugar-sint-d", [origen("denue:900001")])], [lugar("osm-sint-a", [origen("osm:node/900003")])]);
      await expect(importar(db, sinOverture, [])).rejects.toThrow(/bloqueada[\s\S]*overture:sint-1/);
      const sinOsm = mapear([lugar("lugar-sint-c", [origen("sic:900002"), origen("overture:sint-1")]), lugar("lugar-sint-d", [origen("denue:900001")])], [lugar("osm-sint-b", [origen("osm:node/900004")])]);
      await expect(importar(db, sinOsm, [])).rejects.toThrow(/bloqueada[\s\S]*osm:node\/900003/);
      expect([await foto(), await valores()]).toEqual(antes);
    });

    test("rechaza asociaciones por id de lugar o con borrado en cascada", async () => {
      const actual = mapear([lugar("lugar-sint-c", [origen("sic:900002"), origen("overture:sint-1")]), lugar("lugar-sint-d", [origen("denue:900001")])], [lugar("osm-sint-a", [origen("osm:node/900003")])]);
      await db.execute(sql`create table prueba_por_lugar (place_id text references places(id))`);
      await expect(importar(db, actual, [])).rejects.toThrow(/prueba_por_lugar referencia places\.id/);
      await db.execute(sql`drop table prueba_por_lugar`);
      await db.execute(sql`create table prueba_cascada (record_id text references place_sources(record_id) on delete cascade)`);
      await expect(importar(db, actual, [])).rejects.toThrow(/ON DELETE borraría/);
      await db.execute(sql`drop table prueba_cascada`);
      expect(await importar(db, actual, [])).toMatchObject({ lugares_nuevos: 0, lugares_eliminados: 0, registros_que_cambian_de_lugar: 0 });
    });
  });

  describe("reconstrucción con enriquecimiento (horarios con días y franjas)", () => {
    const prov = { sourceId: "sic", sourceUrl: "https://ejemplo.test/ficha", checkedOn: "2026-12-05" };
    const horario = (o: Partial<typeof openingHours.$inferInsert> = {}): typeof openingHours.$inferInsert =>
      ({ placeRecordId: "sic:900002", originalText: "Lunes a viernes de 9:00 a 18:00", match: { metodo: "identificador" }, sourceRef: "h1", ...prov, ...o });
    const hijos = async () => JSON.stringify([await db.select().from(openingHours), await db.select().from(openingHourDays), await db.select().from(openingHourSlots)]);
    beforeAll(async () => { await soltarPruebas(); await vaciar(db); await importar(db, validas(), []); });
    afterAll(limpiarEnriquecimiento);

    test("importar el catálogo conserva horarios, días y franjas (sin renovar fechas) y se bloquea si un registro con horario desaparece", async () => {
      const [h] = await db.insert(openingHours).values(horario({ placeRecordId: "overture:sint-1", sourceRef: "h6" })).returning();
      await db.insert(openingHourDays).values([{ openingHourId: h!.id, weekday: 1, isClosed: false }, { openingHourId: h!.id, weekday: 2, isClosed: true }]);
      await db.insert(openingHourSlots).values({ openingHourId: h!.id, weekday: 1, opensAt: "09:00:00", closesAt: "18:00:00" });
      const antes = await hijos();
      await importar(db, validas(), []);
      expect(await hijos()).toBe(antes);
      const sinOverture = mapear([lugar("lugar-sint-a", [origen("denue:900001")]), lugarB()], [lugarOsm()]);
      await expect(importar(db, sinOverture, [])).rejects.toThrow(/bloqueada[\s\S]*opening_hours\.place_record_id[\s\S]*overture:sint-1/);
      expect(await hijos()).toBe(antes);
      expect(await n(placeSources)).toBe(3);
    });

    test("una fusión que mueve el registro con horario a otro lugar conserva la observación y su semana", async () => {
      const antes = await hijos();
      await importar(db, mapear([lugar("lugar-sint-z", [origen("sic:900002"), origen("overture:sint-1")]), lugar("lugar-sint-y", [origen("denue:900001")])], [lugarOsm()]), []);
      expect(await hijos()).toBe(antes);
      const r = await db.execute<{ lugar: string }>(sql`select ps.place_id as lugar from opening_hours oh join place_sources ps on ps.record_id = oh.place_record_id`);
      expect(r.map((x) => x.lugar)).toEqual(["lugar-sint-z"]);
      await importar(db, validas(), []);
    });
  });

  describe("protección de la importación desde la línea de comandos", () => {
    const hayDatos = existsSync("data/consolidated/lugares.ndjson") && existsSync("data/consolidated/osm/lugares_osm.ndjson");
    test.skipIf(!hayDatos)("--base=<otra> se niega a escribir si la conexión efectiva es distinta, y no cambia nada", async () => {
      await vaciar(db);
      const antes = await foto();
      const p = Bun.spawn(["bun", "scripts/db/importar.ts", "--base=otra_base"], { env: { ...process.env, DATABASE_URL: url! }, stdout: "pipe", stderr: "pipe" });
      const [salida, error, codigo] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
      expect(codigo).toBe(1);
      expect(error).toMatch(/no a «otra_base»; no se escribió nada/);
      expect(salida).toBe("");
      expect(await foto()).toBe(antes);
      expect(await n(places)).toBe(0);
    }, 120_000);
  });
});
