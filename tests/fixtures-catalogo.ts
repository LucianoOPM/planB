// Fixtures sintéticos del catálogo consolidado (contrato de data/consolidated/) y utilidades de limpieza para las pruebas de
// PostgreSQL de los importadores. Nunca se mezclan con el catálogo real. Categoría por defecto: cafe_postres/cafeteria_neveria,
// cuyos intereses son comer y relajarse y cuya actividad es tomar_cafe_o_postre (así la derivación del importador las reproduce).
import { SQL } from "bun";
import { sql } from "drizzle-orm";

export type Db = { execute: (q: ReturnType<typeof sql>) => PromiseLike<unknown> };

export const origen = (id: string, o: Record<string, unknown> = {}) => ({
  id, fuente: id.split(":")[0]!, nombre: "Café Sintético", categoria: "cafe_postres", subcategoria: "cafeteria_neveria",
  estado_uso: "recomendable", motivos_estado: ["subcategoria"], licencias: ["CDLA-Permissive-2.0"], atribucion: "Fuente sintética", ...o,
});

export const lugar = (id: string, registros: ReturnType<typeof origen>[], o: Record<string, unknown> = {}) => ({
  id, ancla: registros[0]!.id, fuentes: [...new Set(registros.map((r) => r.fuente))], registros_origen: registros,
  nombre: "Café Sintético", nombre_generico: false, categoria: "cafe_postres", subcategoria: "cafeteria_neveria",
  intereses: ["comer", "relajarse"],
  actividades: registros.filter((r) => r.categoria).map((r) => ({ clave: "tomar_cafe_o_postre", tipo: "inferida", evidencia: `evidencia ${r.id}`, registro: r.id })),
  lat: 22.25, lon: -97.86, municipio_cve: "038", municipio_metodo: "poligono",
  direccion: null, telefonos: [], sitio_web: null, redes: [], estado_uso: "recomendable", motivos_estado: ["subcategoria"],
  motivos_resueltos_por_fusion: [], licencias: ["CDLA-Permissive-2.0"], atribuciones: ["Fuente sintética"],
  procedencia: { nombre: { registro: registros[0]!.id, fuente: registros[0]!.fuente } }, conflictos: [], ...o,
});

/** Deja la base de pruebas sin catálogo ni enriquecimiento (y sin ediciones de fuentes): solo los datos de referencia. */
export async function vaciar(db: Db) {
  for (const t of ["prices", "events", "opening_hours", "places", "osm_places"]) await db.execute(sql.raw(`delete from ${t}`));
  await db.execute(sql`update data_sources set edition = null, retrieved_on = null`);
}

/** Guarda de las pruebas de integración: una base aislada cuyo nombre termina en _test y distinta de la de desarrollo. */
export function guardaBasePruebas(url: string, desarrollo: string | undefined) {
  let nombre: string;
  try { nombre = new URL(url).pathname; } catch { throw new Error("TEST_DATABASE_URL no es una URL válida"); }
  if (url === desarrollo || !/^\/[^/]+_test$/.test(nombre)) throw new Error("TEST_DATABASE_URL debe apuntar a una base aislada cuyo nombre termine en _test, nunca a la de desarrollo");
  // La URL no basta: PGDATABASE o ?dbname= la sustituyen. options.database es la base que Bun SQL usará (no conecta).
  const efectiva = new SQL({ url }).options.database;
  if (efectiva !== nombre.slice(1)) throw new Error(`Bun SQL usaría la base «${efectiva}» y no la de TEST_DATABASE_URL: quita PGDATABASE o ?dbname=`);
}
