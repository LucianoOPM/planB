// Esquema del catálogo (Drizzle 1.0 RC, PostgreSQL). Contratos de origen: data/consolidated/ (scripts/consolidar).
// Los valores de dominio (estados, categorías, motivos) conservan el vocabulario de docs/ARQUITECTURA.md §3.1.
import { sql } from "drizzle-orm";
import { boolean, check, date, doublePrecision, foreignKey, index, jsonb, pgEnum, pgTable, primaryKey, text, unique } from "drizzle-orm/pg-core";

// Los excluidos no se importan: quedan en data/consolidated/excluidos.ndjson.
export const usageStatus = pgEnum("usage_status", ["recomendable", "contextual", "pendiente"]);

type Address = { texto: string | null; calle: string | null; numero: string | null; colonia: string | null; cp: string | null };
type Activity = { clave: string; tipo: "inferida" | "explicita"; evidencia: string; registro: string };
type ValueWithSources = { valor: string; registros: string[] };
type Provenance = Record<string, { registro: string; fuente: string } | null>;
type Conflict = { campo: string; detalle: string; valores: { registro: string; valor: unknown }[] };

/** Proveedores: licencia y atribución que deben acompañar a sus datos. */
export const dataSources = pgTable("data_sources", {
  id: text().primaryKey(), // denue, overture, sic, osm
  name: text().notNull(),
  edition: text().notNull(),
  retrievedOn: date("retrieved_on").notNull(),
  license: text().notNull(),
  licenseUrl: text("license_url").notNull(),
  attribution: text().notNull(),
  notes: text().notNull(),
});

/** Municipios de la zona (Marco Geoestadístico INEGI, estado 28 Tamaulipas). */
export const municipalities = pgTable("municipalities", {
  code: text().primaryKey(), // cve_mun: 003, 009, 038
  name: text().notNull(),
});

/** Vocabulario de categorías: intereses, actividad inferida y estado por defecto. */
export const categories = pgTable("categories", {
  category: text().notNull(),
  subcategory: text().notNull(),
  interests: text().array().notNull(),
  activity: text(),
  defaultStatus: usageStatus("default_status").notNull(),
}, (t) => [primaryKey({ columns: [t.category, t.subcategory] })]);

// Columnas comunes de un lugar (catálogo principal y OSM), con las mismas restricciones.
const placeColumns = () => ({
  id: text().primaryKey(),
  name: text(),
  genericName: boolean("generic_name").notNull(),
  category: text(),
  subcategory: text(),
  interests: text().array().notNull(),
  activities: jsonb().$type<Activity[]>().notNull(),
  status: usageStatus().notNull(),
  statusReasons: text("status_reasons").array().notNull(),
  lat: doublePrecision(),
  lon: doublePrecision(),
  municipalityCode: text("municipality_code").references(() => municipalities.code),
  municipalityMethod: text("municipality_method"),
  address: jsonb().$type<Address>(),
  phones: jsonb().$type<ValueWithSources[]>().notNull(),
  website: text(),
  socialLinks: jsonb("social_links").$type<ValueWithSources[]>().notNull(),
});

/** Catálogo principal: DENUE, Overture y SIC consolidados. */
export const places = pgTable("places", {
  ...placeColumns(),
  anchorRecordId: text("anchor_record_id").notNull(),
  sources: text().array().notNull(),
  statusReasonsResolved: text("status_reasons_resolved").array().notNull(),
  licenses: text().array().notNull(),
  attributions: text().array().notNull(),
  provenance: jsonb().$type<Provenance>().notNull(),
  conflicts: jsonb().$type<Conflict[]>().notNull(),
}, (t) => [
  foreignKey({ name: "places_category_fk", columns: [t.category, t.subcategory], foreignColumns: [categories.category, categories.subcategory] }),
  check("places_coords_pair", sql`(${t.lat} is null) = (${t.lon} is null)`),
  check("places_category_pair", sql`(${t.category} is null) = (${t.subcategory} is null)`),
  check("places_reasons_present", sql`cardinality(${t.statusReasons}) > 0`),
  // Sin categoría fiable o sin municipio, el lugar no puede estar habilitado.
  check("places_enabled_complete", sql`${t.status} = 'pendiente' or (${t.category} is not null and ${t.municipalityCode} is not null)`),
  index("places_municipality_idx").on(t.municipalityCode),
  index("places_category_idx").on(t.category, t.subcategory),
  index("places_status_idx").on(t.status),
]);

/** Registros de proveedor que forman cada lugar del catálogo principal. */
export const placeSources = pgTable("place_sources", {
  recordId: text("record_id").primaryKey(), // fuente:id_externo, como en data/normalized/
  placeId: text("place_id").notNull().references(() => places.id, { onDelete: "cascade" }),
  sourceId: text("source_id").notNull().references(() => dataSources.id),
  externalId: text("external_id").notNull(),
  isAnchor: boolean("is_anchor").notNull(),
  name: text(),
  category: text(),
  subcategory: text(),
  recordStatus: usageStatus("record_status").notNull(),
  recordStatusReasons: text("record_status_reasons").array().notNull(),
  licenses: text().array().notNull(),
  attribution: text().notNull(),
  overtureDatasets: jsonb("overture_datasets").$type<{ dataset: string; record_id: string | null; license: string; update_time: string }[]>(),
}, (t) => [
  unique("place_sources_source_external_uq").on(t.sourceId, t.externalId),
  check("place_sources_main_catalog", sql`${t.sourceId} in ('denue', 'overture', 'sic')`),
  index("place_sources_place_idx").on(t.placeId),
]);

/** Catálogo OSM independiente (ODbL): sin claves hacia el catálogo principal ni fusión con otras fuentes. */
export const osmPlaces = pgTable("osm_places", {
  ...placeColumns(),
  recordId: text("record_id").notNull().unique(), // osm:<tipo>/<id>
  license: text().notNull(),
  attribution: text().notNull(),
}, (t) => [
  foreignKey({ name: "osm_places_category_fk", columns: [t.category, t.subcategory], foreignColumns: [categories.category, categories.subcategory] }),
  check("osm_places_coords_pair", sql`(${t.lat} is null) = (${t.lon} is null)`),
  check("osm_places_reasons_present", sql`cardinality(${t.statusReasons}) > 0`),
  index("osm_places_municipality_idx").on(t.municipalityCode),
  index("osm_places_status_idx").on(t.status),
]);
