// Datos de referencia: fuentes (licencia y atribución), municipios y vocabulario de categorías.
// Idempotente: inserta o actualiza por clave primaria. Uso: bun run db:seed
import { getTableColumns, sql, type Table } from "drizzle-orm";
import { db } from "../../src/db/client";
import { categories, dataSources, municipalities } from "../../src/db/schema";
import { SUBCATEGORIAS } from "../normalizar/catalogo";

// Licencias verificadas el 2026-12-05 en las páginas oficiales (ver docs/LICENCIAS.md).
export const FUENTES: (typeof dataSources.$inferInsert)[] = [
  {
    id: "denue", name: "INEGI · Directorio Estadístico Nacional de Unidades Económicas (DENUE)", edition: "2026-11", retrievedOn: "2026-12-05",
    license: "Términos de Libre Uso de la Información del INEGI", licenseUrl: "https://www.inegi.org.mx/inegi/terminos.html",
    attribution: "Fuente: INEGI, Directorio Estadístico Nacional de Unidades Económicas (DENUE) 11/2026. Datos transformados; sin respaldo del INEGI.",
    notes: "Uso libre, incluso comercial. Citar a INEGI con producto y fecha, conservar metadatos e informar que los datos fueron transformados sin respaldo del INEGI.",
  },
  {
    id: "overture", name: "Overture Maps Foundation · Places", edition: "2026-11-18.0", retrievedOn: "2026-12-05",
    license: "Por registro: CDLA-Permissive-2.0; Apache-2.0 (Foursquare); CC0-1.0 (AllThePlaces)", licenseUrl: "https://docs.overturemaps.org/attribution/",
    attribution: "© Overture Maps Foundation; datos de los proveedores de cada registro (place_sources.overture_datasets).",
    notes: "Sin datos de OpenStreetMap en Places. Al compartir datos: texto de CDLA-Permissive-2.0 (https://cdla.dev/permissive-2-0/); para Foursquare, copia de Apache-2.0, aviso de cambios y NOTICE (https://opensource.foursquare.com/places-notice-txt/). CC0 no exige atribución.",
  },
  {
    id: "sic", name: "Secretaría de Cultura · Sistema de Información Cultural (SIC)", edition: "2026-12-05", retrievedOn: "2026-12-05",
    license: "Uso de los datos del SIC: uso libre, incluso comercial, citando la fuente", licenseUrl: "https://sic.cultura.gob.mx/datos.php",
    attribution: "Fuente: Sistema de Información Cultural, Secretaría de Cultura",
    notes: "Citar el conjunto de datos, «Sistema de Información Cultural/Secretaría de Cultura» y la fecha de consulta.",
  },
  {
    id: "osm", name: "OpenStreetMap", edition: "2026-12-05", retrievedOn: "2026-12-05",
    license: "ODbL 1.0", licenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
    attribution: "© OpenStreetMap contributors (ODbL) · https://www.openstreetmap.org/copyright",
    notes: "Catálogo aparte (osm_places), sin fusión con otras fuentes. El uso público de una base derivada exige ODbL y ofrecer la base o sus cambios; la separación en tablas no garantiza por sí sola el cumplimiento.",
  },
];

// Marco Geoestadístico INEGI, Tamaulipas (28).
export const MUNICIPIOS = [
  { code: "003", name: "Altamira" },
  { code: "009", name: "Ciudad Madero" },
  { code: "038", name: "Tampico" },
];

export const CATEGORIAS = Object.entries(SUBCATEGORIAS).map(([clave, s]) => {
  const [category, subcategory] = clave.split("/") as [string, string];
  return { category, subcategory, interests: s.intereses, activity: s.actividad, defaultStatus: s.estado as "recomendable" | "contextual" | "pendiente" };
});

/** `set` para ON CONFLICT DO UPDATE con todas las columnas propuestas (excluded.*). */
const excluded = (t: Table) =>
  Object.fromEntries(Object.entries(getTableColumns(t)).map(([k, c]) => [k, sql.raw(`excluded."${c.name}"`)]));

if (import.meta.main) {
  await db.transaction(async (tx) => {
    await tx.insert(dataSources).values(FUENTES).onConflictDoUpdate({ target: dataSources.id, set: excluded(dataSources) });
    await tx.insert(municipalities).values(MUNICIPIOS).onConflictDoUpdate({ target: municipalities.code, set: excluded(municipalities) });
    await tx.insert(categories).values(CATEGORIAS)
      .onConflictDoUpdate({ target: [categories.category, categories.subcategory], set: excluded(categories) });
  });
  console.log(`Referencia: ${FUENTES.length} fuentes, ${MUNICIPIOS.length} municipios, ${CATEGORIAS.length} categorías`);
  await db.$client.close();
}
