-- Prepara intermedios para el normalizador (solo lectura de data/raw/).
-- DuckDB se usa porque es la única herramienta disponible que lee shapefile,
-- transforma EPSG:6372 -> EPSG:4326 y lee Parquet sin instalar dependencias.
-- Ejecutar desde la raíz del proyecto: duckdb -no-agent -c ".read scripts/normalizar/preparar.sql"
INSTALL spatial;
LOAD spatial;
-- Orden lon/lat en la salida de ST_Transform.
SET geometry_always_xy = true;

-- Municipios de la zona (Marco Geoestadístico 2026, LCC ITRF2008) en WGS84.
COPY (
  SELECT CVE_MUN AS cve_mun, NOMGEO AS nombre,
         ST_AsGeoJSON(ST_Transform(geom, 'EPSG:6372', 'EPSG:4326')) AS geojson
  FROM ST_Read('data/raw/geo/mg_2026_ei2025/28_tamaulipas/conjunto_de_datos/28mun.shp',
               open_options = ['ENCODING=ISO-8859-1'])
  WHERE CVE_MUN IN ('003', '009', '038')
  ORDER BY CVE_MUN
) TO 'data/normalized/_intermedio/municipios_4326.ndjson' (FORMAT json);

-- Resto de municipios de Tamaulipas: la tolerancia costera no puede asignar puntos que caen en ellos.
COPY (
  SELECT CVE_MUN AS cve_mun, NOMGEO AS nombre,
         ST_AsGeoJSON(ST_Transform(geom, 'EPSG:6372', 'EPSG:4326')) AS geojson
  FROM ST_Read('data/raw/geo/mg_2026_ei2025/28_tamaulipas/conjunto_de_datos/28mun.shp',
               open_options = ['ENCODING=ISO-8859-1'])
  WHERE CVE_MUN NOT IN ('003', '009', '038')
  ORDER BY CVE_MUN
) TO 'data/normalized/_intermedio/municipios_vecinos_4326.ndjson' (FORMAT json);

-- Overture Places 2026-11-18.0: bbox de la zona + franja este, sin correos.
COPY (
  SELECT archivo, id, ST_X(geometry) AS lon, ST_Y(geometry) AS lat, confidence,
         websites, socials, phones,
         brand.names.primary AS brand_nombre, brand.wikidata AS brand_wikidata,
         addresses, names.primary AS nombre, sources, operating_status, basic_category,
         taxonomy, version
  FROM (
    SELECT 'zona' AS archivo, * FROM 'data/raw/overture/overture_places_2026-11-18.0_zona.parquet'
    UNION ALL
    SELECT 'franja_este' AS archivo, * FROM 'data/raw/overture/overture_places_2026-11-18.0_franja_este.parquet'
  )
  ORDER BY id
) TO 'data/normalized/_intermedio/overture_2026-11-18.0.ndjson' (FORMAT json);
