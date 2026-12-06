CREATE TYPE "price_kind" AS ENUM('publicado', 'estimado');--> statement-breakpoint
CREATE TYPE "price_unit" AS ENUM('persona', 'entrada', 'partida', 'mesa', 'hora', 'grupo', 'otra');--> statement-breakpoint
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
CREATE TABLE "opening_hours" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "opening_hours_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"place_record_id" text,
	"osm_record_id" text,
	"week" jsonb NOT NULL,
	"original_text" text NOT NULL,
	"match" jsonb NOT NULL,
	"source_id" text NOT NULL,
	"source_ref" text NOT NULL,
	"source_url" text NOT NULL,
	"source_date" date,
	"checked_on" date NOT NULL,
	CONSTRAINT "opening_hours_source_ref_uq" UNIQUE("source_id","source_ref"),
	CONSTRAINT "opening_hours_one_target" CHECK (num_nonnulls("place_record_id", "osm_record_id") = 1),
	CONSTRAINT "opening_hours_week_shape" CHECK (jsonb_typeof("week") = 'array' and jsonb_array_length("week") = 7 and "week" <> '[null,null,null,null,null,null,null]'::jsonb)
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
	CONSTRAINT "prices_currency_code" CHECK ("currency" ~ '^[A-Z]{3}$')
);
--> statement-breakpoint
ALTER TABLE "data_sources" ADD COLUMN "enrichment_refresh_days" integer;--> statement-breakpoint
CREATE INDEX "events_dates_idx" ON "events" ("starts_on","ends_on");--> statement-breakpoint
CREATE INDEX "opening_hours_place_record_idx" ON "opening_hours" ("place_record_id");--> statement-breakpoint
CREATE INDEX "opening_hours_osm_record_idx" ON "opening_hours" ("osm_record_id");--> statement-breakpoint
CREATE INDEX "prices_place_record_idx" ON "prices" ("place_record_id");--> statement-breakpoint
CREATE INDEX "prices_osm_record_idx" ON "prices" ("osm_record_id");--> statement-breakpoint
CREATE INDEX "prices_event_idx" ON "prices" ("event_id");--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_place_record_id_place_sources_record_id_fkey" FOREIGN KEY ("place_record_id") REFERENCES "place_sources"("record_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_osm_record_id_osm_places_record_id_fkey" FOREIGN KEY ("osm_record_id") REFERENCES "osm_places"("record_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_municipality_code_municipalities_code_fkey" FOREIGN KEY ("municipality_code") REFERENCES "municipalities"("code");--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_source_id_data_sources_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id");--> statement-breakpoint
ALTER TABLE "opening_hours" ADD CONSTRAINT "opening_hours_place_record_id_place_sources_record_id_fkey" FOREIGN KEY ("place_record_id") REFERENCES "place_sources"("record_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "opening_hours" ADD CONSTRAINT "opening_hours_osm_record_id_osm_places_record_id_fkey" FOREIGN KEY ("osm_record_id") REFERENCES "osm_places"("record_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "opening_hours" ADD CONSTRAINT "opening_hours_source_id_data_sources_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id");--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_place_record_id_place_sources_record_id_fkey" FOREIGN KEY ("place_record_id") REFERENCES "place_sources"("record_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_osm_record_id_osm_places_record_id_fkey" FOREIGN KEY ("osm_record_id") REFERENCES "osm_places"("record_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_event_id_events_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_source_id_data_sources_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id");--> statement-breakpoint
ALTER TABLE "data_sources" ADD CONSTRAINT "data_sources_refresh_days_positive" CHECK ("enrichment_refresh_days" is null or "enrichment_refresh_days" > 0);