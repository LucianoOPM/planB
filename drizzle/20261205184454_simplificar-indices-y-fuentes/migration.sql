DROP INDEX "osm_places_municipality_idx";--> statement-breakpoint
DROP INDEX "osm_places_status_idx";--> statement-breakpoint
DROP INDEX "places_status_idx";--> statement-breakpoint
ALTER TABLE "data_sources" ALTER COLUMN "edition" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "data_sources" ALTER COLUMN "retrieved_on" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "osm_places" ADD CONSTRAINT "osm_places_category_pair" CHECK (("category" is null) = ("subcategory" is null));