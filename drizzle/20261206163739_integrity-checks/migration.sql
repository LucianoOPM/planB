ALTER TABLE "events" ADD CONSTRAINT "events_coords_range" CHECK ("lat" between -90 and 90 and "lon" between -180 and 180);--> statement-breakpoint
ALTER TABLE "osm_places" ADD CONSTRAINT "osm_places_named_or_pending" CHECK ("name" is not null or "status" = 'pendiente');--> statement-breakpoint
ALTER TABLE "osm_places" ADD CONSTRAINT "osm_places_generic_name_reason" CHECK (not "generic_name" or "status_reasons" && array['nombre_generico', 'sin_nombre']::status_reason[]);--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_named_or_pending" CHECK ("name" is not null or "status" = 'pendiente');--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_generic_name_reason" CHECK (not "generic_name" or "status_reasons" && array['nombre_generico', 'sin_nombre']::status_reason[]);--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_reasons_resolved_disjoint" CHECK (not ("status_reasons_resolved" && "status_reasons"));