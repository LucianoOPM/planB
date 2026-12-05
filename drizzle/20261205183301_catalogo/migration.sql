CREATE TYPE "usage_status" AS ENUM('recomendable', 'contextual', 'pendiente');--> statement-breakpoint
CREATE TABLE "categories" (
	"category" text,
	"subcategory" text,
	"interests" text[] NOT NULL,
	"activity" text,
	"default_status" "usage_status" NOT NULL,
	CONSTRAINT "categories_pkey" PRIMARY KEY("category","subcategory")
);
--> statement-breakpoint
CREATE TABLE "data_sources" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"edition" text NOT NULL,
	"retrieved_on" date NOT NULL,
	"license" text NOT NULL,
	"license_url" text NOT NULL,
	"attribution" text NOT NULL,
	"notes" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "municipalities" (
	"code" text PRIMARY KEY,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "osm_places" (
	"id" text PRIMARY KEY,
	"name" text,
	"generic_name" boolean NOT NULL,
	"category" text,
	"subcategory" text,
	"interests" text[] NOT NULL,
	"activities" jsonb NOT NULL,
	"status" "usage_status" NOT NULL,
	"status_reasons" text[] NOT NULL,
	"lat" double precision,
	"lon" double precision,
	"municipality_code" text,
	"municipality_method" text,
	"address" jsonb,
	"phones" jsonb NOT NULL,
	"website" text,
	"social_links" jsonb NOT NULL,
	"record_id" text NOT NULL UNIQUE,
	"license" text NOT NULL,
	"attribution" text NOT NULL,
	CONSTRAINT "osm_places_coords_pair" CHECK (("lat" is null) = ("lon" is null)),
	CONSTRAINT "osm_places_reasons_present" CHECK (cardinality("status_reasons") > 0)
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
	"record_status_reasons" text[] NOT NULL,
	"licenses" text[] NOT NULL,
	"attribution" text NOT NULL,
	"overture_datasets" jsonb,
	CONSTRAINT "place_sources_source_external_uq" UNIQUE("source_id","external_id"),
	CONSTRAINT "place_sources_main_catalog" CHECK ("source_id" in ('denue', 'overture', 'sic'))
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" text PRIMARY KEY,
	"name" text,
	"generic_name" boolean NOT NULL,
	"category" text,
	"subcategory" text,
	"interests" text[] NOT NULL,
	"activities" jsonb NOT NULL,
	"status" "usage_status" NOT NULL,
	"status_reasons" text[] NOT NULL,
	"lat" double precision,
	"lon" double precision,
	"municipality_code" text,
	"municipality_method" text,
	"address" jsonb,
	"phones" jsonb NOT NULL,
	"website" text,
	"social_links" jsonb NOT NULL,
	"anchor_record_id" text NOT NULL,
	"sources" text[] NOT NULL,
	"status_reasons_resolved" text[] NOT NULL,
	"licenses" text[] NOT NULL,
	"attributions" text[] NOT NULL,
	"provenance" jsonb NOT NULL,
	"conflicts" jsonb NOT NULL,
	CONSTRAINT "places_coords_pair" CHECK (("lat" is null) = ("lon" is null)),
	CONSTRAINT "places_category_pair" CHECK (("category" is null) = ("subcategory" is null)),
	CONSTRAINT "places_reasons_present" CHECK (cardinality("status_reasons") > 0),
	CONSTRAINT "places_enabled_complete" CHECK ("status" = 'pendiente' or ("category" is not null and "municipality_code" is not null))
);
--> statement-breakpoint
CREATE INDEX "osm_places_municipality_idx" ON "osm_places" ("municipality_code");--> statement-breakpoint
CREATE INDEX "osm_places_status_idx" ON "osm_places" ("status");--> statement-breakpoint
CREATE INDEX "place_sources_place_idx" ON "place_sources" ("place_id");--> statement-breakpoint
CREATE INDEX "places_municipality_idx" ON "places" ("municipality_code");--> statement-breakpoint
CREATE INDEX "places_category_idx" ON "places" ("category","subcategory");--> statement-breakpoint
CREATE INDEX "places_status_idx" ON "places" ("status");--> statement-breakpoint
ALTER TABLE "osm_places" ADD CONSTRAINT "osm_places_municipality_code_municipalities_code_fkey" FOREIGN KEY ("municipality_code") REFERENCES "municipalities"("code");--> statement-breakpoint
ALTER TABLE "osm_places" ADD CONSTRAINT "osm_places_category_fk" FOREIGN KEY ("category","subcategory") REFERENCES "categories"("category","subcategory");--> statement-breakpoint
ALTER TABLE "place_sources" ADD CONSTRAINT "place_sources_place_id_places_id_fkey" FOREIGN KEY ("place_id") REFERENCES "places"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "place_sources" ADD CONSTRAINT "place_sources_source_id_data_sources_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id");--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_municipality_code_municipalities_code_fkey" FOREIGN KEY ("municipality_code") REFERENCES "municipalities"("code");--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_category_fk" FOREIGN KEY ("category","subcategory") REFERENCES "categories"("category","subcategory");