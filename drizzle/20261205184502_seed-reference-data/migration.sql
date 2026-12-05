-- Datos de referencia fijos del proyecto: proveedores (licencia y atribución), municipios y categorías.
-- Idempotente: inserta en una base nueva y actualiza en una existente. Edición y fecha de consulta de cada
-- proveedor no están aquí: las escribe el importador (scripts/db/importar.ts) según los archivos importados.
-- Para cambiar este vocabulario, crear una migración nueva; no editar esta una vez aplicada.

insert into "data_sources" ("id", "name", "license", "license_url", "attribution", "notes") values
('denue', 'INEGI · Directorio Estadístico Nacional de Unidades Económicas (DENUE)', 'Términos de Libre Uso de la Información del INEGI', 'https://www.inegi.org.mx/inegi/terminos.html', 'Fuente: INEGI, Directorio Estadístico Nacional de Unidades Económicas (DENUE) 11/2026. Datos transformados; sin respaldo del INEGI.', 'Uso libre, incluso comercial. Citar a INEGI con producto y fecha, conservar metadatos e informar que los datos fueron transformados sin respaldo del INEGI.'),
  ('overture', 'Overture Maps Foundation · Places', 'Por registro: CDLA-Permissive-2.0; Apache-2.0 (Foursquare); CC0-1.0 (AllThePlaces)', 'https://docs.overturemaps.org/attribution/', '© Overture Maps Foundation; datos de los proveedores de cada registro (place_sources.overture_datasets).', 'Sin datos de OpenStreetMap en Places. Al compartir datos: texto de CDLA-Permissive-2.0 (https://cdla.dev/permissive-2-0/); para Foursquare, copia de Apache-2.0, aviso de cambios y NOTICE (https://opensource.foursquare.com/places-notice-txt/). CC0 no exige atribución.'),
  ('sic', 'Secretaría de Cultura · Sistema de Información Cultural (SIC)', 'Uso de los datos del SIC: uso libre, incluso comercial, citando la fuente', 'https://sic.cultura.gob.mx/datos.php', 'Fuente: Sistema de Información Cultural, Secretaría de Cultura', 'Citar el conjunto de datos, «Sistema de Información Cultural/Secretaría de Cultura» y la fecha de consulta.'),
  ('osm', 'OpenStreetMap', 'ODbL 1.0', 'https://opendatacommons.org/licenses/odbl/1-0/', '© OpenStreetMap contributors (ODbL) · https://www.openstreetmap.org/copyright', 'Catálogo aparte (osm_places), sin fusión con otras fuentes. El uso público de una base derivada exige ODbL y ofrecer la base o sus cambios; la separación en tablas no garantiza por sí sola el cumplimiento.')
on conflict ("id") do update set
  "name" = excluded."name", "license" = excluded."license", "license_url" = excluded."license_url",
  "attribution" = excluded."attribution", "notes" = excluded."notes";
--> statement-breakpoint

-- Marco Geoestadístico INEGI, Tamaulipas (28).
insert into "municipalities" ("code", "name") values
  ('003', 'Altamira'),
  ('009', 'Ciudad Madero'),
  ('038', 'Tampico')
on conflict ("code") do update set "name" = excluded."name";
--> statement-breakpoint

-- Vocabulario de docs/ARQUITECTURA.md §3.1 (SUBCATEGORIAS de scripts/normalizar/catalogo.ts).
insert into "categories" ("category", "subcategory", "interests", "activity", "default_status") values
  ('comida', 'restaurante', array['comer']::text[], 'comer', 'recomendable'),
  ('comida', 'mariscos', array['comer']::text[], 'comer', 'recomendable'),
  ('comida', 'tacos_antojitos', array['comer']::text[], 'comer', 'recomendable'),
  ('comida', 'comida_rapida', array['comer']::text[], 'comer', 'recomendable'),
  ('comida', 'otros_alimentos', array['comer']::text[], 'comer', 'contextual'),
  ('cafe_postres', 'cafeteria_neveria', array['comer', 'relajarse']::text[], 'tomar_cafe_o_postre', 'recomendable'),
  ('cafe_postres', 'heladeria', array['comer', 'relajarse']::text[], 'tomar_cafe_o_postre', 'recomendable'),
  ('cafe_postres', 'panaderia', array['comer']::text[], 'comprar_para_llevar', 'contextual'),
  ('cafe_postres', 'dulceria', array['comer']::text[], 'comprar_para_llevar', 'contextual'),
  ('cafe_postres', 'jugos', array['comer']::text[], 'comprar_para_llevar', 'contextual'),
  ('vida_nocturna', 'bar', array['noche', 'divertirse']::text[], 'tomar_algo', 'recomendable'),
  ('vida_nocturna', 'antro', array['noche', 'divertirse']::text[], 'bailar', 'recomendable'),
  ('cultura', 'museo', array['arte_cultura', 'conocer_ciudad']::text[], 'visitar_exposicion', 'recomendable'),
  ('cultura', 'galeria', array['arte_cultura', 'conocer_ciudad']::text[], 'visitar_exposicion', 'recomendable'),
  ('cultura', 'centro_cultural', array['arte_cultura', 'conocer_ciudad']::text[], 'visitar_exposicion', 'recomendable'),
  ('cultura', 'teatro', array['arte_cultura', 'eventos']::text[], 'ver_funcion', 'contextual'),
  ('cultura', 'recinto_espectaculos', array['arte_cultura', 'eventos']::text[], 'ver_funcion', 'contextual'),
  ('cultura', 'auditorio', array['arte_cultura', 'eventos']::text[], 'ver_funcion', 'contextual'),
  ('cultura', 'biblioteca', array['arte_cultura', 'relajarse']::text[], 'leer', 'contextual'),
  ('entretenimiento', 'cine', array['divertirse']::text[], 'ver_pelicula', 'recomendable'),
  ('entretenimiento', 'boliche', array['divertirse']::text[], 'jugar', 'recomendable'),
  ('entretenimiento', 'billar', array['divertirse']::text[], 'jugar', 'recomendable'),
  ('entretenimiento', 'parque_diversiones', array['divertirse']::text[], 'visitar', 'recomendable'),
  ('entretenimiento', 'zoologico', array['divertirse']::text[], 'visitar', 'recomendable'),
  ('entretenimiento', 'arcade', array['divertirse']::text[], 'jugar', 'contextual'),
  ('entretenimiento', 'otros', array['divertirse']::text[], null, 'pendiente'),
  ('entretenimiento', 'salon_eventos', array['eventos']::text[], null, 'pendiente'),
  ('deporte', 'gimnasio', array['deporte']::text[], 'ejercitarse', 'contextual'),
  ('deporte', 'clases', array['deporte']::text[], 'ejercitarse', 'contextual'),
  ('deporte', 'club_deportivo', array['deporte']::text[], 'ejercitarse', 'contextual'),
  ('deporte', 'instalacion_deportiva', array['deporte']::text[], 'ejercitarse', 'contextual'),
  ('deporte', 'estadio', array['deporte', 'eventos']::text[], 'asistir_a_partido', 'contextual'),
  ('aire_libre', 'parque', array['aire_libre', 'relajarse', 'conocer_ciudad']::text[], 'pasear', 'recomendable'),
  ('aire_libre', 'plaza', array['aire_libre', 'relajarse', 'conocer_ciudad']::text[], 'pasear', 'recomendable'),
  ('aire_libre', 'playa', array['aire_libre', 'relajarse', 'conocer_ciudad']::text[], 'pasear', 'recomendable'),
  ('aire_libre', 'malecon', array['aire_libre', 'relajarse', 'conocer_ciudad']::text[], 'pasear', 'recomendable'),
  ('aire_libre', 'area_natural', array['aire_libre', 'relajarse', 'conocer_ciudad']::text[], 'pasear', 'recomendable'),
  ('aire_libre', 'marina_muelle', array['aire_libre', 'relajarse', 'conocer_ciudad']::text[], 'pasear', 'recomendable'),
  ('patrimonio', 'monumento', array['conocer_ciudad', 'arte_cultura']::text[], 'visitar', 'recomendable'),
  ('patrimonio', 'sitio_historico', array['conocer_ciudad', 'arte_cultura']::text[], 'visitar', 'recomendable'),
  ('patrimonio', 'zona_arqueologica', array['conocer_ciudad', 'arte_cultura']::text[], 'visitar', 'recomendable'),
  ('patrimonio', 'templo', array['conocer_ciudad', 'arte_cultura']::text[], 'visitar', 'pendiente'),
  ('compras', 'centro_comercial', array['compras', 'conocer_ciudad']::text[], 'recorrer', 'recomendable'),
  ('compras', 'mercado', array['compras', 'conocer_ciudad']::text[], 'recorrer', 'recomendable'),
  ('compras', 'tienda_departamental', array['compras']::text[], 'comprar', 'contextual'),
  ('compras', 'libreria', array['compras', 'arte_cultura']::text[], 'comprar', 'contextual'),
  ('compras', 'artesanias_arte', array['compras', 'arte_cultura']::text[], 'comprar', 'contextual'),
  ('bienestar', 'spa', array['relajarse']::text[], 'relajarse', 'pendiente')
on conflict ("category", "subcategory") do update set
  "interests" = excluded."interests", "activity" = excluded."activity", "default_status" = excluded."default_status";
