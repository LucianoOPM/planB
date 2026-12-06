// Importación del catálogo: mapeo de los archivos consolidados, migraciones y atomicidad de la carga.
// Las pruebas de PostgreSQL usan TEST_DATABASE_URL (base aparte en la misma instancia, nunca la de desarrollo)
// y filas sintéticas; se omiten si no está definida.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { count, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import { comprobarCompleto, importar, mapear } from "../scripts/db/importar";
import { categories, dataSources, municipalities, osmPlaces, places, placeSources } from "../src/db/schema";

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
  if (url && url === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL no puede ser la base de desarrollo");
  const db = drizzle({ connection: { url: url! } });
  const n = async (t: typeof places | typeof placeSources | typeof osmPlaces) => (await db.select({ n: count() }).from(t))[0]!.n;
  const validas = mapear(
    [lugar("lugar-sint-a", [origen("denue:900001"), origen("overture:sint-1")]), lugar("lugar-sint-b", [origen("sic:900002")])],
    [lugar("osm-sint-a", [origen("osm:node/900003", { licencias: ["ODbL 1.0"] })])],
  );

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: "drizzle" });
  });

  test("las migraciones crean los datos de referencia", async () => {
    const total = async (t: typeof categories | typeof municipalities | typeof dataSources) => (await db.select({ n: count() }).from(t))[0]!.n;
    expect([await total(dataSources), await total(municipalities), await total(categories)]).toEqual([4, 3, 48]);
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

  test("place_sources solo admite fuentes del catálogo principal", async () => {
    const osmEnPrincipal = { ...validas.filasOrigen[0]!, recordId: "osm:node/1", sourceId: "osm", externalId: "node/1" };
    const error = await (async () => db.insert(placeSources).values(osmEnPrincipal))().catch((e: Error) => e);
    expect(String((error as Error & { cause?: unknown }).cause)).toContain("place_sources_main_catalog");
  });
});
