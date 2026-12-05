-- Overture Places, versión 2026-11-18.0, recortado por bbox (unión de los límites OSM de
-- Altamira 28003, Ciudad Madero 28009 y Tampico 28038; ver VIABILIDAD.md §10). Todas las categorías y columnas.
-- Ejecutar desde data/raw/overture/ con DuckDB CLI: duckdb -c ".read ../../../research/overture/places_zona.sql"
INSTALL spatial; LOAD spatial; INSTALL httpfs; LOAD httpfs;
SET s3_region = 'us-west-2';
SET geometry_always_xy = true; -- DuckDB 2.0 lo exige para exportar GeoJSON en orden lon/lat

CREATE TABLE places AS
SELECT *
FROM read_parquet('s3://overturemaps-us-west-2/release/2026-11-18.0/theme=places/type=place/*', hive_partitioning = false)
WHERE bbox.xmin BETWEEN -98.3435 AND -97.7835
  AND bbox.ymin BETWEEN 22.2069 AND 22.8045;

-- Copia sin pérdida en GeoParquet (tipos originales).
COPY places TO 'overture_places_2026-11-18.0_zona.parquet' (FORMAT PARQUET);

-- Copia GeoJSON para inspección: las columnas anidadas se serializan como JSON (receta oficial de Overture).
COPY (
  SELECT id, version, confidence, operating_status, basic_category,
         CAST(names AS JSON) AS names, CAST(taxonomy AS JSON) AS taxonomy,
         CAST(websites AS JSON) AS websites, CAST(emails AS JSON) AS emails,
         CAST(socials AS JSON) AS socials, CAST(phones AS JSON) AS phones,
         CAST(brand AS JSON) AS brand, CAST(addresses AS JSON) AS addresses,
         CAST(sources AS JSON) AS sources, CAST(bbox AS JSON) AS bbox,
         geometry
  FROM places
) TO 'overture_places_2026-11-18.0_zona.geojson' WITH (FORMAT GDAL, DRIVER 'GeoJSON', SRS 'EPSG:4326');

SELECT count(*) AS registros, min(bbox.xmin), max(bbox.xmin), min(bbox.ymin), max(bbox.ymin) FROM places;
