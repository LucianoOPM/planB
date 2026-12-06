// Esquema del catálogo (Drizzle 1.0 RC, PostgreSQL). Contratos de origen: data/consolidated/ (scripts/consolidar).
// Los valores de dominio (estados, categorías, motivos) conservan el vocabulario de docs/ARQUITECTURA.md §3.1.
import { sql } from "drizzle-orm";
import { boolean, check, date, doublePrecision, foreignKey, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, unique } from "drizzle-orm/pg-core";
import type { Semana } from "./semana";

// Los excluidos no se importan: quedan en data/consolidated/excluidos.ndjson.
export const usageStatus = pgEnum("usage_status", ["recomendable", "contextual", "pendiente"]);

type Address = { texto: string | null; calle: string | null; numero: string | null; colonia: string | null; cp: string | null };
type Activity = { clave: string; tipo: "inferida" | "explicita"; evidencia: string; registro: string };
type ValueWithSources = { valor: string; registros: string[] };
type Provenance = Record<string, { registro: string; fuente: string } | null>;
type Conflict = { campo: string; detalle: string; valores: { registro: string; valor: unknown }[] };

/** Proveedores: licencia y atribución (migración de datos de referencia); edición y fecha las escribe el importador. */
export const dataSources = pgTable("data_sources", {
  id: text().primaryKey(), // denue, overture, sic, osm
  name: text().notNull(),
  edition: text(),
  retrievedOn: date("retrieved_on"),
  license: text().notNull(),
  licenseUrl: text("license_url").notNull(),
  attribution: text().notNull(),
  notes: text().notNull(),
  // Cada cuántos días debe volver a comprobarse el enriquecimiento (horarios, precios, eventos) de la fuente; nulo si no aplica.
  // Con opening_hours/prices/events.checked_on determina si un dato está vigente o desactualizado (se calcula, no se guarda).
  enrichmentRefreshDays: integer("enrichment_refresh_days"),
}, (t) => [check("data_sources_refresh_days_positive", sql`${t.enrichmentRefreshDays} is null or ${t.enrichmentRefreshDays} > 0`)]);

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
  check("osm_places_category_pair", sql`(${t.category} is null) = (${t.subcategory} is null)`),
  check("osm_places_reasons_present", sql`cardinality(${t.statusReasons}) > 0`),
]);

// ---------- Enriquecimiento: horarios, precios y eventos (fase 3 del enriquecimiento) ----------
// Separado del catálogo: se asocia a un lugar por registro de origen (place_sources.record_id u osm_places.record_id) con
// ON DELETE RESTRICT, nunca por id de lugar (ARQUITECTURA §3). Sin información no hay fila: desconocido nunca es gratuito
// ni cerrado. Un dato nunca se borra solo; envejece según checked_on y enrichment_refresh_days de su fuente.

/**
 * Cómo se asoció el dato al registro: por identificador de la fuente, o por nombre, cercanía y la regla de evidencia que
 * lo respaldó (teléfono y dirección frente a los del catálogo), con lo medido, para poder revisarlo después.
 */
export type Match = { metodo: "identificador" } | { metodo: "proximidad_nombre"; distancia_m: number; similitud: number; regla: string; telefono: string; direccion: string };

export const priceKind = pgEnum("price_kind", ["publicado", "estimado"]);
export const priceUnit = pgEnum("price_unit", ["persona", "entrada", "partida", "mesa", "hora", "grupo", "otra"]);

// Procedencia de cada dato. source_ref identifica la observación dentro de la fuente (hace idempotente la importación);
// checked_on es la fecha real en que se comprobó contra la fuente: reprocesar una caché no la renueva.
// original_text es el texto observado en esa comprobación; como el importador no pisa lo conocido con lo desconocido, algunos días
// de `week` pueden venir de observaciones anteriores de la misma fuente, y checked_on es la de la observación, no la de cada día.
const provenanceColumns = () => ({
  sourceId: text("source_id").notNull().references(() => dataSources.id),
  sourceRef: text("source_ref").notNull(),
  sourceUrl: text("source_url").notNull(),
  sourceDate: date("source_date"), // fecha que declara la fuente (modificación de la ficha, corrida, publicación)
  checkedOn: date("checked_on").notNull(),
});

/** Horario semanal recurrente publicado por una fuente (contrato en ./semana.ts). */
export const openingHours = pgTable("opening_hours", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  placeRecordId: text("place_record_id").references(() => placeSources.recordId, { onDelete: "restrict" }),
  osmRecordId: text("osm_record_id").references(() => osmPlaces.recordId, { onDelete: "restrict" }),
  week: jsonb().$type<Semana>().notNull(),
  originalText: text("original_text").notNull(),
  match: jsonb().$type<Match>().notNull(),
  ...provenanceColumns(),
}, (t) => [
  unique("opening_hours_source_ref_uq").on(t.sourceId, t.sourceRef),
  check("opening_hours_one_target", sql`num_nonnulls(${t.placeRecordId}, ${t.osmRecordId}) = 1`),
  check("opening_hours_week_shape", sql`jsonb_typeof(${t.week}) = 'array' and jsonb_array_length(${t.week}) = 7 and ${t.week} <> '[null,null,null,null,null,null,null]'::jsonb`),
  index("opening_hours_place_record_idx").on(t.placeRecordId),
  index("opening_hours_osm_record_idx").on(t.osmRecordId),
]);

/** Evento con fecha conocida; la hora (starts_at/ends_at) solo existe si la fuente la publica. */
export const events = pgTable("events", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  title: text().notNull(),
  // Fechas locales (America/Monterrey): siempre presentes, también con horario desconocido o de día completo.
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
  // Instantes: solo con hora publicada; su fecha local debe coincidir con starts_on/ends_on.
  startsAt: timestamp("starts_at", { withTimezone: true, mode: "date" }),
  endsAt: timestamp("ends_at", { withTimezone: true, mode: "date" }),
  cancelled: boolean().notNull().default(false), // cancelación publicada por la fuente; «finalizado» se deduce de ends_on
  officialUrl: text("official_url"),
  // Ubicación: registro del catálogo o ubicación propia (nombre del recinto y municipio, coordenadas opcionales).
  placeRecordId: text("place_record_id").references(() => placeSources.recordId, { onDelete: "restrict" }),
  osmRecordId: text("osm_record_id").references(() => osmPlaces.recordId, { onDelete: "restrict" }),
  venueName: text("venue_name"),
  municipalityCode: text("municipality_code").references(() => municipalities.code),
  lat: doublePrecision(),
  lon: doublePrecision(),
  ...provenanceColumns(),
}, (t) => [
  unique("events_source_ref_uq").on(t.sourceId, t.sourceRef),
  check("events_title_present", sql`length(trim(${t.title})) > 0`),
  check("events_dates_ordered", sql`${t.endsOn} >= ${t.startsOn}`),
  // La zona horaria del proyecto es una constante (PROYECTO §6.1, AGENTS): los instantes deben caer en la fecha local declarada.
  check("events_starts_at_local_date", sql`${t.startsAt} is null or (${t.startsAt} at time zone 'America/Monterrey')::date = ${t.startsOn}`),
  check("events_ends_at_consistent", sql`${t.endsAt} is null or (${t.startsAt} is not null and ${t.endsAt} >= ${t.startsAt} and (${t.endsAt} at time zone 'America/Monterrey')::date = ${t.endsOn})`),
  check("events_one_place_at_most", sql`num_nonnulls(${t.placeRecordId}, ${t.osmRecordId}) <= 1`),
  check("events_located", sql`num_nonnulls(${t.placeRecordId}, ${t.osmRecordId}) = 1 or (${t.venueName} is not null and ${t.municipalityCode} is not null)`),
  check("events_coords_pair", sql`(${t.lat} is null) = (${t.lon} is null)`),
  index("events_dates_idx").on(t.startsOn, t.endsOn),
]);

/** Precio publicado o estimado de un lugar (registro de origen) o de un evento. Sin fila = precio desconocido. */
export const prices = pgTable("prices", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  placeRecordId: text("place_record_id").references(() => placeSources.recordId, { onDelete: "restrict" }),
  osmRecordId: text("osm_record_id").references(() => osmPlaces.recordId, { onDelete: "restrict" }),
  eventId: integer("event_id").references(() => events.id, { onDelete: "restrict" }),
  kind: priceKind().notNull(),
  // Centavos enteros. Gratuito = publicado con máximo 0; una estimación nunca es 0.
  minCents: integer("min_cents").notNull(),
  maxCents: integer("max_cents").notNull(),
  currency: text().notNull().default("MXN"),
  unit: priceUnit().notNull(),
  condition: text(), // «niño de 3 a 12 años», «adulto residente»…
  originalText: text("original_text").notNull(),
  match: jsonb().$type<Match>().notNull(),
  ...provenanceColumns(),
}, (t) => [
  unique("prices_source_ref_uq").on(t.sourceId, t.sourceRef, t.unit, t.condition).nullsNotDistinct(),
  check("prices_one_target", sql`num_nonnulls(${t.placeRecordId}, ${t.osmRecordId}, ${t.eventId}) = 1`),
  check("prices_amounts", sql`${t.minCents} >= 0 and ${t.minCents} <= ${t.maxCents}`),
  check("prices_estimate_not_free", sql`${t.kind} = 'publicado' or ${t.minCents} > 0`),
  check("prices_currency_code", sql`${t.currency} ~ '^[A-Z]{3}$'`),
  index("prices_place_record_idx").on(t.placeRecordId),
  index("prices_osm_record_idx").on(t.osmRecordId),
  index("prices_event_idx").on(t.eventId),
]);
