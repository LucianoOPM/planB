// Importación del catálogo: mapeo de los archivos consolidados y atomicidad de la carga.
// Las pruebas de base de datos usan filas sintéticas y requieren PostgreSQL (bun run db:up); se omiten sin DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { count } from "drizzle-orm";
import { importar, mapear } from "../scripts/db/importar";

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
});

describe.skipIf(!process.env.DATABASE_URL)("Carga atómica en PostgreSQL", () => {
  test("un error de integridad revierte toda la importación", async () => {
    const { db } = await import("../src/db/client");
    const { places, placeSources } = await import("../src/db/schema");
    const n = async () => [(await db.select({ n: count() }).from(places))[0]!.n, (await db.select({ n: count() }).from(placeSources))[0]!.n];
    const antes = await n();
    // El segundo lugar apunta a un municipio inexistente: la inserción falla después de vaciar las tablas en la transacción.
    const filas = mapear([lugar("lugar-sint-ok", [origen("denue:900001")]), lugar("lugar-sint-mal", [origen("denue:900002")], { municipio_cve: "999" })], []);
    await expect(importar(db, filas)).rejects.toThrow();
    expect(await n()).toEqual(antes);
  });
});
