// Esquema relacional en PostgreSQL real: datos de referencia, restricciones, claves compuestas, enums, JSONB, horarios,
// vista de licencias y consultas representativas. Usa TEST_DATABASE_URL (base aislada cuyo nombre termina en _test, nunca la
// de desarrollo) y filas sintéticas; se omite si no está definida. Cada prueba corre dentro de una transacción que se revierte,
// y cada violación esperada en un punto de guardado: la base de pruebas queda con los datos de referencia y nada más.
import { readFileSync, readdirSync } from "node:fs";
import { beforeAll, describe, expect, test } from "bun:test";
import { count, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import type { PgTable } from "drizzle-orm/pg-core";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import {
  activities, categories, categoryActivities, categoryInterests, dataSources, events, interests, municipalities, openingHourDays,
  openingHourSlots, openingHours, osmPlaceActivities, osmPlaces, placeFieldSources, placeSourceDatasets, placeSources, places, prices,
} from "../src/db/schema";
import { filasASemana, semanaAFilas, type Semana } from "../src/db/semana";
import { guardaBasePruebas } from "./fixtures-catalogo";

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)("Esquema en PostgreSQL (base de pruebas)", () => {
  if (url) guardaBasePruebas(url, process.env.DATABASE_URL);
  const db = drizzle({ connection: { url: url! } });
  type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

  class Revertir extends Error {}
  /** Ejecuta la prueba dentro de una transacción y la revierte siempre. */
  const enTx = async (f: (tx: Tx) => Promise<void>) => {
    await db.transaction(async (tx) => { await f(tx); throw new Revertir(); }).catch((e) => { if (!(e instanceof Revertir)) throw e; });
  };
  /** La restricción violada aparece en el mensaje o en la causa del error de Bun SQL; el punto de guardado deja usable la transacción. */
  const rechaza = async (tx: Tx, f: (t: Tx) => PromiseLike<unknown>, esperado: string) => {
    const e = await tx.transaction((sp) => Promise.resolve(f(sp as unknown as Tx))).then(() => null, (x: Error & { cause?: unknown }) => x);
    expect(e, `se esperaba que «${esperado}» rechazara la operación`).not.toBeNull();
    expect(`${e!.message} ${String((e as { cause?: unknown }).cause ?? "")}`).toContain(esperado);
  };
  const filas = async <T extends Record<string, any> = Record<string, unknown>>(tx: Tx, q: ReturnType<typeof sql>) => ((await tx.execute(q)) as unknown as T[]).map((x) => ({ ...x }));

  const lugar = (id: string, o: Partial<typeof places.$inferInsert> = {}): typeof places.$inferInsert => ({
    id, name: "Café Sintético", genericName: false, category: "cafe_postres", subcategory: "cafeteria_neveria", status: "recomendable",
    statusReasons: ["subcategoria"], lat: 22.25, lon: -97.86, municipalityCode: "038", municipalityMethod: "poligono", ...o,
  });
  const registro = (recordId: string, placeId: string, o: Partial<typeof placeSources.$inferInsert> = {}): typeof placeSources.$inferInsert => {
    const i = recordId.indexOf(":");
    return { recordId, placeId, sourceId: recordId.slice(0, i), externalId: recordId.slice(i + 1), isAnchor: false, name: "Café Sintético",
      category: "cafe_postres", subcategory: "cafeteria_neveria", recordStatus: "recomendable", recordStatusReasons: [], ...o };
  };
  const osm = (id: string, recordId: string, o: Partial<typeof osmPlaces.$inferInsert> = {}): typeof osmPlaces.$inferInsert => ({ ...lugar(id), recordId, ...o });
  /** Lugar con un registro ancla; devuelve nada: los ids son los dados. */
  const sembrar = async (tx: Tx, id = "lugar-a", recordId = "denue:1") => {
    await tx.insert(places).values(lugar(id));
    await tx.insert(placeSources).values(registro(recordId, id, { isAnchor: true }));
  };

  beforeAll(async () => {
    // Una base con el modelo anterior (migraciones retiradas) no se migra encima: debe reconstruirse con autorización (etapa 4).
    const previa = await db.execute(sql`select 1 from information_schema.tables where table_schema = 'public' and table_name = 'places'
      and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'places' and column_name = 'contacts')`);
    if (previa.length) throw new Error("TEST_DATABASE_URL contiene el modelo de datos anterior: use una base nueva (p. ej. hangout_rediseno_test); hangout_test se reconstruye en la etapa 4");
    await migrate(db, { migrationsFolder: "drizzle" });
  });

  describe("datos de referencia", () => {
    test("las migraciones crean los vocabularios completos", async () => {
      const total = async (t: PgTable) => (await db.select({ n: count() }).from(t))[0]!.n;
      expect([await total(dataSources), await total(municipalities), await total(categories), await total(interests), await total(activities), await total(categoryInterests), await total(categoryActivities)])
        .toEqual([5, 3, 48, 10, 27, 80, 46]);
    });

    test("las fuentes del enriquecimiento tienen su frecuencia de comprobación", async () => {
      const f = Object.fromEntries((await db.select().from(dataSources)).map((d) => [d.id, d.enrichmentRefreshDays]));
      expect(f).toEqual({ denue: null, overture: null, osm: null, sic: 30, alltheplaces: 30 });
    });

    test("toda categoría tiene al menos un interés, y a lo sumo una actividad (46 de 48 la tienen)", async () => {
      await enTx(async (tx) => {
        expect(await filas(tx, sql`select category, subcategory from categories c where not exists (select 1 from category_interests i where (i.category, i.subcategory) = (c.category, c.subcategory))`)).toEqual([]);
        expect(await filas(tx, sql`select category, subcategory from categories c where (select count(*) from category_activities a where (a.category, a.subcategory) = (c.category, c.subcategory)) > 1`)).toEqual([]);
        expect(await filas(tx, sql`select category, subcategory from categories c where not exists (select 1 from category_activities a where (a.category, a.subcategory) = (c.category, c.subcategory)) order by 1, 2`))
          .toEqual([{ category: "entretenimiento", subcategory: "otros" }, { category: "entretenimiento", subcategory: "salon_eventos" }]);
      });
    });

    test("las semillas son reproducibles: ejecutarlas de nuevo no cambia nada", async () => {
      const dir = readdirSync("drizzle").find((d) => d.endsWith("_seed-reference-data"))!;
      const sentencias = readFileSync(`drizzle/${dir}/migration.sql`, "utf8").split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
      const foto = async () => JSON.stringify(await filas(db as unknown as Tx, sql`select (select jsonb_agg(d order by id) from data_sources d) a, (select jsonb_agg(c order by category, subcategory) from categories c) b,
        (select count(*) from category_interests) c, (select count(*) from category_activities) d`));
      const antes = await foto();
      for (const s of sentencias) await db.execute(sql.raw(s));
      expect(await foto()).toBe(antes);
    });
  });

  describe("lugares: restricciones de columna", () => {
    test("par de categoría, coordenadas, municipio y estado habilitado", async () => {
      await enTx(async (tx) => {
        await tx.insert(places).values([lugar("l1"), lugar("l2", { category: null, subcategory: null, status: "pendiente", statusReasons: ["sin_nombre"] })]);
        await rechaza(tx, (t) => t.insert(places).values(lugar("x1", { subcategory: null })), "places_category_pair");
        await rechaza(tx, (t) => t.insert(places).values(lugar("x2", { lon: null })), "places_coords_pair");
        await rechaza(tx, (t) => t.insert(places).values(lugar("x3", { lat: 91 })), "places_coords_range");
        await rechaza(tx, (t) => t.insert(places).values(lugar("x4", { lon: -181 })), "places_coords_range");
        await rechaza(tx, (t) => t.insert(places).values(lugar("x5", { municipalityMethod: null })), "places_municipality_pair");
        await rechaza(tx, (t) => t.insert(places).values(lugar("x6", { municipalityCode: null, municipalityMethod: null })), "places_enabled_complete");
        await rechaza(tx, (t) => t.insert(places).values(lugar("x7", { category: null, subcategory: null })), "places_enabled_complete");
        await rechaza(tx, (t) => t.insert(places).values(lugar("x8", { category: "comida", subcategory: "inexistente" })), "places_category_fk");
        await rechaza(tx, (t) => t.insert(places).values(lugar("x9", { municipalityCode: "999" })), "places_municipality_code_municipalities_code_fkey");
      });
    });

    // Migración *_integrity-checks (docs/AUDITORIA-BD.md §2). Las mismas dos restricciones de nombre rigen en places y osm_places.
    test("nombre ausente solo en lugares pendientes, y un nombre genérico o ausente lleva un motivo de nombre (la inversa no es regla)", async () => {
      await enTx(async (tx) => {
        const sinNombre = { name: null, genericName: true, status: "pendiente" as const, statusReasons: ["sin_nombre" as const] };
        await tx.insert(places).values([
          lugar("n1", sinNombre), // sin nombre y pendiente: válido (name NULL se trata explícitamente)
          lugar("n2", { genericName: true, status: "pendiente", statusReasons: ["nombre_generico", "confianza_baja"] }),
          lugar("n3", { name: null, genericName: true, status: "pendiente", statusReasons: ["confianza_baja", "sin_nombre"] }),
          lugar("n4", { genericName: false, status: "pendiente", statusReasons: ["sin_nombre"] }), // el motivo sin que el flag lo marque: permitido
        ]);
        await tx.insert(osmPlaces).values([osm("o1", "osm:node/1", sinNombre), osm("o2", "osm:node/2", { genericName: true, status: "pendiente", statusReasons: ["nombre_generico"] })]);
        for (const [tabla, ins, fila] of [
          ["places", (t: Tx, o: object) => t.insert(places).values(lugar("x", o)), (o: object) => o],
          ["osm_places", (t: Tx, o: object) => t.insert(osmPlaces).values(osm("x", "osm:node/9", o)), (o: object) => o],
        ] as const) {
          await rechaza(tx, (t) => ins(t, fila({ name: null, genericName: true, statusReasons: ["sin_nombre"] })), `${tabla}_named_or_pending`); // habilitado sin nombre
          await rechaza(tx, (t) => ins(t, fila({ name: null, genericName: true, status: "contextual", statusReasons: ["sin_nombre"] })), `${tabla}_named_or_pending`);
          await rechaza(tx, (t) => ins(t, fila({ genericName: true })), `${tabla}_generic_name_reason`); // genérico con motivos que no son de nombre
          await rechaza(tx, (t) => ins(t, fila({ genericName: true, status: "pendiente", statusReasons: ["confianza_baja"] })), `${tabla}_generic_name_reason`);
        }
      });
    });

    test("un motivo no puede estar a la vez pendiente y resuelto por una fusión", async () => {
      await enTx(async (tx) => {
        await tx.insert(places).values([
          lugar("r1"), // sin motivos resueltos (por defecto)
          lugar("r2", { statusReasonsResolved: ["confianza_baja", "categoria_ambigua"] }),
          lugar("r3", { status: "pendiente", statusReasons: ["confianza_baja"], statusReasonsResolved: ["categoria_ambigua"] }),
        ]);
        await rechaza(tx, (t) => t.insert(places).values(lugar("x1", { statusReasonsResolved: ["subcategoria"] })), "places_reasons_resolved_disjoint");
        await rechaza(tx, (t) => t.insert(places).values(lugar("x2", { status: "pendiente", statusReasons: ["confianza_baja", "sin_nombre"], statusReasonsResolved: ["categoria_ambigua", "sin_nombre"] })), "places_reasons_resolved_disjoint");
      });
    });

    test("dirección: componentes solo con texto, y código postal de 5 dígitos", async () => {
      await enTx(async (tx) => {
        await tx.insert(places).values([
          lugar("d1", { addressText: "Calle 1 #2, Centro", street: "Calle 1", streetNumber: "SN", neighborhood: "Centro", postalCode: "89000" }),
          lugar("d2", { addressText: "Solo texto" }),
        ]);
        await rechaza(tx, (t) => t.insert(places).values(lugar("d3", { street: "Calle sin texto" })), "places_address_coherent");
        for (const cp of ["8900", "890000", "<<not-applicable>>", "89 00", "97.898798", "8900\n"]) await rechaza(tx, (t) => t.insert(places).values(lugar("d4", { addressText: "x", postalCode: cp })), "places_postal_code");
      });
    });
  });

  describe("enums y arreglos de motivos", () => {
    test("un motivo inexistente se rechaza y los arreglos de enum viajan como arreglos", async () => {
      await enTx(async (tx) => {
        await tx.insert(places).values(lugar("m1", { statusReasons: ["subcategoria", "nombre_generico"], statusReasonsResolved: ["sin_nombre"] }));
        const [fila] = await tx.select().from(places);
        expect(fila!.statusReasons).toEqual(["subcategoria", "nombre_generico"]); // si Bun SQL devolviera «{a,b}» como texto, esto fallaría
        expect(fila!.statusReasonsResolved).toEqual(["sin_nombre"]);
        expect(await filas(tx, sql`select id from places where 'nombre_generico' = any(status_reasons)`)).toEqual([{ id: "m1" }]);
        await rechaza(tx, (t) => t.execute(sql`insert into places (id, generic_name, status, status_reasons, lat, lon) values ('m2', false, 'pendiente', '{motivo_falso}', null, null)`), "status_reason");
        await rechaza(tx, (t) => t.insert(places).values(lugar("m3", { statusReasons: [] })), "places_reasons_present");
        await rechaza(tx, (t) => t.execute(sql`insert into places (id, generic_name, status, status_reasons) values ('m4', false, 'pendiente', array['sin_nombre', null]::status_reason[])`), "places_reasons_present");
        await rechaza(tx, (t) => t.execute(sql`insert into places (id, generic_name, status, status_reasons, status_reasons_resolved) values ('m5', false, 'pendiente', '{sin_nombre}', array[null]::status_reason[])`), "places_reasons_resolved_no_nulls");
        await rechaza(tx, (t) => t.execute(sql`insert into places (id, generic_name, status, status_reasons) values ('m6', false, 'inexistente', '{sin_nombre}')`), "usage_status");
      });
    });
  });

  describe("JSONB: contactos y conflictos", () => {
    const conContactos = (id: string, contacts: unknown) => lugar(id, { contacts: contacts as never });
    test("acepta {} y listas de contactos con procedencia, con a lo sumo un sitio web principal", async () => {
      await enTx(async (tx) => {
        await tx.insert(places).values([
          lugar("c0"), // por defecto: {}
          conContactos("c1", { phone: [{ value: "+528330000001", source_records: ["denue:1"] }, { value: "8330000002" }], website: [{ value: "https://a.mx", primary: true }, { value: "https://b.mx" }], facebook: [{ value: "https://facebook.com/x" }] }),
        ]);
        const [c0] = await filas<{ contacts: unknown }>(tx, sql`select contacts from places where id = 'c0'`);
        expect(c0!.contacts).toEqual({});
        const valores = await filas(tx, sql`select c.k as tipo, e->>'value' as valor from places p, jsonb_each(p.contacts) c(k, v), jsonb_array_elements(c.v) e where p.id = 'c1' order by 1, 2`);
        expect(valores).toEqual([{ tipo: "facebook", valor: "https://facebook.com/x" }, { tipo: "phone", valor: "+528330000001" }, { tipo: "phone", valor: "8330000002" }, { tipo: "website", valor: "https://a.mx" }, { tipo: "website", valor: "https://b.mx" }]);
      });
    });
    test("rechaza contactos mal formados", async () => {
      await enTx(async (tx) => {
        const malos: [string, unknown][] = [
          ["no es objeto", []], ["valor no es lista", { phone: "833" }], ["lista vacía", { phone: [] }], ["elemento no es objeto", { phone: ["833"] }],
          ["sin value", { phone: [{ source_records: ["denue:1"] }] }], ["value vacío", { phone: [{ value: "" }] }], ["value no es texto", { phone: [{ value: 833 }] }],
          ["dos principales", { website: [{ value: "a", primary: true }, { value: "b", primary: true }] }],
        ];
        for (const [, v] of malos) await rechaza(tx, (t) => t.insert(places).values(conContactos("cx", v)), "places_contacts_shape");
        await rechaza(tx, (t) => t.insert(places).values(lugar("cy", { conflicts: {} as never })), "places_conflicts_shape");
        await rechaza(tx, (t) => t.insert(places).values(lugar("cz", { conflicts: null as never })), "conflicts");
      });
    });
    test("conflicts: lista de discrepancias; se consulta por campo sin interpretarla", async () => {
      await enTx(async (tx) => {
        await tx.insert(places).values([
          lugar("k1", { conflicts: [{ campo: "coordenadas", detalle: "d", valores: [{ registro: "denue:1", valor: [22.2, -97.8] }, { registro: "overture:a", valor: [22.3, -97.9] }] }] }),
          lugar("k2", { conflicts: [{ campo: "subcategoria", detalle: "d", valores: [{ registro: "denue:2", valor: "comida/restaurante" }, { registro: "overture:b", valor: "comida/mariscos" }] }] }),
          lugar("k3"),
        ]);
        expect(await filas(tx, sql`select id from places where conflicts @> '[{"campo":"coordenadas"}]' order by 1`)).toEqual([{ id: "k1" }]);
      });
    });
  });

  describe("place_sources, procedencia por campo y datasets", () => {
    test("solo fuentes del catálogo principal, con record_id coherente y externo único", async () => {
      await enTx(async (tx) => {
        await sembrar(tx);
        await rechaza(tx, (t) => t.insert(placeSources).values(registro("osm:node/1", "lugar-a", { sourceId: "osm", externalId: "node/1" })), "place_sources_main_catalog");
        await rechaza(tx, (t) => t.insert(placeSources).values(registro("denue:2", "lugar-a", { externalId: "3" })), "place_sources_record_id_format");
        await rechaza(tx, (t) => t.insert(placeSources).values(registro("denue:3", "lugar-a", { sourceId: "sic" })), "place_sources_record_id_format");
        await rechaza(tx, (t) => t.insert(placeSources).values(registro("denue:", "lugar-a", { externalId: "" })), "place_sources_record_id_format");
        await rechaza(tx, (t) => t.insert(placeSources).values(registro("denue:4", "lugar-inexistente")), "place_sources_place_id_places_id_fkey");
        await rechaza(tx, (t) => t.insert(placeSources).values(registro("denue:5", "lugar-a", { category: "comida", subcategory: "inexistente" })), "place_sources_category_fk");
        await rechaza(tx, (t) => t.insert(placeSources).values(registro("denue:6", "lugar-a", { subcategory: null })), "place_sources_category_pair");
        await rechaza(tx, (t) => t.insert(placeSources).values(registro("denue:7", "lugar-a", { recordStatusReasons: ["motivo_falso" as never] })), "status_reason");
        await tx.insert(placeSources).values(registro("sic:9", "lugar-a")); // un registro más del mismo lugar
        await rechaza(tx, (t) => t.insert(placeSources).values(registro("denue:1", "lugar-a")), "place_sources_pkey");
      });
    });

    test("ancla: a lo sumo una por lugar (índice único parcial); varios lugares tienen cada uno la suya", async () => {
      await enTx(async (tx) => {
        await sembrar(tx);
        await sembrar(tx, "lugar-b", "denue:2");
        await tx.insert(placeSources).values(registro("sic:1", "lugar-a")); // no ancla: sin límite
        await tx.insert(placeSources).values(registro("sic:2", "lugar-a"));
        await rechaza(tx, (t) => t.insert(placeSources).values(registro("sic:3", "lugar-a", { isAnchor: true })), "place_sources_one_anchor_uq");
        await rechaza(tx, (t) => t.update(placeSources).set({ isAnchor: true }).where(sql`record_id = 'sic:1'`), "place_sources_one_anchor_uq");
        // Mover el ancla: primero se retira la marca anterior, en la misma transacción.
        await tx.update(placeSources).set({ isAnchor: false }).where(sql`record_id = 'denue:1'`);
        await tx.update(placeSources).set({ isAnchor: true }).where(sql`record_id = 'sic:1'`);
        expect(await filas(tx, sql`select record_id from place_sources where place_id = 'lugar-a' and is_anchor`)).toEqual([{ record_id: "sic:1" }]);
        // La base no exige que exista un ancla (lo valida el importador): un lugar sin ancla es posible y detectable.
        await tx.update(placeSources).set({ isAnchor: false }).where(sql`record_id = 'sic:1'`);
        expect(await filas(tx, sql`select p.id from places p where not exists (select 1 from place_sources s where s.place_id = p.id and s.is_anchor) order by 1`)).toEqual([{ id: "lugar-a" }]);
      });
    });

    test("procedencia por campo: el registro debe pertenecer al lugar (clave compuesta) y desaparece con él", async () => {
      await enTx(async (tx) => {
        await sembrar(tx);
        await sembrar(tx, "lugar-b", "denue:2");
        await tx.insert(placeFieldSources).values([{ placeId: "lugar-a", field: "nombre", recordId: "denue:1" }, { placeId: "lugar-a", field: "sitio_web", recordId: "denue:1" }]);
        await rechaza(tx, (t) => t.insert(placeFieldSources).values({ placeId: "lugar-a", field: "direccion", recordId: "denue:2" }), "place_field_sources_record_fk"); // registro de otro lugar
        await rechaza(tx, (t) => t.insert(placeFieldSources).values({ placeId: "lugar-a", field: "nombre", recordId: "denue:1" }), "place_field_sources_pkey");
        await rechaza(tx, (t) => t.insert(placeFieldSources).values({ placeId: "lugar-a", field: "campo_falso" as never, recordId: "denue:1" }), "place_field");
        // Consulta 10: procedencia de un campo.
        expect(await filas(tx, sql`select fs.record_id, ps.source_id from place_field_sources fs join place_sources ps on ps.record_id = fs.record_id where fs.place_id = 'lugar-a' and fs.field = 'nombre'`)).toEqual([{ record_id: "denue:1", source_id: "denue" }]);
        await tx.execute(sql`delete from places where id = 'lugar-a'`);
        expect(await filas(tx, sql`select * from place_field_sources`)).toEqual([]);
        expect(await filas(tx, sql`select record_id from place_sources`)).toEqual([{ record_id: "denue:2" }]); // el otro lugar no se toca
      });
    });

    test("datasets de Overture: pseudo-dataset sin id único, fechas con zona o civiles, y vuelta exacta de timestamptz", async () => {
      await enTx(async (tx) => {
        await tx.insert(places).values(lugar("o1"));
        await tx.insert(placeSources).values(registro("overture:aaa", "o1", { isAnchor: true }));
        const t = new Date("2026-11-11T15:48:27.000Z");
        await tx.insert(placeSourceDatasets).values([
          { recordId: "overture:aaa", dataset: "meta", providerRecordId: "123", license: "CDLA-Permissive-2.0", updateTime: new Date("2026-11-02T00:00:00.000Z") },
          { recordId: "overture:aaa", dataset: "Overture", providerRecordId: null, license: "CDLA-Permissive-2.0", updateTime: t },
          { recordId: "overture:aaa", dataset: "Foursquare", providerRecordId: "f1", license: "Apache-2.0", updateDate: "2026-04-05" }, // sin zona: fecha civil, sin instante
          { recordId: "overture:aaa", dataset: "OpenTravel", providerRecordId: "t1", license: "CDLA-Permissive-2.0" }, // sin fecha
        ]);
        const leidas = await tx.select().from(placeSourceDatasets);
        expect(leidas.find((d) => d.dataset === "Overture")!.updateTime).toEqual(t);
        expect(leidas.find((d) => d.dataset === "Foursquare")).toMatchObject({ updateTime: null, updateDate: "2026-04-05" });
        await rechaza(tx, (q) => q.insert(placeSourceDatasets).values({ recordId: "overture:aaa", dataset: "Overture", providerRecordId: null, license: "CDLA-Permissive-2.0" }), "place_source_datasets_uq"); // NULLS NOT DISTINCT
        await rechaza(tx, (q) => q.insert(placeSourceDatasets).values({ recordId: "overture:aaa", dataset: "x", license: "y", updateTime: t, updateDate: "2026-01-01" }), "place_source_datasets_one_time");
        await rechaza(tx, (q) => q.insert(placeSourceDatasets).values({ recordId: "overture:no", dataset: "x", license: "y" }), "place_source_datasets_record_id_place_sources_record_id_fkey");
      });
    });

    test("vista de licencias: DENUE y SIC toman la de su proveedor; Overture, la de sus datasets y la atribución de su edición", async () => {
      await enTx(async (tx) => {
        await tx.execute(sql`update data_sources set edition = '2026-11-18.0' where id = 'overture'`);
        await tx.insert(places).values([lugar("v1"), lugar("v2"), lugar("v3")]);
        await tx.insert(placeSources).values([registro("denue:1", "v1", { isAnchor: true }), registro("sic:1", "v2", { isAnchor: true }), registro("overture:z", "v3", { isAnchor: true })]);
        await tx.insert(placeSourceDatasets).values([
          { recordId: "overture:z", dataset: "Overture", license: "CDLA-Permissive-2.0" },
          { recordId: "overture:z", dataset: "meta", providerRecordId: "1", license: "CDLA-Permissive-2.0" },
          { recordId: "overture:z", dataset: "Foursquare", providerRecordId: "2", license: "Apache-2.0" },
          { recordId: "overture:z", dataset: "Microsoft", providerRecordId: "3", license: "CDLA-Permissive-2.0" },
        ]);
        const v = Object.fromEntries((await filas<{ record_id: string; licenses: string[]; attribution: string }>(tx, sql`select * from place_source_licensing`)).map((r) => [r.record_id, r]));
        const fuentes = Object.fromEntries((await db.select().from(dataSources)).map((d) => [d.id, d]));
        expect(v["denue:1"]).toEqual({ record_id: "denue:1", licenses: [fuentes.denue!.license], attribution: fuentes.denue!.attribution });
        expect(v["sic:1"]).toEqual({ record_id: "sic:1", licenses: [fuentes.sic!.license], attribution: fuentes.sic!.attribution });
        // Datasets distintos de Overture en orden alfabético sin distinguir mayúsculas, luego Overture; licencias distintas y ordenadas.
        expect(v["overture:z"]).toEqual({ record_id: "overture:z", licenses: ["Apache-2.0", "CDLA-Permissive-2.0"], attribution: "© Overture Maps Foundation, Places 2026-11-18.0 (datasets: Foursquare, meta, Microsoft, Overture)" });
        // Consulta 12: licencias y atribuciones aplicables a un lugar.
        expect((await filas(tx, sql`select distinct l.licenses, l.attribution from place_source_licensing l join place_sources ps using (record_id) where ps.place_id = 'v1'`)).length).toBe(1);
      });
    });
  });

  describe("OSM", () => {
    test("catálogo independiente: record_id con formato, mismas restricciones que places y actividades explícitas", async () => {
      await enTx(async (tx) => {
        await tx.insert(osmPlaces).values([osm("osm-a", "osm:node/1"), osm("osm-b", "osm:way/22", { contacts: { phone: [{ value: "833" }] } })]);
        for (const r of ["node/1", "osm:node/x", "osm:area/1", "denue:1", "osm:node/1 "]) await rechaza(tx, (t) => t.insert(osmPlaces).values(osm("osm-x", r)), "osm_places_record_id_format");
        await rechaza(tx, (t) => t.insert(osmPlaces).values(osm("osm-y", "osm:node/1")), "osm_places_record_id_key");
        await rechaza(tx, (t) => t.insert(osmPlaces).values(osm("osm-z", "osm:node/9", { category: null, subcategory: null })), "osm_places_enabled_complete");
        await rechaza(tx, (t) => t.insert(osmPlaces).values(osm("osm-w", "osm:node/8", { postalCode: "12", addressText: "x" })), "osm_places_postal_code");
        await tx.insert(osmPlaceActivities).values({ osmPlaceId: "osm-a", activity: "practicar_futbol", evidence: "sport=soccer" });
        await rechaza(tx, (t) => t.insert(osmPlaceActivities).values({ osmPlaceId: "osm-a", activity: "practicar_futbol", evidence: "x" }), "osm_place_activities_pkey");
        await rechaza(tx, (t) => t.insert(osmPlaceActivities).values({ osmPlaceId: "osm-a", activity: "inventada", evidence: "x" }), "osm_place_activities_activity_activities_key_fkey");
        // Consulta 5b: actividades efectivas = las de su categoría más las explícitas.
        expect(await filas(tx, sql`select ca.activity from osm_places o join category_activities ca on (ca.category, ca.subcategory) = (o.category, o.subcategory) where o.id = 'osm-a'
          union select activity from osm_place_activities where osm_place_id = 'osm-a' order by 1`)).toEqual([{ activity: "practicar_futbol" }, { activity: "tomar_cafe_o_postre" }]);
        await tx.execute(sql`delete from osm_places where id = 'osm-a'`);
        expect(await filas(tx, sql`select * from osm_place_activities`)).toEqual([]);
      });
    });
  });

  describe("consultas representativas sobre datos sintéticos", () => {
    test("por municipio, categoría, actividad (unión de las categorías de todos sus registros) e interés", async () => {
      await enTx(async (tx) => {
        await tx.insert(places).values([
          lugar("q1"), // café en Tampico
          lugar("q2", { category: "comida", subcategory: "restaurante", municipalityCode: "009" }), // restaurante fusionado con una cafetería
          lugar("q3", { status: "pendiente", statusReasons: ["sin_nombre"] }),
        ]);
        await tx.insert(placeSources).values([
          registro("denue:1", "q1", { isAnchor: true }),
          registro("denue:2", "q2", { isAnchor: true, category: "comida", subcategory: "restaurante" }),
          registro("overture:2", "q2", { category: "cafe_postres", subcategory: "cafeteria_neveria" }),
          registro("denue:3", "q3", { isAnchor: true }),
        ]);
        expect(await filas(tx, sql`select m.name, count(*)::int as n from places p join municipalities m on m.code = p.municipality_code where p.status = 'recomendable' group by 1 order by 1`)).toEqual([{ name: "Ciudad Madero", n: 1 }, { name: "Tampico", n: 1 }]);
        expect(await filas(tx, sql`select p.id from places p where p.category = 'comida' and p.subcategory = 'restaurante' and p.status = 'recomendable'`)).toEqual([{ id: "q2" }]);
        expect(await filas(tx, sql`select distinct p.id from places p join place_sources ps on ps.place_id = p.id join category_activities ca on (ca.category, ca.subcategory) = (ps.category, ps.subcategory)
          where ca.activity = 'tomar_cafe_o_postre' and p.status = 'recomendable' order by 1`)).toEqual([{ id: "q1" }, { id: "q2" }]);
        expect(await filas(tx, sql`select distinct ca.activity from place_sources ps join category_activities ca on (ca.category, ca.subcategory) = (ps.category, ps.subcategory) where ps.place_id = 'q2' order by 1`)).toEqual([{ activity: "comer" }, { activity: "tomar_cafe_o_postre" }]);
        expect(await filas(tx, sql`select p.id from places p join category_interests ci on (ci.category, ci.subcategory) = (p.category, p.subcategory) where ci.interest = 'relajarse' and p.status = 'recomendable' order by 1`)).toEqual([{ id: "q1" }]);
        expect(await filas(tx, sql`select source_id, record_id, is_anchor from place_sources where place_id = 'q2' order by record_id`)).toEqual([{ source_id: "denue", record_id: "denue:2", is_anchor: true }, { source_id: "overture", record_id: "overture:2", is_anchor: false }]);
      });
    });
  });

  describe("enriquecimiento: horarios", () => {
    const prov = { sourceId: "sic", sourceUrl: "https://ejemplo.test/ficha", checkedOn: "2026-12-05" };
    const horario = (o: Partial<typeof openingHours.$inferInsert> = {}): typeof openingHours.$inferInsert =>
      ({ placeRecordId: "sic:1", originalText: "texto", match: { metodo: "identificador" }, sourceRef: "h1", ...prov, ...o });
    const guardar = async (tx: Tx, semana: Semana, o: Partial<typeof openingHours.$inferInsert> = {}) => {
      const [{ id }] = await tx.insert(openingHours).values(horario(o)).returning({ id: openingHours.id });
      const { dias, franjas } = semanaAFilas(semana);
      await tx.insert(openingHourDays).values(dias.map((d) => ({ openingHourId: id!, weekday: d.weekday, isClosed: d.is_closed })));
      if (franjas.length) await tx.insert(openingHourSlots).values(franjas.map((f) => ({ openingHourId: id!, weekday: f.weekday, opensAt: f.opens_at, closesAt: f.closes_at, closesNextDay: f.closes_next_day })));
      return id!;
    };
    const leer = async (tx: Tx, id: number): Promise<Semana> => {
      const d = await tx.select().from(openingHourDays).where(sql`opening_hour_id = ${id}`);
      const f = await tx.select().from(openingHourSlots).where(sql`opening_hour_id = ${id}`);
      return filasASemana(d.map((x) => ({ weekday: x.weekday, is_closed: x.isClosed })), f.map((x) => ({ weekday: x.weekday, opens_at: x.opensAt, closes_at: x.closesAt, closes_next_day: x.closesNextDay })));
    };
    const slot = (id: number, o: Partial<typeof openingHourSlots.$inferInsert> = {}): typeof openingHourSlots.$inferInsert => ({ openingHourId: id, weekday: 1, opensAt: "09:00:00", closesAt: "18:00:00", ...o });

    test("la semana vuelve idéntica desde las filas: desconocido, cerrado, 24:00 y cruce de medianoche", async () => {
      await enTx(async (tx) => {
        await sembrar(tx, "lugar-a", "sic:1");
        const semana: Semana = [[[540, 1080]], [[0, 1440]], [[1320, 1560]], [[600, 840], [1080, 1440]], [], null, [[1380, 1560]]];
        const id = await guardar(tx, semana);
        expect(await leer(tx, id)).toEqual(semana);
        // «24:00» viaja como hora por PostgreSQL, Drizzle y el controlador de Bun.
        expect(await filas(tx, sql`select weekday, opens_at::text as a, closes_at::text as c, closes_next_day as n from opening_hour_slots where opening_hour_id = ${id} order by weekday, opens_at`)).toEqual([
          { weekday: 1, a: "09:00:00", c: "18:00:00", n: false }, { weekday: 2, a: "00:00:00", c: "24:00:00", n: false }, { weekday: 3, a: "22:00:00", c: "02:00:00", n: true },
          { weekday: 4, a: "10:00:00", c: "14:00:00", n: false }, { weekday: 4, a: "18:00:00", c: "24:00:00", n: false }, { weekday: 7, a: "23:00:00", c: "02:00:00", n: true },
        ]);
        // El sábado no tiene fila (desconocido) y el viernes sí, cerrado y sin franjas.
        expect(await filas(tx, sql`select weekday, is_closed from opening_hour_days where opening_hour_id = ${id} order by 1`)).toEqual([1, 2, 3, 4, 5, 7].map((w) => ({ weekday: w, is_closed: w === 5 })));
      });
    });

    test("franjas: formato de hora, orden y cruce de día", async () => {
      await enTx(async (tx) => {
        await sembrar(tx, "lugar-a", "sic:1");
        const id = await guardar(tx, [[[540, 1080]], null, null, null, null, null, null]);
        const invalida = (o: Partial<typeof openingHourSlots.$inferInsert>, restriccion: string, dia = 1) => rechaza(tx, (t) => t.insert(openingHourSlots).values(slot(id, { weekday: dia, ...o })), restriccion);
        await invalida({ opensAt: "24:00:00", closesAt: "24:00:00" }, "opening_hour_slots_opens_before_24");
        await invalida({ opensAt: "10:00:30", closesAt: "18:00:00" }, "opening_hour_slots_whole_minutes");
        await invalida({ opensAt: "10:00:00", closesAt: "18:00:45" }, "opening_hour_slots_whole_minutes");
        await invalida({ opensAt: "10:00:00", closesAt: "10:00:00" }, "opening_hour_slots_order"); // sin duración
        await invalida({ opensAt: "18:00:00", closesAt: "09:00:00" }, "opening_hour_slots_order"); // cruza sin declararlo
        await invalida({ opensAt: "10:00:00", closesAt: "18:00:00", closesNextDay: true }, "opening_hour_slots_order"); // declara cruce pero cierra después
        await invalida({ opensAt: "22:00:00", closesAt: "00:00:00", closesNextDay: true }, "opening_hour_slots_order"); // 00:00 del día siguiente es 24:00
        await invalida({ opensAt: "09:00:00", closesAt: "10:00:00" }, "opening_hour_slots_pkey"); // misma apertura: duplicada
        await tx.insert(openingHourSlots).values(slot(id, { opensAt: "19:00:00", closesAt: "19:00:00", closesNextDay: true })); // 24 h exactas: válido
      });
    });

    test("ninguna franja en un día cerrado ni en uno desconocido (clave compuesta)", async () => {
      await enTx(async (tx) => {
        await sembrar(tx, "lugar-a", "sic:1");
        const id = await guardar(tx, [[[540, 1080]], [], null, null, null, null, null]);
        await rechaza(tx, (t) => t.insert(openingHourSlots).values(slot(id, { weekday: 2 })), "opening_hour_slots_day_fk"); // martes: cerrado
        await rechaza(tx, (t) => t.insert(openingHourSlots).values(slot(id, { weekday: 3 })), "opening_hour_slots_day_fk"); // miércoles: desconocido (sin fila)
        await rechaza(tx, (t) => t.insert(openingHourSlots).values(slot(id, { weekday: 1, dayIsClosed: true })), "opening_hour_slots_day_open");
        await rechaza(tx, (t) => t.update(openingHourDays).set({ isClosed: true }).where(sql`opening_hour_id = ${id} and weekday = 1`), "opening_hour_slots_day_fk"); // cerrar un día con franjas
        await rechaza(tx, (t) => t.insert(openingHourDays).values({ openingHourId: id, weekday: 8, isClosed: false }), "opening_hour_days_weekday");
        await rechaza(tx, (t) => t.insert(openingHourDays).values({ openingHourId: id, weekday: 0, isClosed: true }), "opening_hour_days_weekday");
        await rechaza(tx, (t) => t.insert(openingHourDays).values({ openingHourId: id, weekday: 1, isClosed: false }), "opening_hour_days_pkey");
        await tx.execute(sql`delete from opening_hours where id = ${id}`); // borrar la observación se lleva días y franjas
        expect([(await filas(tx, sql`select * from opening_hour_days`)).length, (await filas(tx, sql`select * from opening_hour_slots`)).length]).toEqual([0, 0]);
      });
    });

    // Consulta 6, ampliada para separar tres respuestas: abierto, cerrado declarado y sin información. La noche anterior que
    // pasa de medianoche cuenta: el día anterior de :dia (ISO) es (:dia + 5) % 7 + 1.
    const estado = (id: number, dia: number, hora: string) => sql`
      select case
        when exists (select 1 from opening_hour_slots s where s.opening_hour_id = ${id} and (
            (s.weekday = ${dia}::int and s.opens_at <= ${hora}::time and (s.closes_next_day or s.closes_at > ${hora}::time))
         or (s.weekday = (${dia}::int + 5) % 7 + 1 and s.closes_next_day and s.closes_at > ${hora}::time))) then 'abierto'
        when exists (select 1 from opening_hour_days d where d.opening_hour_id = ${id} and d.weekday = ${dia}::int)
          then (case when (select is_closed from opening_hour_days d where d.opening_hour_id = ${id} and d.weekday = ${dia}::int) then 'cerrado_declarado' else 'fuera_de_franja' end)
        else 'sin_informacion' end as estado`;

    test("abierto en un día y hora: arrastra el cierre nocturno del día anterior y distingue cerrado de desconocido", async () => {
      await enTx(async (tx) => {
        await sembrar(tx, "lugar-a", "sic:1");
        // lun 09-18; mar 22-02 (cruza); mié cerrado; jue desconocido; vie 18-24; sáb 00-24; dom 23-02 (cruza hacia el lunes)
        const id = await guardar(tx, [[[540, 1080]], [[1320, 1560]], [], null, [[1080, 1440]], [[0, 1440]], [[1380, 1560]]]);
        const q = async (dia: number, hora: string) => (await filas<{ estado: string }>(tx, estado(id, dia, hora)))[0]!.estado;
        expect(await q(1, "12:00")).toBe("abierto");
        expect(await q(1, "18:00")).toBe("fuera_de_franja"); // cierra a las 18:00: ya no
        expect(await q(1, "01:30")).toBe("abierto"); // viene del domingo por la noche (la semana da la vuelta)
        expect(await q(1, "02:00")).toBe("fuera_de_franja");
        expect(await q(2, "23:30")).toBe("abierto");
        expect(await q(3, "01:30")).toBe("abierto"); // miércoles 01:30: viene del martes por la noche, aunque el miércoles esté declarado cerrado
        expect(await q(3, "02:00")).toBe("cerrado_declarado");
        expect(await q(3, "12:00")).toBe("cerrado_declarado");
        expect(await q(4, "12:00")).toBe("sin_informacion"); // desconocido ≠ cerrado
        expect(await q(5, "23:59")).toBe("abierto");
        expect(await q(6, "00:00")).toBe("abierto");
        expect(await q(6, "23:59")).toBe("abierto");
        expect(await q(7, "23:30")).toBe("abierto");
        expect(await q(7, "12:00")).toBe("fuera_de_franja");
        expect(await q(4, "00:30")).toBe("sin_informacion"); // el miércoles está cerrado: nada se arrastra al jueves
      });
    });

    test("consulta 7: horarios que atraviesan la medianoche", async () => {
      await enTx(async (tx) => {
        await sembrar(tx, "lugar-a", "sic:1");
        await guardar(tx, [[[540, 1080]], [[1320, 1560]], null, null, null, null, null]);
        expect(await filas(tx, sql`select oh.place_record_id, s.weekday, s.opens_at::text as a, s.closes_at::text as c from opening_hour_slots s join opening_hours oh on oh.id = s.opening_hour_id where s.closes_next_day`))
          .toEqual([{ place_record_id: "sic:1", weekday: 2, a: "22:00:00", c: "02:00:00" }]);
      });
    });

    test("forma de match y destino único; RESTRICT al borrar un registro con horario", async () => {
      await enTx(async (tx) => {
        await sembrar(tx, "lugar-a", "sic:1");
        await tx.insert(osmPlaces).values(osm("osm-a", "osm:node/1"));
        await tx.insert(openingHours).values([horario(), horario({ placeRecordId: null, osmRecordId: "osm:node/1", sourceRef: "h2", match: { metodo: "proximidad_nombre", distancia_m: 107, similitud: 0.75, regla: "direccion", telefono: "sin_dato", direccion: "coincide" } })]);
        await rechaza(tx, (t) => t.insert(openingHours).values(horario({ osmRecordId: "osm:node/1", sourceRef: "h3" })), "opening_hours_one_target");
        await rechaza(tx, (t) => t.insert(openingHours).values(horario({ placeRecordId: null, sourceRef: "h4" })), "opening_hours_one_target");
        await rechaza(tx, (t) => t.insert(openingHours).values(horario({ placeRecordId: "denue:inexistente", sourceRef: "h5" })), "opening_hours_place_record_id_place_sources_record_id_fkey");
        await rechaza(tx, (t) => t.insert(openingHours).values(horario({ sourceRef: "h6", match: { metodo: "magia" } as never })), "opening_hours_match_shape");
        await rechaza(tx, (t) => t.insert(openingHours).values(horario({ sourceRef: "h7", match: [] as never })), "opening_hours_match_shape");
        await rechaza(tx, (t) => t.insert(openingHours).values(horario()), "opening_hours_source_ref_uq");
        await rechaza(tx, (t) => t.delete(placeSources).where(sql`record_id = 'sic:1'`), "opening_hours_place_record_id_place_sources_record_id_fkey");
      });
    });
  });

  describe("enriquecimiento: precios y eventos", () => {
    const prov = { sourceId: "sic", sourceUrl: "https://ejemplo.test/ficha", checkedOn: "2026-12-05" };
    const precio = (o: Partial<typeof prices.$inferInsert> = {}): typeof prices.$inferInsert =>
      ({ placeRecordId: "sic:1", kind: "publicado", minCents: 8000, maxCents: 8000, unit: "persona", condition: "general", originalText: "Entrada general: $80", match: { metodo: "identificador" }, sourceRef: "p1", ...prov, ...o });
    const evento = (o: Partial<typeof events.$inferInsert> = {}): typeof events.$inferInsert =>
      ({ title: "Función sintética", startsOn: "2026-12-10", endsOn: "2026-12-10", placeRecordId: "sic:1", sourceRef: "e1", ...prov, ...o });

    test("RESTRICT: un registro con precio o evento asociado no puede borrarse del catálogo", async () => {
      await enTx(async (tx) => {
        await sembrar(tx, "lugar-a", "sic:1");
        await tx.insert(prices).values(precio());
        await rechaza(tx, (t) => t.delete(placeSources).where(sql`record_id = 'sic:1'`), "prices_place_record_id_place_sources_record_id_fkey");
        await tx.delete(prices);
        await tx.insert(events).values(evento());
        await rechaza(tx, (t) => t.delete(placeSources).where(sql`record_id = 'sic:1'`), "events_place_record_id_place_sources_record_id_fkey");
        await rechaza(tx, (t) => t.delete(places).where(sql`id = 'lugar-a'`), "events_place_record_id_place_sources_record_id_fkey"); // borrar el lugar arrastra sus registros: también se bloquea
      });
    });

    test("precios: gratuito publicado, estimación y rangos; desconocido es ausencia de fila, nunca 0", async () => {
      await enTx(async (tx) => {
        await sembrar(tx, "lugar-a", "sic:1");
        await tx.insert(prices).values([precio(), precio({ minCents: 0, maxCents: 0, condition: "menor de 3 años", sourceRef: "p2" }), precio({ kind: "estimado", minCents: 15000, maxCents: 25000, unit: "mesa", condition: null, sourceRef: "p3" })]);
        await rechaza(tx, (t) => t.insert(prices).values(precio({ kind: "estimado", minCents: 0, maxCents: 0, sourceRef: "p4" })), "prices_estimate_not_free");
        await rechaza(tx, (t) => t.insert(prices).values(precio({ minCents: 9000, maxCents: 8000, sourceRef: "p5" })), "prices_amounts");
        await rechaza(tx, (t) => t.insert(prices).values(precio({ minCents: -1, sourceRef: "p6" })), "prices_amounts");
        await rechaza(tx, (t) => t.insert(prices).values(precio({ currency: "pesos", sourceRef: "p7" })), "prices_currency_code");
        await rechaza(tx, (t) => t.insert(prices).values(precio({ sourceRef: "p8", match: { metodo: "x" } as never })), "prices_match_shape");
        await rechaza(tx, (t) => t.insert(prices).values(precio({ sourceRef: "p9", unit: "caja" as never })), "price_unit");
        // Consulta 8: precios publicados por persona de hasta $100.
        expect(await filas(tx, sql`select distinct ps.place_id, pr.min_cents, pr.condition from prices pr join place_sources ps on ps.record_id = pr.place_record_id where pr.kind = 'publicado' and pr.unit = 'persona' and pr.max_cents <= 10000 order by 2`))
          .toEqual([{ place_id: "lugar-a", min_cents: 0, condition: "menor de 3 años" }, { place_id: "lugar-a", min_cents: 8000, condition: "general" }]);
      });
    });

    test("precios: un solo destino y una observación no se repite, ni con condición nula", async () => {
      await enTx(async (tx) => {
        await sembrar(tx, "lugar-a", "sic:1");
        const [{ id }] = await tx.insert(events).values(evento()).returning({ id: events.id });
        await tx.insert(prices).values(precio({ placeRecordId: null, eventId: id, sourceRef: "p9" }));
        await rechaza(tx, (t) => t.insert(prices).values(precio({ eventId: id, sourceRef: "p10" })), "prices_one_target");
        await rechaza(tx, (t) => t.insert(prices).values(precio({ placeRecordId: null, sourceRef: "p11" })), "prices_one_target");
        await tx.insert(prices).values(precio({ condition: null, sourceRef: "p12" }));
        await rechaza(tx, (t) => t.insert(prices).values(precio({ condition: null, sourceRef: "p12" })), "prices_source_ref_uq");
        await rechaza(tx, (t) => t.delete(events).where(sql`id = ${id}`), "prices_event_id_events_id_fkey");
      });
    });

    test("eventos: ubicación identificable, fechas ordenadas, coordenadas completas e instantes coherentes con America/Monterrey", async () => {
      await enTx(async (tx) => {
        await sembrar(tx, "lugar-a", "sic:1");
        await tx.insert(osmPlaces).values(osm("osm-a", "osm:node/1"));
        const tarde = new Date("2026-12-11T01:30:00Z"), fin = new Date("2026-12-11T03:00:00Z"); // 10 de diciembre, 19:30 en Monterrey (UTC-6)
        await tx.insert(events).values([
          evento(), evento({ placeRecordId: null, venueName: "Plaza sintética", municipalityCode: "038", lat: 22.25, lon: -97.86, sourceRef: "e2" }),
          evento({ sourceRef: "e9", startsAt: tarde, endsAt: fin }), evento({ sourceRef: "e10", endsOn: "2027-01-31" }), evento({ sourceRef: "e11", startsAt: tarde, endsOn: "2027-01-31" }),
        ]);
        await rechaza(tx, (t) => t.insert(events).values(evento({ placeRecordId: null, sourceRef: "e3" })), "events_located");
        await rechaza(tx, (t) => t.insert(events).values(evento({ osmRecordId: "osm:node/1", venueName: "Recinto", municipalityCode: "038", sourceRef: "e5" })), "events_one_place_at_most");
        await rechaza(tx, (t) => t.insert(events).values(evento({ endsOn: "2026-12-09", sourceRef: "e6" })), "events_dates_ordered");
        await rechaza(tx, (t) => t.insert(events).values(evento({ lat: 22.25, sourceRef: "e7" })), "events_coords_pair");
        // Rango: sin coordenadas (NULL) y en los extremos es válido; fuera de rango, no. Las dos columnas siempre vienen juntas.
        await tx.insert(events).values([evento({ sourceRef: "c1", lat: 90, lon: -180 }), evento({ sourceRef: "c2", lat: -90, lon: 180 })]);
        await rechaza(tx, (t) => t.insert(events).values(evento({ sourceRef: "c3", lat: 90.5, lon: -97.8 })), "events_coords_range");
        await rechaza(tx, (t) => t.insert(events).values(evento({ sourceRef: "c4", lat: 22.2, lon: -180.1 })), "events_coords_range");
        await rechaza(tx, (t) => t.insert(events).values(evento({ title: "  ", sourceRef: "e8" })), "events_title_present");
        await rechaza(tx, (t) => t.insert(events).values(evento({ sourceRef: "e12", startsOn: "2026-12-11", endsOn: "2026-12-11", startsAt: tarde })), "events_starts_at_local_date");
        await rechaza(tx, (t) => t.insert(events).values(evento({ sourceRef: "e13", endsAt: fin })), "events_ends_at_consistent");
        await rechaza(tx, (t) => t.insert(events).values(evento({ sourceRef: "e14", startsAt: tarde, endsAt: new Date("2026-12-11T01:00:00Z") })), "events_ends_at_consistent");
        const [e9] = await tx.select().from(events).where(sql`source_ref = 'e9'`);
        expect(e9!.startsAt).toEqual(tarde); // timestamptz: el instante vuelve exacto
      });
    });
  });

  test("índices y claves: lo declarado existe en la base", async () => {
    const f = async (q: ReturnType<typeof sql>) => (await filas(db as unknown as Tx, q)).map((x) => Object.values(x)[0] as string);
    expect(await f(sql`select indexname from pg_indexes where schemaname = 'public' and indexname in ('place_sources_one_anchor_uq','events_place_record_idx','events_osm_record_idx','place_sources_category_idx') order by 1`))
      .toEqual(["events_osm_record_idx", "events_place_record_idx", "place_sources_category_idx", "place_sources_one_anchor_uq"]);
    expect((await f(sql`select indexdef from pg_indexes where indexname = 'place_sources_one_anchor_uq'`))[0]).toContain("WHERE is_anchor");
    expect(await f(sql`select tablename from pg_tables where schemaname = 'public' and tablename not in ('__drizzle_migrations') order by 1`)).not.toContain("place_activities");
  });
});
