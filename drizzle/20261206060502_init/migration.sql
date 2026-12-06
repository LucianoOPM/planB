CREATE TYPE "municipality_method" AS ENUM('poligono', 'tolerancia_costera');--> statement-breakpoint
CREATE TYPE "place_field" AS ENUM('nombre', 'categoria', 'coordenadas', 'direccion', 'sitio_web');--> statement-breakpoint
CREATE TYPE "price_kind" AS ENUM('publicado', 'estimado');--> statement-breakpoint
CREATE TYPE "price_unit" AS ENUM('persona', 'entrada', 'partida', 'mesa', 'hora', 'grupo', 'otra');--> statement-breakpoint
CREATE TYPE "status_reason" AS ENUM('acceso_restringido', 'categoria_ambigua', 'categoria_ruidosa_overture', 'clasificacion_dudosa_overture', 'clasificacion_incorrecta', 'confianza_baja', 'fuera_de_zona', 'nombre_generico', 'posible_no_publico', 'respaldo_patrimonial_sic', 'sin_actividad_publica', 'sin_coordenadas', 'sin_nombre', 'subcategoria', 'templo_sin_respaldo_patrimonial');--> statement-breakpoint
CREATE TYPE "usage_status" AS ENUM('recomendable', 'contextual', 'pendiente');--> statement-breakpoint
CREATE TABLE "activities" (
	"key" text PRIMARY KEY
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"category" text,
	"subcategory" text,
	"default_status" "usage_status" NOT NULL,
	CONSTRAINT "categories_pkey" PRIMARY KEY("category","subcategory")
);
--> statement-breakpoint
CREATE TABLE "category_activities" (
	"category" text,
	"subcategory" text,
	"activity" text,
	CONSTRAINT "category_activities_pkey" PRIMARY KEY("category","subcategory","activity")
);
--> statement-breakpoint
CREATE TABLE "category_interests" (
	"category" text,
	"subcategory" text,
	"interest" text,
	CONSTRAINT "category_interests_pkey" PRIMARY KEY("category","subcategory","interest")
);
--> statement-breakpoint
CREATE TABLE "data_sources" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"edition" text,
	"retrieved_on" date,
	"license" text NOT NULL,
	"license_url" text NOT NULL,
	"attribution" text NOT NULL,
	"notes" text NOT NULL,
	"enrichment_refresh_days" integer,
	CONSTRAINT "data_sources_refresh_days_positive" CHECK ("enrichment_refresh_days" is null or "enrichment_refresh_days" > 0)
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"title" text NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"cancelled" boolean DEFAULT false NOT NULL,
	"official_url" text,
	"place_record_id" text,
	"osm_record_id" text,
	"venue_name" text,
	"municipality_code" text,
	"lat" double precision,
	"lon" double precision,
	"source_id" text NOT NULL,
	"source_ref" text NOT NULL,
	"source_url" text NOT NULL,
	"source_date" date,
	"checked_on" date NOT NULL,
	CONSTRAINT "events_source_ref_uq" UNIQUE("source_id","source_ref"),
	CONSTRAINT "events_title_present" CHECK (length(trim("title")) > 0),
	CONSTRAINT "events_dates_ordered" CHECK ("ends_on" >= "starts_on"),
	CONSTRAINT "events_starts_at_local_date" CHECK ("starts_at" is null or ("starts_at" at time zone 'America/Monterrey')::date = "starts_on"),
	CONSTRAINT "events_ends_at_consistent" CHECK ("ends_at" is null or ("starts_at" is not null and "ends_at" >= "starts_at" and ("ends_at" at time zone 'America/Monterrey')::date = "ends_on")),
	CONSTRAINT "events_one_place_at_most" CHECK (num_nonnulls("place_record_id", "osm_record_id") <= 1),
	CONSTRAINT "events_located" CHECK (num_nonnulls("place_record_id", "osm_record_id") = 1 or ("venue_name" is not null and "municipality_code" is not null)),
	CONSTRAINT "events_coords_pair" CHECK (("lat" is null) = ("lon" is null))
);
--> statement-breakpoint
CREATE TABLE "interests" (
	"key" text PRIMARY KEY
);
--> statement-breakpoint
CREATE TABLE "municipalities" (
	"code" text PRIMARY KEY,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opening_hour_days" (
	"opening_hour_id" integer,
	"weekday" smallint,
	"is_closed" boolean NOT NULL,
	CONSTRAINT "opening_hour_days_pkey" PRIMARY KEY("opening_hour_id","weekday"),
	CONSTRAINT "opening_hour_days_closed_uq" UNIQUE("opening_hour_id","weekday","is_closed"),
	CONSTRAINT "opening_hour_days_weekday" CHECK ("weekday" between 1 and 7)
);
--> statement-breakpoint
CREATE TABLE "opening_hour_slots" (
	"opening_hour_id" integer,
	"weekday" smallint,
	"day_is_closed" boolean DEFAULT false NOT NULL,
	"opens_at" time(0),
	"closes_at" time(0) NOT NULL,
	"closes_next_day" boolean DEFAULT false NOT NULL,
	CONSTRAINT "opening_hour_slots_pkey" PRIMARY KEY("opening_hour_id","weekday","opens_at"),
	CONSTRAINT "opening_hour_slots_day_open" CHECK (not "day_is_closed"),
	CONSTRAINT "opening_hour_slots_opens_before_24" CHECK ("opens_at" < time '24:00'),
	CONSTRAINT "opening_hour_slots_whole_minutes" CHECK (extract(second from "opens_at") = 0 and extract(second from "closes_at") = 0),
	CONSTRAINT "opening_hour_slots_order" CHECK ((not "closes_next_day" and "closes_at" > "opens_at")
    or ("closes_next_day" and "closes_at" <= "opens_at" and "closes_at" > time '00:00'))
);
--> statement-breakpoint
CREATE TABLE "opening_hours" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "opening_hours_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"place_record_id" text,
	"osm_record_id" text,
	"original_text" text NOT NULL,
	"match" jsonb NOT NULL,
	"source_id" text NOT NULL,
	"source_ref" text NOT NULL,
	"source_url" text NOT NULL,
	"source_date" date,
	"checked_on" date NOT NULL,
	CONSTRAINT "opening_hours_source_ref_uq" UNIQUE("source_id","source_ref"),
	CONSTRAINT "opening_hours_one_target" CHECK (num_nonnulls("place_record_id", "osm_record_id") = 1),
	CONSTRAINT "opening_hours_match_shape" CHECK (jsonb_typeof("match") = 'object' and "match"->>'metodo' in ('identificador', 'proximidad_nombre'))
);
--> statement-breakpoint
CREATE TABLE "osm_place_activities" (
	"osm_place_id" text,
	"activity" text,
	"evidence" text NOT NULL,
	CONSTRAINT "osm_place_activities_pkey" PRIMARY KEY("osm_place_id","activity")
);
--> statement-breakpoint
CREATE TABLE "osm_places" (
	"id" text PRIMARY KEY,
	"name" text,
	"generic_name" boolean NOT NULL,
	"category" text,
	"subcategory" text,
	"status" "usage_status" NOT NULL,
	"status_reasons" "status_reason"[] NOT NULL,
	"lat" double precision,
	"lon" double precision,
	"municipality_code" text,
	"municipality_method" "municipality_method",
	"address_text" text,
	"street" text,
	"street_number" text,
	"neighborhood" text,
	"postal_code" text,
	"contacts" jsonb DEFAULT '{}' NOT NULL,
	"record_id" text NOT NULL UNIQUE,
	"activity_evidence" text,
	CONSTRAINT "osm_places_category_pair" CHECK (("category" is null) = ("subcategory" is null)),
	CONSTRAINT "osm_places_coords_pair" CHECK (("lat" is null) = ("lon" is null)),
	CONSTRAINT "osm_places_coords_range" CHECK ("lat" between -90 and 90 and "lon" between -180 and 180),
	CONSTRAINT "osm_places_reasons_present" CHECK (cardinality("status_reasons") > 0 and array_position("status_reasons", null) is null),
	CONSTRAINT "osm_places_enabled_complete" CHECK ("status" = 'pendiente' or ("category" is not null and "municipality_code" is not null)),
	CONSTRAINT "osm_places_municipality_pair" CHECK (("municipality_code" is null) = ("municipality_method" is null)),
	CONSTRAINT "osm_places_address_coherent" CHECK ("address_text" is not null or num_nonnulls("street", "street_number", "neighborhood", "postal_code") = 0),
	CONSTRAINT "osm_places_postal_code" CHECK ("postal_code" ~ '^[0-9]{5}$'),
	CONSTRAINT "osm_places_contacts_shape" CHECK (jsonb_typeof("contacts") = 'object'
    and not jsonb_path_exists("contacts", 'strict $.* ? (@.type() != "array" || @.size() == 0)', '{}', true)
    and not jsonb_path_exists("contacts", '$.*[*] ? (!exists(@.value))', '{}', true)
    and not jsonb_path_exists("contacts", '$.*[*] ? (@.value.type() != "string" || @.value == "")', '{}', true)
    and jsonb_array_length(jsonb_path_query_array("contacts", '$.website[*] ? (@.primary == true)', '{}', true)) <= 1),
	CONSTRAINT "osm_places_record_id_format" CHECK ("record_id" ~ '^osm:(node|way|relation)/[0-9]+$')
);
--> statement-breakpoint
CREATE TABLE "place_field_sources" (
	"place_id" text,
	"field" "place_field",
	"record_id" text NOT NULL,
	CONSTRAINT "place_field_sources_pkey" PRIMARY KEY("place_id","field")
);
--> statement-breakpoint
CREATE TABLE "place_source_datasets" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "place_source_datasets_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"record_id" text NOT NULL,
	"dataset" text NOT NULL,
	"provider_record_id" text,
	"license" text NOT NULL,
	"update_time" timestamp with time zone,
	"update_date" date,
	CONSTRAINT "place_source_datasets_uq" UNIQUE NULLS NOT DISTINCT("record_id","dataset","provider_record_id"),
	CONSTRAINT "place_source_datasets_one_time" CHECK (num_nonnulls("update_time", "update_date") <= 1)
);
--> statement-breakpoint
CREATE TABLE "place_sources" (
	"record_id" text PRIMARY KEY,
	"place_id" text NOT NULL,
	"source_id" text NOT NULL,
	"external_id" text NOT NULL,
	"is_anchor" boolean NOT NULL,
	"name" text,
	"category" text,
	"subcategory" text,
	"record_status" "usage_status" NOT NULL,
	"record_status_reasons" "status_reason"[] NOT NULL,
	"activity_evidence" text,
	CONSTRAINT "place_sources_source_external_uq" UNIQUE("source_id","external_id"),
	CONSTRAINT "place_sources_record_place_uq" UNIQUE("record_id","place_id"),
	CONSTRAINT "place_sources_main_catalog" CHECK ("source_id" in ('denue', 'overture', 'sic')),
	CONSTRAINT "place_sources_record_id_format" CHECK (length("external_id") > 0 and "record_id" = "source_id" || ':' || "external_id"),
	CONSTRAINT "place_sources_category_pair" CHECK (("category" is null) = ("subcategory" is null)),
	CONSTRAINT "place_sources_reasons_no_nulls" CHECK (array_position("record_status_reasons", null) is null)
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" text PRIMARY KEY,
	"name" text,
	"generic_name" boolean NOT NULL,
	"category" text,
	"subcategory" text,
	"status" "usage_status" NOT NULL,
	"status_reasons" "status_reason"[] NOT NULL,
	"lat" double precision,
	"lon" double precision,
	"municipality_code" text,
	"municipality_method" "municipality_method",
	"address_text" text,
	"street" text,
	"street_number" text,
	"neighborhood" text,
	"postal_code" text,
	"contacts" jsonb DEFAULT '{}' NOT NULL,
	"status_reasons_resolved" "status_reason"[] DEFAULT '{}'::"status_reason"[] NOT NULL,
	"conflicts" jsonb DEFAULT '[]' NOT NULL,
	CONSTRAINT "places_category_pair" CHECK (("category" is null) = ("subcategory" is null)),
	CONSTRAINT "places_coords_pair" CHECK (("lat" is null) = ("lon" is null)),
	CONSTRAINT "places_coords_range" CHECK ("lat" between -90 and 90 and "lon" between -180 and 180),
	CONSTRAINT "places_reasons_present" CHECK (cardinality("status_reasons") > 0 and array_position("status_reasons", null) is null),
	CONSTRAINT "places_enabled_complete" CHECK ("status" = 'pendiente' or ("category" is not null and "municipality_code" is not null)),
	CONSTRAINT "places_municipality_pair" CHECK (("municipality_code" is null) = ("municipality_method" is null)),
	CONSTRAINT "places_address_coherent" CHECK ("address_text" is not null or num_nonnulls("street", "street_number", "neighborhood", "postal_code") = 0),
	CONSTRAINT "places_postal_code" CHECK ("postal_code" ~ '^[0-9]{5}$'),
	CONSTRAINT "places_contacts_shape" CHECK (jsonb_typeof("contacts") = 'object'
    and not jsonb_path_exists("contacts", 'strict $.* ? (@.type() != "array" || @.size() == 0)', '{}', true)
    and not jsonb_path_exists("contacts", '$.*[*] ? (!exists(@.value))', '{}', true)
    and not jsonb_path_exists("contacts", '$.*[*] ? (@.value.type() != "string" || @.value == "")', '{}', true)
    and jsonb_array_length(jsonb_path_query_array("contacts", '$.website[*] ? (@.primary == true)', '{}', true)) <= 1),
	CONSTRAINT "places_reasons_resolved_no_nulls" CHECK (array_position("status_reasons_resolved", null) is null),
	CONSTRAINT "places_conflicts_shape" CHECK (jsonb_typeof("conflicts") = 'array')
);
--> statement-breakpoint
CREATE TABLE "prices" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "prices_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"place_record_id" text,
	"osm_record_id" text,
	"event_id" integer,
	"kind" "price_kind" NOT NULL,
	"min_cents" integer NOT NULL,
	"max_cents" integer NOT NULL,
	"currency" text DEFAULT 'MXN' NOT NULL,
	"unit" "price_unit" NOT NULL,
	"condition" text,
	"original_text" text NOT NULL,
	"match" jsonb NOT NULL,
	"source_id" text NOT NULL,
	"source_ref" text NOT NULL,
	"source_url" text NOT NULL,
	"source_date" date,
	"checked_on" date NOT NULL,
	CONSTRAINT "prices_source_ref_uq" UNIQUE NULLS NOT DISTINCT("source_id","source_ref","unit","condition"),
	CONSTRAINT "prices_one_target" CHECK (num_nonnulls("place_record_id", "osm_record_id", "event_id") = 1),
	CONSTRAINT "prices_amounts" CHECK ("min_cents" >= 0 and "min_cents" <= "max_cents"),
	CONSTRAINT "prices_estimate_not_free" CHECK ("kind" = 'publicado' or "min_cents" > 0),
	CONSTRAINT "prices_currency_code" CHECK ("currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "prices_match_shape" CHECK (jsonb_typeof("match") = 'object' and "match"->>'metodo' in ('identificador', 'proximidad_nombre'))
);
--> statement-breakpoint
CREATE INDEX "events_dates_idx" ON "events" ("starts_on","ends_on");--> statement-breakpoint
CREATE INDEX "events_place_record_idx" ON "events" ("place_record_id");--> statement-breakpoint
CREATE INDEX "events_osm_record_idx" ON "events" ("osm_record_id");--> statement-breakpoint
CREATE INDEX "opening_hours_place_record_idx" ON "opening_hours" ("place_record_id");--> statement-breakpoint
CREATE INDEX "opening_hours_osm_record_idx" ON "opening_hours" ("osm_record_id");--> statement-breakpoint
CREATE UNIQUE INDEX "place_sources_one_anchor_uq" ON "place_sources" ("place_id") WHERE "is_anchor";--> statement-breakpoint
CREATE INDEX "place_sources_place_idx" ON "place_sources" ("place_id");--> statement-breakpoint
CREATE INDEX "place_sources_category_idx" ON "place_sources" ("category","subcategory");--> statement-breakpoint
CREATE INDEX "places_municipality_idx" ON "places" ("municipality_code");--> statement-breakpoint
CREATE INDEX "places_category_idx" ON "places" ("category","subcategory");--> statement-breakpoint
CREATE INDEX "prices_place_record_idx" ON "prices" ("place_record_id");--> statement-breakpoint
CREATE INDEX "prices_osm_record_idx" ON "prices" ("osm_record_id");--> statement-breakpoint
CREATE INDEX "prices_event_idx" ON "prices" ("event_id");--> statement-breakpoint
ALTER TABLE "category_activities" ADD CONSTRAINT "category_activities_activity_activities_key_fkey" FOREIGN KEY ("activity") REFERENCES "activities"("key");--> statement-breakpoint
ALTER TABLE "category_activities" ADD CONSTRAINT "category_activities_category_fk" FOREIGN KEY ("category","subcategory") REFERENCES "categories"("category","subcategory");--> statement-breakpoint
ALTER TABLE "category_interests" ADD CONSTRAINT "category_interests_interest_interests_key_fkey" FOREIGN KEY ("interest") REFERENCES "interests"("key");--> statement-breakpoint
ALTER TABLE "category_interests" ADD CONSTRAINT "category_interests_category_fk" FOREIGN KEY ("category","subcategory") REFERENCES "categories"("category","subcategory");--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_place_record_id_place_sources_record_id_fkey" FOREIGN KEY ("place_record_id") REFERENCES "place_sources"("record_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_osm_record_id_osm_places_record_id_fkey" FOREIGN KEY ("osm_record_id") REFERENCES "osm_places"("record_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_municipality_code_municipalities_code_fkey" FOREIGN KEY ("municipality_code") REFERENCES "municipalities"("code");--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_source_id_data_sources_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id");--> statement-breakpoint
ALTER TABLE "opening_hour_days" ADD CONSTRAINT "opening_hour_days_opening_hour_id_opening_hours_id_fkey" FOREIGN KEY ("opening_hour_id") REFERENCES "opening_hours"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "opening_hour_slots" ADD CONSTRAINT "opening_hour_slots_day_fk" FOREIGN KEY ("opening_hour_id","weekday","day_is_closed") REFERENCES "opening_hour_days"("opening_hour_id","weekday","is_closed") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "opening_hours" ADD CONSTRAINT "opening_hours_place_record_id_place_sources_record_id_fkey" FOREIGN KEY ("place_record_id") REFERENCES "place_sources"("record_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "opening_hours" ADD CONSTRAINT "opening_hours_osm_record_id_osm_places_record_id_fkey" FOREIGN KEY ("osm_record_id") REFERENCES "osm_places"("record_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "opening_hours" ADD CONSTRAINT "opening_hours_source_id_data_sources_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id");--> statement-breakpoint
ALTER TABLE "osm_place_activities" ADD CONSTRAINT "osm_place_activities_osm_place_id_osm_places_id_fkey" FOREIGN KEY ("osm_place_id") REFERENCES "osm_places"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "osm_place_activities" ADD CONSTRAINT "osm_place_activities_activity_activities_key_fkey" FOREIGN KEY ("activity") REFERENCES "activities"("key");--> statement-breakpoint
ALTER TABLE "osm_places" ADD CONSTRAINT "osm_places_municipality_code_municipalities_code_fkey" FOREIGN KEY ("municipality_code") REFERENCES "municipalities"("code");--> statement-breakpoint
ALTER TABLE "osm_places" ADD CONSTRAINT "osm_places_category_fk" FOREIGN KEY ("category","subcategory") REFERENCES "categories"("category","subcategory");--> statement-breakpoint
ALTER TABLE "place_field_sources" ADD CONSTRAINT "place_field_sources_record_fk" FOREIGN KEY ("record_id","place_id") REFERENCES "place_sources"("record_id","place_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "place_source_datasets" ADD CONSTRAINT "place_source_datasets_record_id_place_sources_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "place_sources"("record_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "place_sources" ADD CONSTRAINT "place_sources_place_id_places_id_fkey" FOREIGN KEY ("place_id") REFERENCES "places"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "place_sources" ADD CONSTRAINT "place_sources_source_id_data_sources_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id");--> statement-breakpoint
ALTER TABLE "place_sources" ADD CONSTRAINT "place_sources_category_fk" FOREIGN KEY ("category","subcategory") REFERENCES "categories"("category","subcategory");--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_municipality_code_municipalities_code_fkey" FOREIGN KEY ("municipality_code") REFERENCES "municipalities"("code");--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_category_fk" FOREIGN KEY ("category","subcategory") REFERENCES "categories"("category","subcategory");--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_place_record_id_place_sources_record_id_fkey" FOREIGN KEY ("place_record_id") REFERENCES "place_sources"("record_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_osm_record_id_osm_places_record_id_fkey" FOREIGN KEY ("osm_record_id") REFERENCES "osm_places"("record_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_event_id_events_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_source_id_data_sources_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id");--> statement-breakpoint
CREATE VIEW "place_source_licensing" AS (
  select ps.record_id,
    case when ps.source_id = 'overture'
      then (select array_agg(distinct d.license order by d.license) from place_source_datasets d where d.record_id = ps.record_id)
      else array[ds.license] end as licenses,
    case when ps.source_id = 'overture'
      then '© Overture Maps Foundation, Places ' || ds.edition || ' (datasets: ' ||
        (select string_agg(dataset, ', ' order by dataset = 'Overture', lower(dataset) collate "C")
           from (select distinct dataset from place_source_datasets where record_id = ps.record_id) x) || ')'
      else ds.attribution end as attribution
  from place_sources ps join data_sources ds on ds.id = ps.source_id);