# Licencias y atribución de los datos

Verificado el 2026-12-05 en las páginas oficiales enlazadas. Las mismas condiciones están en la tabla `data_sources` (migración `drizzle/*_seed-reference-data`). No es asesoría legal.

**Estado actual:** el repositorio es público. Contiene código y documentación, pero no los archivos de datos (`data/` y `research/samples/` no se versionan; solo sus sumas SHA-256). Sí incluye extractos pequeños de datos de terceros, con su atribución en [Datos de terceros en este repositorio](#datos-de-terceros-en-este-repositorio). El catálogo completo solo se importa a una base local de desarrollo; las obligaciones de la última columna se cumplen **antes** de publicar o distribuir el catálogo o productos derivados.

| Fuente | Licencia | Uso local (importación) | Antes de publicar o distribuir |
|---|---|---|---|
| DENUE (INEGI) | [Términos de Libre Uso de la Información del INEGI](https://www.inegi.org.mx/inegi/terminos.html) | Permitido, incluso comercial | Citar «Fuente: INEGI, …» con producto y fecha; conservar metadatos; informar que los datos fueron transformados y que INEGI no los respalda. |
| SIC (Secretaría de Cultura) | [Uso de los datos del SIC](https://sic.cultura.gob.mx/datos.php): uso libre, incluso comercial, citando la fuente | Permitido | Citar el conjunto, «Sistema de Información Cultural/Secretaría de Cultura» y la fecha de consulta. Incluye las fichas de las que se importaron 25 horarios y 7 precios (`opening_hours` y `prices`, con la URL y la fecha de modificación de cada ficha). |
| All The Places (horarios de cadenas, como fuente propia del enriquecimiento) | [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Permitido: 16 horarios de sucursales asociadas con registros del catálogo; no es una fuente de lugares | Ninguna obligatoria; se cita por transparencia (`data_sources.attribution`). |
| Overture Places | Sin licencia de tema: cada registro conserva la de sus datasets ([atribución de Overture](https://docs.overturemaps.org/attribution/)); Places no incluye datos de OpenStreetMap | Permitido | Por dataset (ver abajo). Citar a Overture es opcional. |
| · Meta, Microsoft, Uberall, OpenTravel | [CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/) | Permitido | Al compartir los **datos**, incluir el texto de la licencia. Sin obligaciones sobre los resultados. Overture pide acreditar al proveedor. |
| · Foursquare (41 registros del catálogo; 43 en los datos normalizados, de los que 2 se excluyen por ser hospedaje) | [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) | Permitido | Incluir copia de la licencia, indicar los cambios y conservar el [NOTICE de Foursquare](https://opensource.foursquare.com/places-notice-txt/) (en archivos planos, el NOTICE.txt; en APIs, en la documentación). |
| · AllThePlaces (11 registros) | [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Permitido | Ninguna obligatoria. |
| OpenStreetMap | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Permitido (el uso interno no es uso público) | Mostrar «© OpenStreetMap contributors» con enlace a <https://www.openstreetmap.org/copyright> e indicar ODbL. Alcanza al horario OSM importado (1 en `opening_hours`, asociado a `osm_places`). El uso público de una base derivada exige ODbL y ofrecer la base o sus cambios; las obras producidas requieren aviso. |
| OpenFreeMap (teselas y estilo del mapa), con MapLibre GL JS | Servicio gratuito sin SLA ([términos](https://openfreemap.org/tos/), revisados el 2026-12-09); código y estilos MIT; MapLibre GL JS BSD-3-Clause; esquema OpenMapTiles (código BSD-3-Clause, diseño CC BY 4.0); datos © OpenStreetMap contributors (ODbL 1.0) | Permitido desde el navegador; no se descarga nada del servicio de forma automatizada | Mostrar «OpenFreeMap © OpenMapTiles Data from OpenStreetMap», que añade la biblioteca; solo se cambió su contraste. Revisión legal en F9. |

## Datos de terceros en este repositorio

Revisión del 2026-12-05, sobre los archivos versionados y todo el historial de Git. Son extractos pequeños, usados para corregir el catálogo y documentar la investigación; el repositorio no contiene ningún conjunto de datos completo.

| Contenido | Archivos | Origen |
|---|---|---|
| IDs y nombres de 109 registros de origen (33 DENUE, 13 SIC, 58 Overture, 5 OSM) | `scripts/consolidar/excepciones.ts`, `docs/VIABILIDAD.md`, `docs/ARQUITECTURA.md`, `docs/ROADMAP.md`, `research/enriquecimiento/*.ts` | DENUE, SIC, Overture (todos de Meta o Microsoft, CDLA-Permissive-2.0; ninguno de Foursquare) y OSM |
| Horarios y precios publicados de museos (fichas del SIC) | `research/enriquecimiento/recreativos.ts`, `docs/VIABILIDAD.md` §11.2–§11.3 | SIC |
| Precios y horarios publicados de Turibus, Altama City Center y MATT | `research/enriquecimiento/recreativos.ts`, `docs/VIABILIDAD.md` §11.2–§11.3 | Sitios oficiales de cada lugar, con su URL; sin licencia declarada. Solo datos factuales |
| 16 eventos de la cartelera de diciembre del Espacio Cultural Metropolitano (título, fecha, hora, recinto, precio si se publica) | `research/enriquecimiento/eventos_curados.ts` | Cartelera publicada por el recinto (enlace oficial en el archivo); sin licencia declarada. Solo datos factuales transcritos, sin imágenes ni textos de la cartelera |
| Consumo de referencia calculado para 6 establecimientos | `docs/VIABILIDAD.md` §11.4 | Cálculo propio a partir de menús publicados; no se versiona ningún menú ni lista de platillos |
| Conteos de horarios de cadenas | `docs/VIABILIDAD.md` §11 | All The Places (CC0-1.0); no se versiona ningún dato suyo |
| Límites de Tampico, Ciudad Madero y Altamira, reproyectados a WGS84, y la línea de costa derivada de ellos (añadido el 2026-12-06) | `src/features/plan/dominio/municipios.json` | INEGI, Marco Geoestadístico (Términos de Libre Uso, según los metadatos del producto) |

El enriquecimiento normalizado (`data/enrichment/`) y las cachés de la investigación (`research/samples/`) no se versionan. Las pruebas (`tests/`) usan solo datos sintéticos. El texto de las licencias y la información de los proveedores pertenecen a sus autores; este repositorio no les aplica ninguna licencia propia.

### Atribución

- Fuente: INEGI, Directorio Estadístico Nacional de Unidades Económicas (DENUE), edición 11/2026, consultada el 2026-12-05. Datos transformados (normalizados, deduplicados y clasificados); el INEGI no respalda este proyecto ni sus resultados. [Términos de Libre Uso de la Información del INEGI](https://www.inegi.org.mx/inegi/terminos.html).
- Fuente: INEGI, Marco Geoestadístico, Encuesta Intercensal 2025 (edición 2026), Tamaulipas, consultado el 2026-12-05. Datos transformados (reproyectados, recortados a tres municipios y redondeados); el INEGI no respalda este proyecto y advierte que este producto no es fuente oficial de la división político-administrativa. [Términos de Libre Uso de la Información del INEGI](https://www.inegi.org.mx/inegi/terminos.html).
- Fuente: Sistema de Información Cultural, Secretaría de Cultura (directorios de Tamaulipas y fichas de los lugares), consultado el 2026-12-05. [Uso de los datos del SIC](https://sic.cultura.gob.mx/datos.php).
- © OpenStreetMap contributors, disponible bajo la [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/); <https://www.openstreetmap.org/copyright>. Extracto de la consulta Overpass del 2026-12-05.
- Overture Maps Foundation, Places, versión 2026-11-18.0; datos de Meta y Microsoft bajo la [Community Data License Agreement – Permissive 2.0](https://cdla.dev/permissive-2-0/). El texto completo de la licencia se incluye en [licencias/CDLA-Permissive-2.0.txt](licencias/CDLA-Permissive-2.0.txt), como exige su §2.1 al compartir datos.
- All The Places (CC0-1.0): sin obligaciones; se menciona como fuente de la investigación.

- Mapa: OpenFreeMap © OpenMapTiles, datos de © OpenStreetMap contributors ([ODbL](https://opendatacommons.org/licenses/odbl/1-0/)), con MapLibre GL JS (BSD-3-Clause). El texto va dentro del mapa y «Acerca de los datos» lo repite.

## Separación de OSM

OSM está en sus propias tablas (`osm_places` y `osm_place_activities`; su atribución oficial y la aclaración de capa separada, en `data_sources`), sin claves hacia el catálogo principal y sin fusión con otras fuentes ([ROADMAP R7](ROADMAP.md)). La ODbL no menciona tablas: que esta separación cuente como base independiente (y no derivada) depende de cómo se usen y combinen los datos al publicar. **Revisión legal pendiente antes de publicar [?].**

## Pendientes antes de publicar [?]

- Mapa (F6.6): no se leyeron `openstreetmap.org/copyright` ni los textos completos de las licencias de los estilos de OpenFreeMap (solo los encabezados), y sus términos pueden cambiar o el servicio retirarse sin aviso. Confirmarlos antes de publicar ([evaluación F6.6.1](EVALUACION-MAPAS-F6.6.1.md#3-condiciones-de-uso-licencias-y-atribuciones)).

- Al distribuir el catálogo o datos derivados: incluir el texto de CDLA-Permissive-2.0 (ya en [licencias/](licencias/CDLA-Permissive-2.0.txt)) y, si hay registros de Foursquare, el de Apache-2.0 y el NOTICE de Foursquare (el repositorio no contiene ninguno).
- Revisar las atribuciones que muestra la interfaz (F6.5): una línea al pie de resultados y detalle con las fuentes de lo mostrado, y la página «Acerca de los datos», que lee `data_sources` y cubre todas las fuentes del catálogo. El prefijo de `ref` no basta para atribuir cada campo (hay lugares con ancla en DENUE cuyo nombre viene de Overture o del SIC, `place_field_sources`). La página declara como pendiente de confirmar la publicación de OSM junto a las demás fuentes, los textos y avisos de Overture y la atribución de cada uno de sus proveedores.
- La tabla de proveedores de Places de Overture se leyó resumida y no literalmente; confirmarla en la página oficial.
