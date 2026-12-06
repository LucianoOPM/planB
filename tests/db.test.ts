// Importación del catálogo: mapeo de los archivos consolidados, migraciones y atomicidad de la carga.
// Las pruebas de PostgreSQL usan TEST_DATABASE_URL (base aparte en la misma instancia, nunca la de desarrollo)
// y filas sintéticas; se omiten si no está definida.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { count, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import { comprobarCompleto, importar, mapear } from "../scripts/db/importar";
import { categories, dataSources, events, municipalities, openingHours, osmPlaces, places, placeSources, prices } from "../src/db/schema";

const origen = (id: string, o: Record<string, unknown> = {}) => ({
  id, fuente: id.split(":")[0]!, nombre: "Café Sintético", categoria: "cafe_postres", subcategoria: "cafeteria_neveria",
  estado_uso: "recomendable", motivos_estado: ["subcategoria"], licencias: ["CDLA-Permissive-2.0"], atribucion: "Fuente sintética", ...o,
});
const lugar = (id: string, registros: ReturnType<typeof origen>[], o: Record<string, unknown> = {}) => ({
  id, ancla: registros[0]!.id, fuentes: [...new Set(registros.map((r) => r.fuente))], registros_origen: registros,
  nombre: "Café Sintético", nombre_generico: false, categoria: "cafe_postres", subcategoria: "cafeteria_neveria",
  intereses: ["comer"], actividades: [], lat: 22.25, lon: -97.86, municipio_cve: "038", municipio_metodo: "poligono",
  direccion: null, telefonos: [], sitio_web: null, redes: [], estado_uso: "recomendable", motivos_estado: ["subcategoria"],
  motivos_resueltos_por_fusion: [], licencias: ["CDLA-Permissive-2.0"], atribuciones: ["Fuente sintética"],
  procedencia: { nombre: { registro: registros[0]!.id, fuente: registros[0]!.fuente } }, conflictos: [], ...o,
});

describe("Mapeo de archivos consolidados", () => {
  test("cada registro de origen conserva su id externo, ancla y licencias", () => {
    const f = mapear([lugar("lugar-sint1", [origen("denue:123"), origen("overture:abc-1")])], []);
    expect(f.filasOrigen.map((r) => [r.sourceId, r.externalId, r.isAnchor])).toEqual([["denue", "123", true], ["overture", "abc-1", false]]);
    expect(f.filasLugares[0]!.anchorRecordId).toBe("denue:123");
  });
  test("los excluidos nunca entran al catálogo", () => {
    expect(() => mapear([lugar("lugar-sint2", [origen("denue:1")], { estado_uso: "excluido" })], [])).toThrow(/no importable/);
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
  });
});

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)("PostgreSQL (base de pruebas)", () => {
  if (url && (url === process.env.DATABASE_URL || !/_test$/.test(new URL(url).pathname))) throw new Error("TEST_DATABASE_URL debe apuntar a una base aislada cuyo nombre termine en _test, nunca a la de desarrollo");
  const db = drizzle({ connection: { url: url! } });
  const n = async (t: typeof places | typeof placeSources | typeof osmPlaces) => (await db.select({ n: count() }).from(t))[0]!.n;
  const limpiarEnriquecimiento = async () => { await db.delete(prices); await db.delete(events); await db.delete(openingHours); };
  const validas = mapear(
    [lugar("lugar-sint-a", [origen("denue:900001"), origen("overture:sint-1")]), lugar("lugar-sint-b", [origen("sic:900002")])],
    [lugar("osm-sint-a", [origen("osm:node/900003", { licencias: ["ODbL 1.0"] })])],
  );

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: "drizzle" });
    await limpiarEnriquecimiento(); // restos de una ejecución interrumpida bloquearían las importaciones de abajo
  });

  test("las migraciones crean los datos de referencia", async () => {
    const total = async (t: typeof categories | typeof municipalities | typeof dataSources) => (await db.select({ n: count() }).from(t))[0]!.n;
    expect([await total(dataSources), await total(municipalities), await total(categories)]).toEqual([5, 3, 48]);
  });

  test("las fuentes del enriquecimiento tienen su frecuencia de comprobación", async () => {
    const f = Object.fromEntries((await db.select().from(dataSources)).map((d) => [d.id, d.enrichmentRefreshDays]));
    expect(f).toEqual({ denue: null, overture: null, osm: null, sic: 30, alltheplaces: 30 });
  });

  test("importar dos veces deja el mismo catálogo y registra la edición de las fuentes", async () => {
    const eds = [{ fuente: "denue", edicion: "2099-01", fecha_consulta: "2099-01-31" }];
    await importar(db, validas, eds);
    await importar(db, validas, eds);
    expect([await n(places), await n(placeSources), await n(osmPlaces)]).toEqual([2, 3, 1]);
    const [denue] = await db.select().from(dataSources).where(eq(dataSources.id, "denue"));
    expect([denue!.edition, denue!.retrievedOn]).toEqual(["2099-01", "2099-01-31"]);
  });

  test("un error de integridad revierte toda la importación", async () => {
    const antes = [await n(places), await n(placeSources), await n(osmPlaces)];
    // Un lugar habilitado sin municipio viola places_enabled_complete después de vaciar las tablas en la transacción.
    const malas = mapear([lugar("lugar-sint-c", [origen("denue:900004")]), lugar("lugar-sint-d", [origen("denue:900005")], { municipio_cve: null })], []);
    await expect(importar(db, malas, [])).rejects.toThrow();
    expect([await n(places), await n(placeSources), await n(osmPlaces)]).toEqual(antes);
  });

  // Enriquecimiento sintético (aún no existe en el esquema productivo): asociado por registro de origen, no por id de lugar.
  describe("asociaciones con el catálogo al reconstruir (D2/D3)", () => {
    const ENR = sql.identifier("prueba_enriquecimiento");
    const valores = async () => (await db.execute<{ r: string; lugar: string | null; v: string }>(sql`
      select e.record_id as r, coalesce(ps.place_id, op.id) as lugar, e.valor as v from ${ENR} e
      left join place_sources ps on ps.record_id = e.record_id left join osm_places op on op.record_id = e.osm_record_id order by 1, 2`)).map((x) => ({ ...x }));
    const anclaDenue = mapear([lugar("lugar-sint-a", [origen("denue:900001"), origen("overture:sint-1")]), lugar("lugar-sint-b", [origen("sic:900002")])],
      [lugar("osm-sint-a", [origen("osm:node/900003")])]);

    beforeAll(async () => {
      await db.execute(sql`drop table if exists prueba_enriquecimiento, prueba_cascada, prueba_por_lugar`);
      await importar(db, anclaDenue, []);
      await db.execute(sql`create table prueba_enriquecimiento (
        record_id text references place_sources(record_id), osm_record_id text references osm_places(record_id), valor text not null)`);
      await db.execute(sql`insert into prueba_enriquecimiento values ('overture:sint-1', null, 'horario A'), ('sic:900002', null, 'precio B'), (null, 'osm:node/900003', 'horario C')`);
    });
    afterAll(async () => { await db.execute(sql`drop table if exists prueba_enriquecimiento, prueba_cascada, prueba_por_lugar`); });

    test("una fusión con cambio de ancla e id de lugar conserva las asociaciones", async () => {
      // La consolidación nueva fusiona sic:900002 con overture:sint-1 (ancla SIC: id nuevo) y deja denue:900001 solo.
      const fusion = mapear([lugar("lugar-sint-c", [origen("sic:900002"), origen("overture:sint-1")]), lugar("lugar-sint-d", [origen("denue:900001")])],
        [lugar("osm-sint-a", [origen("osm:node/900003")])]);
      const cambios = await importar(db, fusion, []);
      expect(cambios).toMatchObject({ lugares_nuevos: 2, lugares_eliminados: 2, registros_eliminados: 0, registros_que_cambian_de_lugar: 3 });
      expect(await valores()).toEqual([
        { r: "overture:sint-1", lugar: "lugar-sint-c", v: "horario A" }, { r: "sic:900002", lugar: "lugar-sint-c", v: "precio B" },
        { r: null as never, lugar: "osm-sint-a", v: "horario C" },
      ]);
    });

    test("se bloquea si un registro asociado desaparece, sin cambiar nada", async () => {
      const antes = [await n(places), await n(placeSources), await valores()];
      const sinOverture = mapear([lugar("lugar-sint-c", [origen("sic:900002")]), lugar("lugar-sint-d", [origen("denue:900001")])], [lugar("osm-sint-a", [origen("osm:node/900003")])]);
      await expect(importar(db, sinOverture, [])).rejects.toThrow(/bloqueada[\s\S]*overture:sint-1/);
      const sinOsm = mapear([lugar("lugar-sint-c", [origen("sic:900002"), origen("overture:sint-1")]), lugar("lugar-sint-d", [origen("denue:900001")])], [lugar("osm-sint-b", [origen("osm:node/900004")])]);
      await expect(importar(db, sinOsm, [])).rejects.toThrow(/bloqueada[\s\S]*osm:node\/900003/);
      expect([await n(places), await n(placeSources), await valores()]).toEqual(antes);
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

  describe("enriquecimiento: horarios, precios y eventos", () => {
    const prov = { sourceId: "sic", sourceUrl: "https://ejemplo.test/ficha", checkedOn: "2026-12-05" };
    const lunVie = [[[540, 1080]], [[540, 1080]], [[540, 1080]], [[540, 1080]], [[540, 1080]], [], null];
    const horario = (o: Partial<typeof openingHours.$inferInsert> = {}): typeof openingHours.$inferInsert =>
      ({ placeRecordId: "sic:900002", week: lunVie as never, originalText: "Lunes a viernes de 9:00 a 18:00", match: { metodo: "identificador" }, sourceRef: "h1", ...prov, ...o });
    const precio = (o: Partial<typeof prices.$inferInsert> = {}): typeof prices.$inferInsert =>
      ({ placeRecordId: "sic:900002", kind: "publicado", minCents: 8000, maxCents: 8000, unit: "persona", condition: "general", originalText: "Entrada general: $80", match: { metodo: "identificador" }, sourceRef: "p1", ...prov, ...o });
    const evento = (o: Partial<typeof events.$inferInsert> = {}): typeof events.$inferInsert =>
      ({ title: "Función sintética", startsOn: "2026-12-10", endsOn: "2026-12-10", placeRecordId: "sic:900002", sourceRef: "e1", ...prov, ...o });
    // La restricción violada aparece en la causa del error de Bun SQL.
    const rechaza = async (f: () => PromiseLike<unknown>, restriccion: string) => {
      const e = await Promise.resolve(f()).then(() => null, (x: Error & { cause?: unknown }) => x);
      expect(e, `se esperaba que ${restriccion} rechazara la fila`).not.toBeNull();
      expect(String(e!.cause ?? e)).toContain(restriccion);
    };

    beforeAll(async () => { await importar(db, validas, []); });
    beforeEach(limpiarEnriquecimiento);
    afterAll(limpiarEnriquecimiento);

    test("horarios: se asocian a un registro del catálogo principal o de OSM, y solo a uno", async () => {
      await db.insert(openingHours).values([horario(), horario({ placeRecordId: null, osmRecordId: "osm:node/900003", sourceRef: "h2" })]);
      const [fila] = await db.select().from(openingHours).where(eq(openingHours.sourceRef, "h1"));
      expect(fila!.week).toEqual(lunVie as never); // null = desconocido y [] = cerrado sobreviven al viaje por jsonb
      await rechaza(() => db.insert(openingHours).values(horario({ osmRecordId: "osm:node/900003", sourceRef: "h3" })), "opening_hours_one_target");
      await rechaza(() => db.insert(openingHours).values(horario({ placeRecordId: null, sourceRef: "h4" })), "opening_hours_one_target");
      await rechaza(() => db.insert(openingHours).values(horario({ placeRecordId: "denue:inexistente", sourceRef: "h5" })), "opening_hours_place_record_id_place_sources_record_id_fkey");
    });

    test("horarios: la semana debe tener 7 días y al menos uno conocido; una observación no se repite", async () => {
      await rechaza(() => db.insert(openingHours).values(horario({ week: [null, null, null, null, null, null, null] })), "opening_hours_week_shape");
      await rechaza(() => db.insert(openingHours).values(horario({ week: [[[540, 1080]]] as never })), "opening_hours_week_shape");
      await db.insert(openingHours).values(horario());
      await rechaza(() => db.insert(openingHours).values(horario()), "opening_hours_source_ref_uq");
    });

    test("RESTRICT: un registro con horario, precio o evento asociado no puede borrarse del catálogo", async () => {
      await db.insert(openingHours).values(horario());
      await rechaza(() => db.delete(placeSources).where(eq(placeSources.recordId, "sic:900002")), "opening_hours_place_record_id_place_sources_record_id_fkey");
      await db.delete(openingHours);
      await db.insert(prices).values(precio());
      await rechaza(() => db.delete(placeSources).where(eq(placeSources.recordId, "sic:900002")), "prices_place_record_id_place_sources_record_id_fkey");
      await db.delete(prices);
      await db.insert(events).values(evento());
      await rechaza(() => db.delete(placeSources).where(eq(placeSources.recordId, "sic:900002")), "events_place_record_id_place_sources_record_id_fkey");
    });

    test("precios: gratuito publicado, estimación y rangos; desconocido es ausencia de fila, nunca 0", async () => {
      await db.insert(prices).values([
        precio({ minCents: 0, maxCents: 0, condition: "menor de 3 años", sourceRef: "p2" }), // gratuidad publicada
        precio({ kind: "estimado", minCents: 15000, maxCents: 25000, unit: "mesa", condition: null, sourceRef: "p3" }),
      ]);
      await rechaza(() => db.insert(prices).values(precio({ kind: "estimado", minCents: 0, maxCents: 0, sourceRef: "p4" })), "prices_estimate_not_free");
      await rechaza(() => db.insert(prices).values(precio({ minCents: 9000, maxCents: 8000, sourceRef: "p5" })), "prices_amounts");
      await rechaza(() => db.insert(prices).values(precio({ minCents: -1, sourceRef: "p6" })), "prices_amounts");
      await rechaza(() => db.insert(prices).values(precio({ currency: "pesos", sourceRef: "p7" })), "prices_currency_code");
    });

    test("precios: un solo destino (lugar, OSM o evento) y una observación no se repite, ni con condición nula", async () => {
      const [{ id }] = await db.insert(events).values(evento()).returning({ id: events.id });
      await db.insert(prices).values(precio({ placeRecordId: null, eventId: id, sourceRef: "p9" }));
      await rechaza(() => db.insert(prices).values(precio({ eventId: id, sourceRef: "p10" })), "prices_one_target");
      await rechaza(() => db.insert(prices).values(precio({ placeRecordId: null, sourceRef: "p11" })), "prices_one_target");
      await db.insert(prices).values(precio({ condition: null, sourceRef: "p12" }));
      await rechaza(() => db.insert(prices).values(precio({ condition: null, sourceRef: "p12" })), "prices_source_ref_uq");
      await rechaza(() => db.delete(events).where(eq(events.id, id)), "prices_event_id_events_id_fkey");
    });

    test("eventos: ubicación identificable, fechas ordenadas y coordenadas completas", async () => {
      await db.insert(events).values([
        evento(), // ubicado por registro del catálogo
        evento({ placeRecordId: null, venueName: "Plaza sintética", municipalityCode: "038", lat: 22.25, lon: -97.86, sourceRef: "e2" }),
      ]);
      await rechaza(() => db.insert(events).values(evento({ placeRecordId: null, sourceRef: "e3" })), "events_located");
      await rechaza(() => db.insert(events).values(evento({ placeRecordId: null, venueName: "Sin municipio", sourceRef: "e4" })), "events_located");
      await rechaza(() => db.insert(events).values(evento({ osmRecordId: "osm:node/900003", venueName: "Recinto", municipalityCode: "038", sourceRef: "e5" })), "events_one_place_at_most");
      await rechaza(() => db.insert(events).values(evento({ endsOn: "2026-12-09", sourceRef: "e6" })), "events_dates_ordered");
      await rechaza(() => db.insert(events).values(evento({ lat: 22.25, sourceRef: "e7" })), "events_coords_pair");
      await rechaza(() => db.insert(events).values(evento({ title: "  ", sourceRef: "e8" })), "events_title_present");
    });

    test("eventos: los instantes solo existen con hora publicada y coinciden con la fecha local (America/Monterrey)", async () => {
      // 2026-12-11T01:30Z es el 10 de diciembre a las 19:30 en Monterrey (UTC-6): la fecha local es la del evento.
      const tarde = new Date("2026-12-11T01:30:00Z"), fin = new Date("2026-12-11T03:00:00Z");
      await db.insert(events).values([
        evento({ sourceRef: "e9", startsAt: tarde, endsAt: fin }),
        evento({ sourceRef: "e10", endsOn: "2027-01-31" }), // exposición sin hora: solo fechas, sin inventar instantes
        evento({ sourceRef: "e11", startsAt: tarde, endsOn: "2027-01-31" }), // hora de inicio sin hora de fin
      ]);
      await rechaza(() => db.insert(events).values(evento({ sourceRef: "e12", startsOn: "2026-12-11", endsOn: "2026-12-11", startsAt: tarde })), "events_starts_at_local_date");
      await rechaza(() => db.insert(events).values(evento({ sourceRef: "e13", endsAt: fin })), "events_ends_at_consistent"); // fin sin inicio
      await rechaza(() => db.insert(events).values(evento({ sourceRef: "e14", startsAt: tarde, endsAt: new Date("2026-12-11T01:00:00Z") })), "events_ends_at_consistent");
      await rechaza(() => db.insert(events).values(evento({ sourceRef: "e15", startsAt: tarde, endsAt: new Date("2026-12-12T03:00:00Z") })), "events_ends_at_consistent"); // otro día local
    });

    test("db:import conserva el enriquecimiento (no renueva fechas) y se bloquea si un registro con horario desaparece", async () => {
      await db.insert(openingHours).values(horario({ placeRecordId: "overture:sint-1", sourceRef: "h6" }));
      const antes = await db.select().from(openingHours);
      await importar(db, validas, []);
      expect(await db.select().from(openingHours)).toEqual(antes);
      const sinOverture = mapear([lugar("lugar-sint-a", [origen("denue:900001")]), lugar("lugar-sint-b", [origen("sic:900002")])], [lugar("osm-sint-a", [origen("osm:node/900003", { licencias: ["ODbL 1.0"] })])]);
      await expect(importar(db, sinOverture, [])).rejects.toThrow(/bloqueada[\s\S]*opening_hours\.place_record_id[\s\S]*overture:sint-1/);
      expect(await db.select().from(openingHours)).toEqual(antes);
      expect(await n(placeSources)).toBe(3);
    });
  });

  test("place_sources solo admite fuentes del catálogo principal", async () => {
    const osmEnPrincipal = { ...validas.filasOrigen[0]!, recordId: "osm:node/1", sourceId: "osm", externalId: "node/1" };
    const error = await (async () => db.insert(placeSources).values(osmEnPrincipal))().catch((e: Error) => e);
    expect(String((error as Error & { cause?: unknown }).cause)).toContain("place_sources_main_catalog");
  });
});
