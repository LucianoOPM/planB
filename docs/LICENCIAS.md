# Licencias y atribución de los datos

Verificado el 2026-12-05 en las páginas oficiales enlazadas. Las mismas condiciones están en la tabla `data_sources` (migración `drizzle/*_seed-reference-data`). No es asesoría legal.

**Estado actual:** el catálogo solo se importa a una base de datos local de desarrollo. No se publica ni se distribuye. Las obligaciones de la última columna deben cumplirse **antes** de publicar o distribuir datos o productos derivados.

| Fuente | Licencia | Uso local (importación) | Antes de publicar o distribuir |
|---|---|---|---|
| DENUE (INEGI) | [Términos de Libre Uso de la Información del INEGI](https://www.inegi.org.mx/inegi/terminos.html) | Permitido, incluso comercial | Citar «Fuente: INEGI, …» con producto y fecha; conservar metadatos; informar que los datos fueron transformados y que INEGI no los respalda. |
| SIC (Secretaría de Cultura) | [Uso de los datos del SIC](https://sic.cultura.gob.mx/datos.php): uso libre, incluso comercial, citando la fuente | Permitido | Citar el conjunto, «Sistema de Información Cultural/Secretaría de Cultura» y la fecha de consulta. |
| Overture Places | Sin licencia de tema: cada registro conserva la de sus datasets ([atribución de Overture](https://docs.overturemaps.org/attribution/)); Places no incluye datos de OpenStreetMap | Permitido | Por dataset (ver abajo). Citar a Overture es opcional. |
| · Meta, Microsoft, Uberall, OpenTravel | [CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/) | Permitido | Al compartir los **datos**, incluir el texto de la licencia. Sin obligaciones sobre los resultados. Overture pide acreditar al proveedor. |
| · Foursquare (43 registros) | [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) | Permitido | Incluir copia de la licencia, indicar los cambios y conservar el [NOTICE de Foursquare](https://opensource.foursquare.com/places-notice-txt/) (en archivos planos, el NOTICE.txt; en APIs, en la documentación). |
| · AllThePlaces (11 registros) | [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Permitido | Ninguna obligatoria. |
| OpenStreetMap | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Permitido (el uso interno no es uso público) | Mostrar «© OpenStreetMap contributors» con enlace a <https://www.openstreetmap.org/copyright> e indicar ODbL. El uso público de una base derivada exige ODbL y ofrecer la base o sus cambios; las obras producidas requieren aviso. |

## Separación de OSM

OSM está en su propia tabla (`osm_places`), sin claves hacia el catálogo principal y sin fusión con otras fuentes ([ROADMAP R7](ROADMAP.md)). La ODbL no menciona tablas: que esta separación cuente como base independiente (y no derivada) depende de cómo se usen y combinen los datos al publicar. **Revisión legal pendiente antes de publicar [?].**

## Pendientes antes de publicar [?]

- Incluir en la distribución los textos de CDLA-Permissive-2.0 y Apache-2.0 y el NOTICE de Foursquare (no se descargaron: solo se exigen al distribuir).
- Definir dónde se muestran las atribuciones en la interfaz.
- La tabla de proveedores de Places de Overture se leyó resumida y no literalmente; confirmarla en la página oficial.
