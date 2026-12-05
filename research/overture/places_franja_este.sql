-- Complemento de places_zona.sql: franja este que el bbox original (tomado de OSM) dejó fuera.
-- Unión de polígonos INEGI (Marco Geoestadístico ed. 2026) de 28003, 28009 y 28038 en EPSG:4326:
--   x -98.34348 a -97.77295, y 22.20697 a 22.80445. El bbox original solo se queda corto al este (xmax -97.7835).
-- Misma versión de Overture (2026-11-18.0). Límite oeste estricto (>) para no repetir registros del archivo original.
-- Ejecutar desde data/raw/overture/ con DuckDB CLI: duckdb -c ".read ../../../research/overture/places_franja_este.sql"
INSTALL spatial; LOAD spatial; INSTALL httpfs; LOAD httpfs;
SET s3_region = 'us-west-2';
SET geometry_always_xy = true;

CREATE TABLE places AS
SELECT *
FROM read_parquet('s3://overturemaps-us-west-2/release/2026-11-18.0/theme=places/type=place/*', hive_partitioning = false)
WHERE bbox.xmin > -97.7835 AND bbox.xmin <= -97.7729
  AND bbox.ymin BETWEEN 22.2069 AND 22.8045;

COPY places TO 'overture_places_2026-11-18.0_franja_este.parquet' (FORMAT PARQUET);

COPY (
  SELECT id, version, confidence, operating_status, basic_category,
         CAST(names AS JSON) AS names, CAST(taxonomy AS JSON) AS taxonomy,
         CAST(websites AS JSON) AS websites, CAST(emails AS JSON) AS emails,
         CAST(socials AS JSON) AS socials, CAST(phones AS JSON) AS phones,
         CAST(brand AS JSON) AS brand, CAST(addresses AS JSON) AS addresses,
         CAST(sources AS JSON) AS sources, CAST(bbox AS JSON) AS bbox,
         geometry
  FROM places
) TO 'overture_places_2026-11-18.0_franja_este.geojson' WITH (FORMAT GDAL, DRIVER 'GeoJSON', SRS 'EPSG:4326');

SELECT count(*) AS registros, min(bbox.xmin), max(bbox.xmin), min(bbox.ymin), max(bbox.ymin) FROM places;
