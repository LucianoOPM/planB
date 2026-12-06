-- Datos de referencia del enriquecimiento: All The Places como proveedor (CC0) y frecuencia de comprobación por fuente.
-- Frecuencias aprobadas (PROYECTO.md §7.2): horarios y precios cada 30 días; eventos cada 24 h (se fijará con la primera
-- fuente de eventos autorizada). denue, overture y osm quedan en nulo: su vigencia es por edición, no por comprobación.
-- Idempotente. Para cambiar una frecuencia o añadir una fuente, crear una migración nueva; no editar esta una vez aplicada.

insert into "data_sources" ("id", "name", "license", "license_url", "attribution", "notes", "enrichment_refresh_days") values
('alltheplaces', 'All The Places · horarios de cadenas', 'CC0-1.0', 'https://creativecommons.org/publicdomain/zero/1.0/', 'Datos de All The Places (https://www.alltheplaces.xyz), dominio público CC0-1.0.', 'Dominio público: sin obligaciones de atribución ni de redistribución; se cita por transparencia. Solo se usan horarios de cadenas coincidentes con un registro del catálogo; no es una fuente de lugares.', 30)
on conflict ("id") do update set
  "name" = excluded."name", "license" = excluded."license", "license_url" = excluded."license_url",
  "attribution" = excluded."attribution", "notes" = excluded."notes", "enrichment_refresh_days" = excluded."enrichment_refresh_days";
--> statement-breakpoint
-- Fichas del SIC (horarios y costos).
update "data_sources" set "enrichment_refresh_days" = 30 where "id" = 'sic';
