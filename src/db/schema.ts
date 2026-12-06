// Esquema relacional de Plan B (Drizzle 1.0 RC, PostgreSQL). Contratos de origen: data/consolidated/ y data/enrichment/.
// Principio: columnas y tablas para todo lo que se filtra, une o valida; JSONB solo para cinco estructuras de forma variable
// que nunca se consultan por dentro (contacts ×2, conflicts, match ×2), cuyo contrato valida TypeScript (contactos.ts,
// conflictos.ts, match.ts) y cuya forma externa comprueba PostgreSQL. Los vocabularios cerrados son enums (vocabularios.ts);
// los abiertos (intereses, actividades, categorías), tablas.
//
// Reglas de integridad que NO se pueden expresar sin disparadores, extensiones ni claves diferibles, y que valida el importador:
//   - todo lugar del catálogo principal tiene exactamente un registro ancla (la base garantiza «a lo sumo uno»);
//   - los motivos de estado no repiten valores (la base garantiza que no haya nulos);
//   - las franjas de un mismo día no se traslapan, y un día abierto tiene al menos una franja (validarSemana).
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn, boolean, check, date, doublePrecision, foreignKey, index, integer, jsonb, pgEnum, pgTable, pgView, primaryKey, smallint, text, time,
  timestamp, unique, uniqueIndex,
} from "drizzle-orm/pg-core";
import type { Conflicto } from "./conflictos";
import type { Contactos } from "./contactos";
import type { Match } from "./match";
import {
  CAMPOS_PROCEDENCIA, ESTADOS_USO, METODOS_MUNICIPIO, MOTIVOS_ESTADO, PRECIO_TIPOS, PRECIO_UNIDADES,
} from "./vocabularios";

export type { Match } from "./match";

// ---------- Vocabularios (enums) ----------

// Los excluidos no se importan: quedan en data/consolidated/excluidos.ndjson.
export const usageStatus = pgEnum("usage_status", [...ESTADOS_USO]);
export const statusReason = pgEnum("status_reason", [...MOTIVOS_ESTADO]);
export const municipalityMethod = pgEnum("municipality_method", [...METODOS_MUNICIPIO]);
export const placeField = pgEnum("place_field", [...CAMPOS_PROCEDENCIA]);
export const priceKind = pgEnum("price_kind", [...PRECIO_TIPOS]);
export const priceUnit = pgEnum("price_unit", [...PRECIO_UNIDADES]);

// ---------- Datos de referencia (los siembra una migración) ----------

/** Proveedores: licencia y atribución (migración de datos de referencia); edición y fecha las escribe el importador. */
export const dataSources = pgTable("data_sources", {
  id: text().primaryKey(), // denue, overture, sic, osm, alltheplaces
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

/** Vocabulario de categorías. Intereses y actividades de cada una, en category_interests y category_activities. */
export const categories = pgTable("categories", {
  category: text().notNull(),
  subcategory: text().notNull(),
  defaultStatus: usageStatus("default_status").notNull(),
}, (t) => [primaryKey({ columns: [t.category, t.subcategory] })]);

export const interests = pgTable("interests", { key: text().primaryKey() });
/** Actividades: las que infiere una categoría y las que OSM declara explícitamente (osm_place_activities). */
export const activities = pgTable("activities", { key: text().primaryKey() });

export const categoryInterests = pgTable("category_interests", {
  category: text().notNull(),
  subcategory: text().notNull(),
  interest: text().notNull().references(() => interests.key),
}, (t) => [
  primaryKey({ columns: [t.category, t.subcategory, t.interest] }),
  foreignKey({ name: "category_interests_category_fk", columns: [t.category, t.subcategory], foreignColumns: [categories.category, categories.subcategory] }),
]);

export const categoryActivities = pgTable("category_activities", {
  category: text().notNull(),
  subcategory: text().notNull(),
  activity: text().notNull().references(() => activities.key),
}, (t) => [
  primaryKey({ columns: [t.category, t.subcategory, t.activity] }),
  foreignKey({ name: "category_activities_category_fk", columns: [t.category, t.subcategory], foreignColumns: [categories.category, categories.subcategory] }),
]);

// ---------- Catálogo ----------

// Columnas comunes de un lugar (catálogo principal y OSM), con las mismas restricciones. Los intereses y las actividades
// no se guardan: se derivan de la categoría (category_interests/category_activities) y, en OSM, de osm_place_activities.
const placeColumns = () => ({
  id: text().primaryKey(),
  name: text(),
  genericName: boolean("generic_name").notNull(),
  category: text(),
  subcategory: text(),
  status: usageStatus().notNull(),
  statusReasons: statusReason("status_reasons").array().notNull(),
  lat: doublePrecision(),
  lon: doublePrecision(),
  municipalityCode: text("municipality_code").references(() => municipalities.code),
  municipalityMethod: municipalityMethod("municipality_method"),
  // Dirección: el texto original completo y, cuando la fuente los separa, sus componentes. postal_code solo guarda 5 dígitos.
  addressText: text("address_text"),
  street: text(),
  streetNumber: text("street_number"), // texto: «SN» (sin número) se conserva como lo declara la fuente
  neighborhood: text(),
  postalCode: text("postal_code"),
  // Contactos por tipo, con procedencia (contactos.ts). {} si no hay.
  contacts: jsonb().$type<Contactos>().notNull().default(sql`'{}'::jsonb`),
});

type ColumnasLugar = { [K in keyof ReturnType<typeof placeColumns>]: AnyPgColumn };

// Restricciones comunes de places y osm_places. `p` es el prefijo del nombre.
const restriccionesLugar = (p: string, t: ColumnasLugar) => [
  foreignKey({ name: `${p}_category_fk`, columns: [t.category, t.subcategory], foreignColumns: [categories.category, categories.subcategory] }),
  check(`${p}_category_pair`, sql`(${t.category} is null) = (${t.subcategory} is null)`),
  check(`${p}_coords_pair`, sql`(${t.lat} is null) = (${t.lon} is null)`),
  check(`${p}_coords_range`, sql`${t.lat} between -90 and 90 and ${t.lon} between -180 and 180`),
  check(`${p}_reasons_present`, sql`cardinality(${t.statusReasons}) > 0 and array_position(${t.statusReasons}, null) is null`),
  // Sin categoría fiable o sin municipio, el lugar no puede estar habilitado.
  check(`${p}_enabled_complete`, sql`${t.status} = 'pendiente' or (${t.category} is not null and ${t.municipalityCode} is not null)`),
  check(`${p}_municipality_pair`, sql`(${t.municipalityCode} is null) = (${t.municipalityMethod} is null)`),
  // Sin nombre, el lugar no puede estar habilitado (no se exige el nombre: «sin_nombre» es un motivo válido de un lugar pendiente).
  check(`${p}_named_or_pending`, sql`${t.name} is not null or ${t.status} = 'pendiente'`),
  // Un nombre genérico o ausente siempre lleva un motivo de nombre. La equivalencia inversa no es una regla (docs/AUDITORIA-BD.md §2).
  check(`${p}_generic_name_reason`, sql`not ${t.genericName} or ${t.statusReasons} && array['nombre_generico', 'sin_nombre']::status_reason[]`),
  check(`${p}_address_coherent`, sql`${t.addressText} is not null or num_nonnulls(${t.street}, ${t.streetNumber}, ${t.neighborhood}, ${t.postalCode}) = 0`),
  check(`${p}_postal_code`, sql`${t.postalCode} ~ '^[0-9]{5}$'`),
  // Forma externa de contacts: objeto de listas de objetos con «value» de texto no vacío; a lo sumo un sitio web principal.
  check(`${p}_contacts_shape`, sql`jsonb_typeof(${t.contacts}) = 'object'
    and not jsonb_path_exists(${t.contacts}, 'strict $.* ? (@.type() != "array" || @.size() == 0)', '{}', true)
    and not jsonb_path_exists(${t.contacts}, '$.*[*] ? (!exists(@.value))', '{}', true)
    and not jsonb_path_exists(${t.contacts}, '$.*[*] ? (@.value.type() != "string" || @.value == "")', '{}', true)
    and jsonb_array_length(jsonb_path_query_array(${t.contacts}, '$.website[*] ? (@.primary == true)', '{}', true)) <= 1`),
];

/** Catálogo principal: DENUE, Overture y SIC consolidados. */
export const places = pgTable("places", {
  ...placeColumns(),
  // Motivos de estado que resolvió una fusión confirmada (subconjunto de lo que aportaron los registros).
  statusReasonsResolved: statusReason("status_reasons_resolved").array().notNull().default(sql`'{}'`),
  // Discrepancias entre los registros del lugar (conflictos.ts): evidencia de revisión, nunca modifica la elegibilidad.
  conflicts: jsonb().$type<Conflicto[]>().notNull().default(sql`'[]'::jsonb`),
}, (t) => [
  ...restriccionesLugar("places", t),
  check("places_reasons_resolved_no_nulls", sql`array_position(${t.statusReasonsResolved}, null) is null`),
  // Un motivo no puede estar a la vez pendiente y resuelto por una fusión.
  check("places_reasons_resolved_disjoint", sql`not (${t.statusReasonsResolved} && ${t.statusReasons})`),
  check("places_conflicts_shape", sql`jsonb_typeof(${t.conflicts}) = 'array'`),
  index("places_municipality_idx").on(t.municipalityCode),
  index("places_category_idx").on(t.category, t.subcategory),
]);

/**
 * Registros de proveedor que forman cada lugar del catálogo principal. `record_id` = `source_id:external_id`
 * (como en data/normalized/); ambos componentes se conservan y una restricción vigila que concuerden.
 */
export const placeSources = pgTable("place_sources", {
  recordId: text("record_id").primaryKey(),
  placeId: text("place_id").notNull().references(() => places.id, { onDelete: "cascade" }),
  sourceId: text("source_id").notNull().references(() => dataSources.id),
  externalId: text("external_id").notNull(),
  // Registro que ancla el lugar; a lo sumo uno por lugar (índice único parcial), que exista lo valida el importador.
  isAnchor: boolean("is_anchor").notNull(),
  name: text(),
  category: text(),
  subcategory: text(),
  recordStatus: usageStatus("record_status").notNull(),
  recordStatusReasons: statusReason("record_status_reasons").array().notNull(),
  // Evidencia de la actividad que infiere la categoría de este registro («SCIAN 722514», «taxonomy.primary=bar»).
  activityEvidence: text("activity_evidence"),
}, (t) => [
  unique("place_sources_source_external_uq").on(t.sourceId, t.externalId),
  // Destino de la clave compuesta de place_field_sources: un registro ajeno al lugar es imposible.
  unique("place_sources_record_place_uq").on(t.recordId, t.placeId),
  uniqueIndex("place_sources_one_anchor_uq").on(t.placeId).where(sql`${t.isAnchor}`),
  foreignKey({ name: "place_sources_category_fk", columns: [t.category, t.subcategory], foreignColumns: [categories.category, categories.subcategory] }),
  check("place_sources_main_catalog", sql`${t.sourceId} in ('denue', 'overture', 'sic')`),
  check("place_sources_record_id_format", sql`length(${t.externalId}) > 0 and ${t.recordId} = ${t.sourceId} || ':' || ${t.externalId}`),
  check("place_sources_category_pair", sql`(${t.category} is null) = (${t.subcategory} is null)`),
  check("place_sources_reasons_no_nulls", sql`array_position(${t.recordStatusReasons}, null) is null`),
  index("place_sources_place_idx").on(t.placeId),
  index("place_sources_category_idx").on(t.category, t.subcategory),
]);

/** Procedencia de cada campo seleccionado de un lugar: qué registro (de ese mismo lugar) aportó el valor. */
export const placeFieldSources = pgTable("place_field_sources", {
  placeId: text("place_id").notNull(),
  field: placeField().notNull(),
  recordId: text("record_id").notNull(),
}, (t) => [
  primaryKey({ columns: [t.placeId, t.field] }),
  foreignKey({ name: "place_field_sources_record_fk", columns: [t.recordId, t.placeId], foreignColumns: [placeSources.recordId, placeSources.placeId] }).onDelete("cascade"),
]);

/**
 * Datasets que respaldan un registro de Overture (cada uno con su licencia, que puede ser distinta). El pseudo-dataset
 * «Overture» no trae id de registro. `update_time` solo existe si la fuente lo dio con zona horaria; si lo dio sin ella
 * (Foursquare: «2026-04-05T00:00:00.000») o solo como fecha (OpenTravel), es una fecha civil y va en `update_date`: no se
 * inventa un instante. Ninguna de las dos si la fuente no lo informa.
 */
export const placeSourceDatasets = pgTable("place_source_datasets", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  recordId: text("record_id").notNull().references(() => placeSources.recordId, { onDelete: "cascade" }),
  dataset: text().notNull(),
  providerRecordId: text("provider_record_id"),
  license: text().notNull(),
  updateTime: timestamp("update_time", { withTimezone: true, mode: "date" }),
  updateDate: date("update_date"),
}, (t) => [
  unique("place_source_datasets_uq").on(t.recordId, t.dataset, t.providerRecordId).nullsNotDistinct(),
  check("place_source_datasets_one_time", sql`num_nonnulls(${t.updateTime}, ${t.updateDate}) <= 1`),
]);

/** Catálogo OSM independiente (ODbL): sin claves hacia el catálogo principal ni fusión con otras fuentes. */
export const osmPlaces = pgTable("osm_places", {
  ...placeColumns(),
  recordId: text("record_id").notNull().unique(), // osm:<tipo>/<id>
  activityEvidence: text("activity_evidence"), // «OSM leisure=park»
}, (t) => [
  ...restriccionesLugar("osm_places", t),
  check("osm_places_record_id_format", sql`${t.recordId} ~ '^osm:(node|way|relation)/[0-9]+$'`),
]);

/** Actividades que OSM declara explícitamente (sport=soccer…); las inferidas salen de la categoría. */
export const osmPlaceActivities = pgTable("osm_place_activities", {
  osmPlaceId: text("osm_place_id").notNull().references(() => osmPlaces.id, { onDelete: "cascade" }),
  activity: text().notNull().references(() => activities.key),
  evidence: text().notNull(),
}, (t) => [primaryKey({ columns: [t.osmPlaceId, t.activity] })]);

/**
 * Licencia y atribución de cada registro del catálogo principal, derivadas (no se guardan por registro): DENUE y SIC
 * toman las de su proveedor; Overture, las licencias de sus datasets y la atribución que exige su edición.
 */
export const placeSourceLicensing = pgView("place_source_licensing", {
  recordId: text("record_id").notNull(),
  licenses: text("licenses").array().notNull(),
  attribution: text("attribution").notNull(),
}).as(sql`
  select ps.record_id,
    case when ps.source_id = 'overture'
      then (select array_agg(distinct d.license order by d.license) from place_source_datasets d where d.record_id = ps.record_id)
      else array[ds.license] end as licenses,
    case when ps.source_id = 'overture'
      then '© Overture Maps Foundation, Places ' || ds.edition || ' (datasets: ' ||
        (select string_agg(dataset, ', ' order by dataset = 'Overture', lower(dataset) collate "C")
           from (select distinct dataset from place_source_datasets where record_id = ps.record_id) x) || ')'
      else ds.attribution end as attribution
  from place_sources ps join data_sources ds on ds.id = ps.source_id`);

// ---------- Enriquecimiento: horarios, precios y eventos ----------
// Separado del catálogo: se asocia a un lugar por registro de origen (place_sources.record_id u osm_places.record_id) con
// ON DELETE RESTRICT, nunca por id de lugar (ARQUITECTURA §3). Sin información no hay fila: desconocido nunca es gratuito
// ni cerrado. Un dato nunca se borra solo; envejece según checked_on y enrichment_refresh_days de su fuente.

// Procedencia de cada dato. source_ref identifica la observación dentro de la fuente (hace idempotente la importación);
// checked_on es la fecha real en que se comprobó contra la fuente: reprocesar una caché no la renueva.
const provenanceColumns = () => ({
  sourceId: text("source_id").notNull().references(() => dataSources.id),
  sourceRef: text("source_ref").notNull(),
  sourceUrl: text("source_url").notNull(),
  sourceDate: date("source_date"), // fecha que declara la fuente (modificación de la ficha, corrida, publicación)
  checkedOn: date("checked_on").notNull(),
});

const matchShape = (col: unknown) => sql`jsonb_typeof(${col}) = 'object' and ${col}->>'metodo' in ('identificador', 'proximidad_nombre')`;

/**
 * Horario semanal recurrente publicado por una fuente. Los días y las franjas, en opening_hour_days y opening_hour_slots
 * (contrato y conversión en ./semana.ts). Como el importador no pisa lo conocido con lo desconocido, algunos días pueden
 * venir de observaciones anteriores de la misma fuente: checked_on es el de la observación, no el de cada día.
 */
export const openingHours = pgTable("opening_hours", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  placeRecordId: text("place_record_id").references(() => placeSources.recordId, { onDelete: "restrict" }),
  osmRecordId: text("osm_record_id").references(() => osmPlaces.recordId, { onDelete: "restrict" }),
  originalText: text("original_text").notNull(),
  match: jsonb().$type<Match>().notNull(),
  ...provenanceColumns(),
}, (t) => [
  unique("opening_hours_source_ref_uq").on(t.sourceId, t.sourceRef),
  check("opening_hours_one_target", sql`num_nonnulls(${t.placeRecordId}, ${t.osmRecordId}) = 1`),
  check("opening_hours_match_shape", matchShape(t.match)),
  index("opening_hours_place_record_idx").on(t.placeRecordId),
  index("opening_hours_osm_record_idx").on(t.osmRecordId),
]);

/** Día con horario conocido de una observación: abierto (con franjas) o cerrado. Un día sin fila es desconocido. */
export const openingHourDays = pgTable("opening_hour_days", {
  openingHourId: integer("opening_hour_id").notNull().references(() => openingHours.id, { onDelete: "cascade" }),
  weekday: smallint().notNull(), // ISO: lunes = 1 … domingo = 7
  isClosed: boolean("is_closed").notNull(),
}, (t) => [
  primaryKey({ columns: [t.openingHourId, t.weekday] }),
  // Destino de la clave compuesta de las franjas: impide tener franjas en un día declarado cerrado.
  unique("opening_hour_days_closed_uq").on(t.openingHourId, t.weekday, t.isClosed),
  check("opening_hour_days_weekday", sql`${t.weekday} between 1 and 7`),
]);

/**
 * Franja de un día abierto, en hora local (America/Monterrey). Pertenece al día en que abre; si cruza la medianoche,
 * `closes_next_day` y `closes_at` es la hora del día siguiente. Cerrar a medianoche es 24:00 del mismo día.
 */
export const openingHourSlots = pgTable("opening_hour_slots", {
  openingHourId: integer("opening_hour_id").notNull(),
  weekday: smallint().notNull(),
  dayIsClosed: boolean("day_is_closed").notNull().default(false), // siempre false: solo existe para la clave compuesta
  opensAt: time("opens_at", { precision: 0 }).notNull(),
  closesAt: time("closes_at", { precision: 0 }).notNull(),
  closesNextDay: boolean("closes_next_day").notNull().default(false),
}, (t) => [
  primaryKey({ columns: [t.openingHourId, t.weekday, t.opensAt] }),
  foreignKey({
    name: "opening_hour_slots_day_fk",
    columns: [t.openingHourId, t.weekday, t.dayIsClosed],
    foreignColumns: [openingHourDays.openingHourId, openingHourDays.weekday, openingHourDays.isClosed],
  }).onDelete("cascade"),
  check("opening_hour_slots_day_open", sql`not ${t.dayIsClosed}`),
  check("opening_hour_slots_opens_before_24", sql`${t.opensAt} < time '24:00'`),
  check("opening_hour_slots_whole_minutes", sql`extract(second from ${t.opensAt}) = 0 and extract(second from ${t.closesAt}) = 0`),
  // Mismo día: cierra después de abrir. Día siguiente: cierra a más tardar a la hora de apertura (24 h exactas como máximo)
  // y nunca a las 00:00 (esa hora es 24:00 del mismo día).
  check("opening_hour_slots_order", sql`(not ${t.closesNextDay} and ${t.closesAt} > ${t.opensAt})
    or (${t.closesNextDay} and ${t.closesAt} <= ${t.opensAt} and ${t.closesAt} > time '00:00')`),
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
  check("events_coords_range", sql`${t.lat} between -90 and 90 and ${t.lon} between -180 and 180`),
  index("events_dates_idx").on(t.startsOn, t.endsOn),
  index("events_place_record_idx").on(t.placeRecordId),
  index("events_osm_record_idx").on(t.osmRecordId),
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
  check("prices_match_shape", matchShape(t.match)),
  index("prices_place_record_idx").on(t.placeRecordId),
  index("prices_osm_record_idx").on(t.osmRecordId),
  index("prices_event_idx").on(t.eventId),
]);
