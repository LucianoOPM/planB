# Viabilidad de fuentes de datos (fase 0)

> **Registro histórico de investigación.** Describe lo evaluado antes de la planificación del MVP; **no define el producto**. Donde mencione IA, rutas externas, eventos dentro de los planes o `shared_plans`, vigen las decisiones del 2026-12-06 de [PRODUCTO.md](PRODUCTO.md), [ARQUITECTURA.md](ARQUITECTURA.md) y [ROADMAP.md §4](ROADMAP.md#4-inconsistencias-detectadas-en-proyectomd): esas integraciones quedaron fuera del MVP inicial y los planes compartidos no se almacenan.
>
> **Estado (2026-12-05):** pasos 1 (revisión documental), 2 (descarga de datos base) y 3 (normalización, deduplicación y consolidación de lugares) completados. Paso 4 (adquisición experimental de precios, horarios y eventos): cerrado y aprobado; resultados en [§11](#11-adquisición-experimental-de-precios-horarios-y-eventos-2026-12-05), con los criterios de [PROYECTO.md §6–§7](../PROYECTO.md#62-precios). Lo que no se ha medido figura como *hipótesis* o «no verificado». No es asesoría legal; las conclusiones sobre términos requieren revisión jurídica antes del lanzamiento.

Base: [PROYECTO.md §7](../PROYECTO.md#7-datos-estrategia-y-fase-de-viabilidad).

## 1. Pregunta

¿Podemos construir y mantener un catálogo regional suficientemente confiable mediante procesos **mayoritariamente automatizados**? La captura manual solo se usa en fase 0 como referencia y en operación como mecanismo auxiliar. «Suficiente» se mide por la capacidad de generar planes útiles con alternativas, no por cobertura exhaustiva ni por el porcentaje de campos completos; el enriquecimiento es progresivo ([PROYECTO.md §7](../PROYECTO.md#7-datos-estrategia-y-fase-de-viabilidad)).

Orden de preferencia de mecanismos (actualizado el 2026-12-05): 1) bases abiertas descargables, 2) APIs gratuitas compatibles, 3) scraping ligero de fuentes públicas oficiales cuya reutilización esté permitida (JSON-LD, JSON o HTML antes que navegadores automatizados), 4) IA con búsqueda web y extracción estructurada, solo si se justifica. Sin convenios comerciales ni contacto con establecimientos.

## 2. Zona y objetivos de investigación

Zona: **una sola zona metropolitana** (un plan puede combinar municipios).

| Municipio | Clave INEGI | Verificación |
|---|---|---|
| Altamira | 28003 | Catálogo Único INEGI, `https://gaia.inegi.org.mx/wscatgeo/v2/mgem/28` (2026-12-03) |
| Ciudad Madero | 28009 | Ídem |
| Tampico | 28038 | Ídem |

Objetivos orientativos (no son condiciones rígidas; no se inventan datos ni planes para cumplirlos):

| Objetivo | Valor |
|---|---|
| Establecimientos gastronómicos o recreativos potencialmente útiles | ≥ 100 |
| Espacios públicos, turísticos o culturales | ≥ 20 |
| Eventos en los próximos 30 días (cuando exista oferta) | ≥ 10 |
| Alternativas válidas por consulta (cuando la oferta lo permita) | 3–6 |
| Presupuestos | $0, $200, $500, $1,000, $2,000 MXN |
| Grupos | 1, 2, 4 personas |
| Duraciones | 2 h, 5 h, sin límite configurado |

Criterios de evaluación: cobertura, actualidad, confiabilidad y utilidad real.

## 3. Resultados del paso 1: fichas por proveedor

Fecha de consulta de todas las fichas: **2026-12-03**. Los precios están en USD tal como los publica cada proveedor.

### 3.1 Establecimientos y lugares

#### INEGI DENUE
- **Docs:** [API](https://www.inegi.org.mx/servicios/api_denue.html) · [Descarga masiva](https://www.inegi.org.mx/app/descarga/?ti=6) · [Términos de libre uso](https://www.inegi.org.mx/inegi/terminos.html) · [Token](https://www.inegi.org.mx/app/desarrolladores/generatoken/Usuarios/token_Verify)
- **Cobertura:** nacional, filtrable por entidad, municipio y clase SCIAN (métodos `BuscarAreaAct`, `BuscarAreaActEstr`, `Cuantificar`).
- **Datos:** nombre, razón social, clase SCIAN, estrato de personal, dirección, teléfono, correo, web, latitud/longitud, fecha de alta. **Sin horarios ni precios** (confirmado en la lista de campos).
- **Actualidad:** edición vigente y frecuencia no verificadas. `Fecha_Alta` permite estimar antigüedad.
- **Licencia:** libre uso, incluida la explotación comercial y la redistribución. Atribución obligatoria («Fuente: INEGI, <producto>») e indicar que hubo transformación sin sugerir respaldo del INEGI.
- **Límites:** no publicados en la página. **Autenticación:** token por correo electrónico; gratuidad no declarada explícitamente.
- **Descarga masiva:** se ofrece mediante un ejecutable de Windows; no se encontró un patrón de URL CSV por estado.
- **Utilidad MVP:** alta como base de establecimientos (restaurantes, cafés, bares, esparcimiento). No sirve para presupuestar ni para horarios.

#### Sistema de Información Cultural (SIC)
- **Docs:** [Datos abiertos](https://sic.cultura.gob.mx/datos.php) · CSV/JSON/XML directos, p. ej. `https://sic.cultura.gob.mx/opendata/d/0_museo_directorio.csv`.
- **Datos (encabezados verificados):** museos, teatros, centros culturales y auditorios con nombre, adscripción, municipio, dirección, web, redes, `gmaps_latitud`/`gmaps_longitud`, aforo (teatros), `fecha_mod`. **Sin horarios ni costos.** También hay tablas de festivales y festividades (no revisadas).
- **Licencia:** uso parcial o total, incluso comercial, «siempre y cuando su uso sea legítimo y legal»; citar SIC/Secretaría de Cultura.
- **Autenticación:** ninguna. **Utilidad MVP:** alta para espacios culturales; complementar horarios y costos.

#### OpenStreetMap
- **Docs:** [Copyright](https://www.openstreetmap.org/copyright) · [FAQ legal](https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ) · [Collective Database](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Collective_Database_Guideline_Guideline) · [Horizontal Layers](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Horizontal_Map_Layers_-_Guideline) · [Atribución](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) · [Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API) · [Geofabrik México](https://download.geofabrik.de/north-america/mexico.html)
- **Datos:** parques, playas, miradores, museos, cines, etc. Etiquetas útiles: `opening_hours` (formato estandarizado), `fee=yes/no`, `charge=<monto> <ISO4217>`. Completitud local: por medir.
- **Licencia ODbL:** si se mezclan y deduplican restaurantes de OSM con los de DENUE en una base usada públicamente, la base derivada queda sujeta a share-alike. **Sí se puede evitar** usando OSM como «capa horizontal»: tomar de OSM solo tipos de elemento que no vienen de otra fuente (p. ej. parques, playas, miradores) y no cruzarlos con datos propios.
- **Acceso:** la instancia pública de Overpass **no** se puede usar como backend de una app («against the usage policy in pretty much all cases»). Producción: extracto de Geofabrik (`mexico-latest.osm.pbf`, 620 MB, actualización diaria) filtrado localmente. Para la muestra de investigación bastan unas pocas consultas a Overpass (límite orientativo de 10,000/día).
- **Atribución:** «© OpenStreetMap contributors» con enlace a `/copyright`.
- **Utilidad MVP:** alta para espacios públicos y recreativos gratuitos (clave para presupuesto $0).

#### Foursquare OS Places (dataset abierto)
- **Docs:** [Proyecto](https://opensource.foursquare.com/os-places/) · [Esquema](https://docs.foursquare.com/data-products/docs/places-os-data-schema)
- **Datos:** nombre, coordenadas, dirección, categorías, teléfono, web, redes, `date_refreshed`, **`date_closed`**. Sin horarios, precio ni rating (son atributos Pro/Premium de pago).
- **Licencia:** Apache 2.0 según el esquema (texto completo no leído). Sin autenticación verificada para descargar.
- **Utilidad MVP:** media; puede ayudar a detectar cierres y validar DENUE. Cobertura en Tampico por medir.

#### Foursquare Places API (de pago)
- **Docs:** [Precios](https://docs.foursquare.com/developer/reference/pricing) · [Licencia PAYG](https://foursquare.com/legal/terms/apilicenseagreement/)
- **Precio:** endpoints v2: detalles y horarios $3.00/1,000 llamadas; resto $1.00/1,000. Precios de la API nueva y cuota gratuita: no verificados.
- **Restricciones:** sin obras derivadas, sin redistribución masiva, sin extraer «all or substantially all» los datos de una zona; atribución «Powered by Foursquare». Plazos de caché: no verificados.
- **Utilidad MVP:** baja-media; prohíbe precisamente construir un catálogo regional completo.

#### Google Places API (New)
- **Docs:** [Precios](https://developers.google.com/maps/billing-and-pricing/pricing) · [Campos y SKU](https://developers.google.com/maps/documentation/places/web-service/data-fields) · [Políticas](https://developers.google.com/maps/documentation/places/web-service/policies)
- **Datos:** horarios, `priceLevel`, `priceRange`, rating. Todos están en el SKU **Enterprise**.
- **Precio Enterprise (0–100k/mes):** Place Details $20.00 por 1,000; Text Search y Nearby Search $35.00 por 1,000; 1,000 gratis/mes por SKU.
- **Almacenamiento:** `place_id` indefinidamente; lat/lng máximo 30 días; **nombres, direcciones, horarios y precios no se pueden copiar a la base propia**: hay que pedirlos en vivo.
- **Pendiente:** no se pudieron leer los Service Specific Terms (la página no devolvió contenido), así que no está verificado si se puede mostrar sobre un mapa que no sea de Google. Requiere facturación habilitada.
- **Utilidad MVP:** solo como enriquecimiento en vivo, sin catálogo. Costo alto a gran volumen (§5). No recomendado de inicio.

### 3.2 Eventos

#### Ticketmaster Discovery API v2
- **Docs:** [API](https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2/) · [Primeros pasos](https://developer.ticketmaster.com/products-and-docs/apis/getting-started/) · [Términos](https://developer.ticketmaster.com/support/terms-of-use/) · [FAQ](https://developer.ticketmaster.com/support/faq/)
- **Cobertura:** México incluido; búsqueda por `countryCode`, `latlong`/`geoPoint`, fechas. Cobertura en Tampico: **por medir**.
- **Datos:** fechas, recinto con coordenadas, estado (`onsale`, `offsale`, `canceled`, `postponed`, `rescheduled`); `priceRanges` por verificar en una respuesta real.
- **Límites:** 5,000 llamadas/día; 5 por segundo (la FAQ dice 2/s, por confirmar). Sin costo publicado. **Clave:** gratuita mediante registro.
- **Restricciones:** caché solo por «reasonable periods»; retirar contenido en 24 h si se solicita; **prohíbe obtener ingresos del uso de la API** salvo excepciones. Esto afecta a una futura monetización y requiere revisión legal.
- **Utilidad MVP:** alta para conciertos y espectáculos grandes, si hay cobertura local.

#### JamBase
- **Docs:** [Precios](https://data.jambase.com/pricing) · [Términos](https://data.jambase.com/legal/developer-terms)
- **Precio:** Developer $0 (1,000 llamadas/mes, **no comercial**); Startup $500/mes; Pro $1,500/mes.
- **Almacenamiento:** permitido mientras la cuenta esté activa; borrar en 30 días al terminar. Atribución obligatoria.
- **Cobertura en México:** no verificada. **Utilidad MVP:** incierta; el plan Developer gratuito basta para medir la cobertura en fase 0.

#### Otros proveedores de eventos
| Fuente | Resultado | Utilidad |
|---|---|---|
| [Eventbrite](https://www.eventbrite.com/platform/api) | Búsqueda pública cerrada desde el 12/12/2019 | Nula |
| [PredictHQ](https://www.predicthq.com/pricing) | Precio bajo contacto comercial; cobertura en México y almacenamiento no verificados | Por evaluar solo si faltan eventos |
| [Bandsintown](https://help.artists.bandsintown.com/en/articles/9186477-api-documentation) | API solo por artista, sin búsqueda por ciudad | Baja |
| [Boletia](https://boletia.com/terms-of-service) | Sin API; términos prohíben robots y almacenar contenido | Descartada |
| [eTicket](https://www.eticket.mx/terminosycondiciones) | Sin API; Tamaulipas no aparece en sus filtros | Descartada |
| Ticketmaster México / Fun Ticket | Términos inaccesibles (HTTP 403) | Usar la Discovery API global |

#### Carteleras oficiales
- La Secretaría de Cultura / ITCA publica **agendas mensuales en PDF** en `tamaulipas.gob.mx/cultura/wp-content/uploads/...` (p. ej. [agenda de octubre 2024](https://tamaulipas.gob.mx/cultura/wp-content/uploads/sites/27/2024/10/agenda-itca-octubre-1.pdf), [Viernes escénico 2026](https://www.tamaulipas.gob.mx/cultura/wp-content/uploads/sites/27/2026/01/viernesescenico.pdf)). Son candidatas para extracción con IA; la periodicidad actual y los términos del portal no están verificados.
- No se encontró una cartelera municipal oficial vigente y estructurada para Tampico, Madero o Altamira. La información aparece sobre todo en prensa y redes sociales (búsqueda del 2026-12-03).
- El dominio `cultura.tamaulipas.gob.mx` no resuelve.

### 3.3 Rutas y transporte

| Proveedor | Modos | Gratis | Precio adicional | Almacenar resultados | Fuente |
|---|---|---|---|---|---|
| OpenRouteService (hospedado) | Auto, a pie, bici, silla de ruedas; **sin transporte público** | 2,000 rutas/día, 40/min; matriz ≤ 3,500 elementos por petición | Planes no verificados (página renderizada por JS) | No verificado | [FAQ](https://giscience.github.io/openrouteservice/frequently-asked-questions), [restricciones](https://giscience.github.io/openrouteservice/hosted-api-restrictions) |
| Mapbox Directions/Matrix | Auto, a pie, bici; **sin transporte público** | 100,000/mes cada una | $2.00 por 1,000 (100k–500k) | No verificado | [Precios](https://www.mapbox.com/pricing), [perfiles](https://docs.mapbox.com/api/navigation/directions/) |
| Google Routes | Auto, a pie, transporte público (cobertura en la zona no verificada) | 10,000/mes (Essentials) | $5.00 → $4.00 → $3.00 por 1,000 | Prohibido salvo lat/lng 30 días | [Precios](https://developers.google.com/maps/billing-and-pricing/pricing), [políticas](https://developers.google.com/maps/documentation/routes/policies) |
| OSRM (autoalojado) | Auto, a pie, bici | Sin límite (BSD-2) | Costo del servidor | Libre | [project-osrm.org](http://project-osrm.org/) |
| Valhalla / ORS autoalojado | Incluyen transporte público **si existe GTFS** | — | Costo del servidor | Libre | [Valhalla](https://github.com/valhalla/valhalla), [ORS GTFS](https://giscience.github.io/openrouteservice/run-instance/data) |

- **Transporte público:** no se encontró ningún feed GTFS de la zona; [Mobility Database](https://mobilitydatabase.org/) no permitió consultarlo y [Transitland](https://www.transit.land/) devolvió 403. Conclusión provisional: mostrar solo distancia y la advertencia «sin estimación fiable de transporte público».
- La clave de ORS **no debe usarse en el cliente**: todas las llamadas desde el servidor.

### 3.4 Mapas base (Leaflet)

> Registro histórico de la investigación inicial. Decisión vigente (2026-12-09): MapLibre GL JS con OpenFreeMap, en [ARQUITECTURA §5.4](ARQUITECTURA.md#54-mapa-maplibre-gl-js-6210-y-openfreemap-c) y en la [evaluación de F6.6.1](EVALUACION-MAPAS-F6.6.1.md).

| Proveedor | Gratis | Uso comercial | Notas | Fuente |
|---|---|---|---|---|
| tile.openstreetmap.org | — | **No apto para producción** | Sin SLA; acceso revocable | [Política](https://operations.osmfoundation.org/policies/tiles/) |
| CARTO Basemaps | 1M peticiones/mes comercial | Sí | $500/mes hasta 10M; sin caché en servidor | [Términos](https://carto.com/legal/basemap-terms/) |
| Mapbox Raster Tiles | 750,000/mes | Licencia comercial por revisar | $0.25 por 1,000 adicionales | [Precios](https://www.mapbox.com/pricing) |
| Stadia Maps | 200,000 créditos | **No** en el plan gratuito | Starter $20/mes | [Precios](https://stadiamaps.com/pricing/) |
| MapTiler | 100,000 peticiones | **No** en el plan gratuito | Flex $30/mes | [Precios](https://www.maptiler.com/cloud/pricing/) |
| Protomaps (PMTiles autoalojado) | Archivo estático propio | Sí (BSD + ODbL) | Costo de alojamiento no verificado | [Docs](https://docs.protomaps.com/) |

### 3.5 IA

Dos usos independientes:

**A. Recopilación y enriquecimiento** (proceso por lotes diario o semanal, con fuente y fecha por dato):

| Proveedor | Búsqueda | Tokens (entrada / salida por MTok) | Almacenar resultados | Fuente |
|---|---|---|---|---|
| Anthropic: web search + web fetch | $10 por 1,000 búsquedas; fetch sin cargo extra | Haiku 5.5 $0.10 / $0.50 (≤ 100k tokens); Sonnet 5.5 $2 / $10; Batch −50 % | Sin prohibición en la página técnica; citar la fuente al mostrar; términos legales no revisados | [Precios](https://platform.claude.com/docs/en/about-claude/pricing), [web search](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool) |
| OpenAI: web search | $10 por 1,000 llamadas + tokens del contenido | gpt-5-nano $0.05 / $0.40; gpt-6-luna $0.10 / $0.50 | No verificado | [Precios](https://developers.openai.com/api/docs/pricing) |
| Perplexity: Agent API | web_search $2.50 por 1,000; fetch_url $0.0005 | sonar $0.25 / $2.50 | No verificado | [Precios](https://docs.perplexity.ai/getting-started/pricing) |
| Google Gemini: grounding | 5,000 gratis/mes, luego $14 por 1,000 | Flash-Lite 3.5 $0.30 / $2.50 | **Prohíbe cachear o indexar resultados** → incompatible con un catálogo | [Términos](https://aistudio.google.com/docs/terms) |
| Brave Search API | $5 por 1,000 | — | Solo con plan personalizado | [Brave](https://brave.com/search/api/) |
| Tavily / Exa | $0.008 por crédito / $4 por 1,000 | — | No verificado | [Tavily](https://tavily.com/pricing), [Exa](https://exa.ai/pricing) |

Condiciones de uso propuestas: búsqueda limitada a dominios autorizados (`allowed_domains`); salida JSON validada con Zod; cada dato con URL, fecha de consulta y extracto de evidencia; lo no verificable se descarta; nunca se consultan sitios cuyos términos prohíban el acceso automatizado (p. ej. Boletia).

**B. Combinación de planes** (por solicitud, sin búsqueda web): recibe solo IDs y datos filtrados del catálogo; el motor determinista revalida. Salida estructurada disponible en Anthropic ([structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) y OpenAI.

## 4. Comparativa de utilidad para el MVP

| Necesidad | Mejor fuente automatizada encontrada | Hueco |
|---|---|---|
| Restaurantes, cafés, bares | DENUE (+ FSQ OS para cierres) | **Precios y horarios**: sin fuente abierta almacenable |
| Espacios públicos gratuitos | OSM (capa horizontal) | Completitud local por medir |
| Cultura | SIC + OSM | Horarios y costos de entrada |
| Conciertos y espectáculos grandes | Ticketmaster | Cobertura local por medir; restricción comercial |
| Eventos locales (municipales, culturales) | Agendas PDF del ITCA + extracción con IA | Sin carteleras municipales estructuradas; mucha información solo en redes |
| Cine | — | No investigado aún (H7) |
| Precios y horarios de establecimientos | IA con búsqueda en sitios oficiales y menús publicados; Google Places en vivo como alternativa cara | Calidad por medir en el paso 4 |
| Tiempos de traslado | ORS (pruebas) → OSRM autoalojado o Mapbox | Transporte público sin fuente |

## 5. Proyección de costos mensuales (USD)

Supuestos, a validar con medición:
- 1 generación = 1 solicitud de planes, incluidas regeneraciones.
- IA de combinación: unos 4,000 tokens de entrada y 800 de salida por generación.
- Rutas: unos 20 elementos de matriz por generación (origen → candidatos + traslados entre actividades).
- Google Places en vivo: unas 10 llamadas a Place Details por generación, porque no se puede almacenar.
- Recopilación con IA: unas 1,700 búsquedas/mes (eventos diarios + revisión mensual de 500 lugares), unos 40M tokens de entrada y 1.7M de salida.
- No incluye hosting, base de datos ni dominio.

**Costos fijos (no dependen de las generaciones):**

| Concepto | Costo/mes |
|---|---|
| Sincronización DENUE, SIC, OSM (Geofabrik), FSQ OS, Ticketmaster | $0 en licencias (solo cómputo) |
| Recopilación con IA: Anthropic Haiku 5.5 + web search | ≈ $22 ($17 de búsquedas + $5 de tokens) |
| Recopilación con IA: Anthropic Sonnet 5.5 + web search | ≈ $114 |
| Recopilación con IA: Perplexity web_search (solo búsquedas) | ≈ $4 + tokens |

**Costos variables por volumen de generaciones:**

| Generaciones/mes | IA combinación Haiku 5.5 | IA combinación Sonnet 5.5 | Rutas Mapbox | Rutas Google | Rutas OSRM propio | Google Places en vivo (opcional) |
|---|---|---|---|---|---|---|
| 100 | $0.08 | $1.60 | $0 | $0 | servidor | $0 |
| 1,000 | $0.80 | $16 | $0 | $50 | servidor | $180 |
| 5,000 | $4 | $80 | $0 | $450 | servidor | $980 |
| 10,000 | $8 | $160 | $200 | $850 | servidor | $1,980 |
| 50,000 | $40 | $800 | $1,600 | $3,550 | servidor | $8,380 |

Lectura: con DENUE, SIC, OSM, Ticketmaster y Haiku 5.5 (recopilación y combinación), los proveedores cuestan ≈ $22–$62/mes de 100 a 50,000 generaciones, más rutas. Con OSRM autoalojado las rutas solo cuestan el servidor; con Mapbox son gratis hasta 5,000 generaciones y suben a $200 (10k) y $1,600 (50k). Google Places en vivo es la partida que dispara el costo y además no permite construir catálogo.

## 6. Hipótesis

| # | Hipótesis | Estado tras el paso 1 |
|---|---|---|
| H1 | DENUE no tiene precios ni horarios | **Confirmada** (lista de campos) |
| H2 | Ninguna fuente abierta almacenable aporta precios de restaurantes, bares o cafés | **Probable**: OSM solo `fee`/`charge` para atracciones; Google no es almacenable; FSQ Premium no verificado. Por medir con IA (paso 4) |
| H3 | Cobertura de Ticketmaster en la zona baja | Abierta: México sí está cubierto; la zona requiere consulta real |
| H4 | Eventos locales sobre todo en redes sociales | **Parcialmente confirmada**: no hay carteleras municipales estructuradas; existen agendas PDF del ITCA |
| H5 | Sin cálculo fiable de transporte público | **Probable**: ORS hospedado y Mapbox sin transporte público; no se halló GTFS de la zona |
| H6 | tile.openstreetmap.org no apto para producción | **Confirmada** |
| H7 | Cines sin API pública reutilizable | Abierta (no investigada en este paso) |
| H8 | La IA con búsqueda puede extraer precios y horarios con evidencia y precisión suficiente | Abierta. Ya no es condición del producto (precios híbridos, horarios opcionales, enriquecimiento progresivo); se evalúa solo si la investigación de fuentes la justifica |
| H9 | OSM como capa horizontal evita el share-alike de ODbL | Probable según las guías de OSMF; revisión legal pendiente |

## 7. Recomendación de proveedores a probar (las pruebas con clave quedan para el paso 4)

| Proveedor | Probar | Motivo | Clave |
|---|---|---|---|
| INEGI DENUE | **Sí** | Base de establecimientos; libre uso comercial | Token gratuito por correo |
| SIC | **Sí** | Espacios culturales con coordenadas | No requiere |
| OSM vía Overpass (muestra) / Geofabrik | **Sí** | Espacios públicos gratuitos | No requiere |
| Foursquare OS Places | **Sí** | Cierres y contraste con DENUE | Por verificar (posible registro) |
| Ticketmaster Discovery | **Sí** | Única API de eventos con México y almacenamiento razonable | Gratuita (registro) |
| Agendas PDF del ITCA | **Sí** | Eventos culturales oficiales | No requiere |
| Anthropic API (Haiku 5.5 / Sonnet 5.5 + web search) | **Sí** | Recopilación con evidencia (H8) y combinación de planes; citas nativas y filtro de dominios | De pago; compra mínima $5. Propuesta: tope de $20 para fase 0 |
| OpenRouteService | **Sí** | Medir tiempos auto/a pie gratis | Gratuita (registro) |
| JamBase (Developer) | Opcional | Medir cobertura en México sin costo | Gratuita, uso no comercial |
| Perplexity | Opcional | Alternativa de búsqueda más barata para comparar | De pago |
| Google Places | **No por ahora** | No permite catálogo; caro; requiere facturación | — |
| Foursquare Places API, PredictHQ, Brave, Gemini grounding | **No** | Restricciones de almacenamiento o sin valor demostrado | — |

## 8. Pendientes de verificación documental

- Términos legales de Anthropic, OpenAI y Perplexity sobre almacenar datos extraídos de resultados de búsqueda.
- Google Maps Service Specific Terms: uso sobre mapas que no son de Google (página ilegible).
- Planes de pago de ORS y términos de almacenamiento de resultados.
- Edición vigente y frecuencia de actualización del DENUE; gratuidad y límites del token.
- Si las condiciones de Ticketmaster afectan a una app gratuita y a una futura monetización.
- Términos de uso del portal `tamaulipas.gob.mx`.
- Cines (H7) y la tabla de festivales y festividades del SIC.
- Licencia completa de FSQ OS Places.

## 9. Pasos siguientes de la fase 0

2. **Descarga de datos base** (cerrada el 2026-12-05; Datos Abiertos Tamaulipas queda como fuente complementaria pendiente de descarga manual y no bloquea el avance): DENUE, SIC, OSM, Overture y Marco Geoestadístico en `data/raw/`; estado y verificación en §10.
3. Definición de categorías y campos con los criterios de [PRODUCTO.md §3.2](PRODUCTO.md#32-clasificación-del-catálogo-y-criterios-de-selección); limpieza, normalización, recorte por municipio, deduplicación y consolidación (completado el 2026-12-05).
4. Adquisición experimental de precios, horarios y eventos (cerrada y aprobada el 2026-12-05; [§11](#11-adquisición-experimental-de-precios-horarios-y-eventos-2026-12-05)): fuentes estructuradas y reutilizables primero; pruebas con claves (Ticketmaster, OpenRouteService, Anthropic, FSQ OS Places) solo si se aprueban, porque requieren crear cuentas.
5. Escenarios de presupuesto, grupo y duración (requieren el motor: fase 3).
6. Informe final y decisión de proveedores.

## 10. Datos crudos descargados (paso 2)

`data/raw/` no se versiona (`.gitignore`). Recorte por municipio y filtrado por categoría se hacen en la normalización (paso 3). Archivos originales sin modificar; verificación: no vacíos, no HTML, columnas constantes por fila.

| Fuente | Archivo | Origen | Cobertura | Fecha de descarga | Verificación |
|---|---|---|---|---|---|
| DENUE | `data/raw/denue/denue_28_csv.zip` (14 MB) y su contenido extraído en `denue_28_csv/` (CSV de 81 MB, diccionario y metadatos) | `https://www.inegi.org.mx/contenidos/masiva/denue/denue_28_csv.zip` | Tamaulipas completo, todos los sectores. Edición 11/2026 (modificada 2026-11-25) | 2026-12-05 | 149,182 registros, 43 columnas, CSV en Latin-1. Zona: Tampico 15,755 · Altamira 9,060 · Ciudad Madero 7,195 |
| SIC | `data/raw/sic/28_<tabla>_directorio.csv` y `.json` (14 tablas) + `0_festividad_directorio.csv/.json` | `https://sic.cultura.gob.mx/opendata/d/<archivo>` | Tamaulipas por tipo de espacio; festividades solo nacional | 2026-12-05 | 349 registros estatales, 59 en la zona. `28_festividad` vacío; el nacional (1,261) no tiene registros de Tamaulipas. CSV en ISO-8859-1 (sin BOM); JSON en UTF-8 |
| OSM | `data/raw/osm/osm_zona_amplia_2026-12-05.json` | Overpass API con [research/osm/zona_amplia.overpassql](../research/osm/zona_amplia.overpassql) | Los 3 municipios; gastronomía, ocio, cultura, deporte y espacios públicos | 2026-12-05 | 490 elementos, 488 únicos: 2 aparecen en Tampico y Altamira (ANP La Vega Escondida y Laguna de La Puerta). Por municipio, con duplicados: Tampico 251 · Altamira 164 · Ciudad Madero 75 |
| Overture Places | `data/raw/overture/overture_places_2026-11-18.0_zona.parquet` y `.geojson` (original) + `overture_places_2026-11-18.0_franja_este.parquet` y `.geojson` (complemento) | S3 `overturemaps-us-west-2`, versión 2026-11-18.0, con [research/overture/places_zona.sql](../research/overture/places_zona.sql) y [research/overture/places_franja_este.sql](../research/overture/places_franja_este.sql) (DuckDB) | Original: bbox de los límites OSM (x -98.3435 a -97.7835, y 22.2069 a 22.8045). Complemento: franja x > -97.7835 a -97.7729 con la misma y, para alcanzar la extensión INEGI de Ciudad Madero (-97.77295). Los demás bordes INEGI ya estaban cubiertos. Ambos incluyen bordes de municipios vecinos | 2026-12-05 | 30,948 lugares en el bbox, todas las categorías. Municipio provisional por texto de localidad (Tampico 16,229 · Ciudad Madero 8,329 · Altamira 4,432; ambiguos u otros 1,958); asignación exacta pendiente con el Marco Geoestadístico. Complemento: 11 lugares (Escolleras, faro y malecón de Playa Miramar), sin ids repetidos con el original. Total: 30,959 |
| Marco Geoestadístico (INEGI) | `data/raw/geo/mg_2026_ei2025/28_tamaulipas.zip` (71 MB) y su contenido extraído en `28_tamaulipas/` (427 MB: shapefiles, catálogos y metadatos) | `https://www.inegi.org.mx/contenidos/productos/prod_serv/contenidos/espanol/bvinegi/productos/geografia/marcogeo/794551196649/28_tamaulipas.zip` ([ficha](https://www.inegi.org.mx/app/biblioteca/ficha.html?upc=794551196649)) | Tamaulipas. Edición 2026, «Marco Geoestadístico, Encuesta Intercensal 2025» (cobertura 2025-07-31 a 2025-11-14) | 2026-12-05 | Capa `28mun.shp`: 43 municipios, EPSG:6372 (LCC ITRF2008), DBF en ISO-8859-1. Polígonos: Tampico 28038 (113.3 km²), Ciudad Madero 28009 (48.0 km²), Altamira 28003 (1,643.7 km²). El INEGI indica que no es fuente oficial de la división político-administrativa |
| Datos Abiertos Tamaulipas | `data/raw/tamaulipas/` | `https://tamaulipas.gob.mx/datosabiertos/dependencia/secretaria-de-turismo/` | Atractivos turísticos, centros de convenciones, experiencias Conoce Tam | Pendiente (descarga manual del usuario) | Pendiente. El portal bloquea descargas automatizadas (protección anti-bots) |

Notas de la preparación (2026-12-03):
- `denue_28_csv.zip` respondió como ZIP válido (14,637,360 bytes). El archivo nacional por sector `denue_00_72_csv.zip` no existe con ese nombre (devuelve HTML).
- Los archivos del SIC con prefijo `28_` (no documentado en la página) contienen solo Tamaulipas; los de prefijo `0_` son nacionales.
- La consulta de Overpass encontró las relaciones de los tres municipios por `INEGI:MUNID` y un conteo previo de 111 (Tampico), 39 (Ciudad Madero) y 85 (Altamira) elementos.

## 11. Adquisición experimental de precios, horarios y eventos (2026-12-05)

Paso 4, con los criterios de [PROYECTO.md §6–§7](../PROYECTO.md#62-precios). Experimental: sin tocar PostgreSQL, importadores ni catálogo. Scripts en [research/enriquecimiento/](../research/enriquecimiento/) y resultados en `research/samples/enriquecimiento/` (no versionado). Cada resultado lleva `lugar_id`, valor original y normalizado, fuente y URL, fecha de obtención y de comprobación, unidad de cobro, tipo de precio y limitaciones. Montos en centavos enteros; horarios en sintaxis `opening_hours`; fechas en `America/Monterrey`. **Real** = leído en la fuente; **propuesta** = cálculo o criterio pendiente de aprobación.

### 11.1 Fuentes evaluadas

| Fuente | Dato | Mecanismo | Condiciones | Resultado | Decisión |
|---|---|---|---|---|---|
| All The Places (run 2026-11-28) | Horarios de cadenas | GeoJSON por spider (descarga parcial, sin el ZIP de 3.4 GB) | CC0 | 45 spiders consultados; 1,017 elementos en la zona, 30 de giros de Plan B, 27 con horario | **Aceptada** para cadenas. Sin spiders de KFC, Little Caesars, Starbucks, Carl's Jr., Cinépolis, Subway MX, Vips, Sanborns ni Toks; un Liverpool con dirección de Cabo San Lucas |
| SIC, fichas (`ficha.php`) | Horarios y costos de cultura | HTML ligero (sección «Horarios y costos») | Uso libre citando la fuente; robots solo bloquea `/_et` | 57 fichas de la zona, 25 con horario (5 museos, 18 bibliotecas, zona arqueológica), 4 con precio | **Aceptada**. Fichas modificadas entre 2022 y 2026: verificar vigencia |
| Sitios oficiales (Altama, MATT, Turibus) | Horarios y tarifas | Revisión manual de HTML | Sin términos que lo prohíban; robots permite | Ver §11.2–§11.3 | **Aceptada** caso por caso |
| OlaClick (`*.ola.click`) y menús propios | Precios de menú | JSON-LD schema.org `Menu`, o importes en el HTML | Sin términos visibles | Ver §11.4 | **Aceptada** para muestras agregadas |
| Plick | Precios de menú | Aplicación de una sola página; su API privada no se usa | Sin términos visibles | Sin datos estáticos | Descartada (requeriría navegador o API privada) |
| Uff un Menú, Más Pedidos | Precios de menú | — | Sus términos reclaman la propiedad del contenido | No consultadas | **Descartadas** |
| Agregadores de delivery (Rappi, Uber Eats, DiDi) | Precios | — | No evaluados | No consultados | Fuera de esta etapa |
| Sitios de cadenas (KFC, McDonald's, Burger King, Domino's, Starbucks, Little Caesars, Dairy Queen, Carl's Jr.) | Precios nacionales | HTML | — | Aplicaciones de una sola página o 403/404; KFC publica promociones dentro del estado de Next.js, McDonald's 3 elementos en JSON-LD | Descartados como fuente sistemática; precios nacionales, no locales |
| Cinépolis, Cinemex, Cinebox | Precios de cine | — | — | Cinépolis 403; Cinemex y Cinebox sin precios estáticos | Descartados; precio de cine sigue desconocido |
| Recórcholis | Precios | HTML | — | No publica precios | Sin datos |
| Portales municipales con WordPress REST (Tampico, Ciudad Madero) | Eventos | `/wp-json/wp/v2/posts` | Tampico declara `Content-Signal: use=reference, ai-train=no` | 0 eventos futuros el 2026-12-05; los anuncios llegan con 0–7 días de antelación (15 comunicados con fechas posteriores a su publicación entre octubre y noviembre) | **Aceptada** como fuente diaria de baja cobertura |
| Cartelera del Espacio Cultural Metropolitano (PDF enlazado desde su linktr.ee oficial) | Eventos | PDF de imágenes; transcripción manual | Difusión pública sin licencia declarada; solo datos factuales con enlace | 16 eventos de diciembre (14 vigentes) | **Aceptada** con revisión manual (automatizarla exigiría OCR, no autorizado) |
| tamaulipas.gob.mx (cultura y datos abiertos) | Eventos y atractivos | — | Protección anti-bots (ShieldSquare); no se elude | Sin acceso | Pendiente de descarga manual |
| ITCA, INAH | Eventos, horarios | — | — | Sin respuesta / error 502 | Reintentar en otra fecha |
| México es Cultura | Eventos | — | — | Tamaulipas no aparece en su selector | Descartada |
| Ticketmaster Discovery | Eventos | API con clave | Requiere cuenta | No consultada (cuentas no autorizadas) | Pendiente de autorización |
| Prensa y blogs | Precios (tranvía, lanchas) | — | Terceros, no fuente directa | Solo referencias indirectas | Descartados |

### 11.2 Horarios (real)

- **ATP**: 25 coincidencias confiables (≤150 m y similitud ≥0.6) y 5 probables, restringidas a giros compatibles por spider. **22 horarios incorporables, 19 de lugares recomendables** (Burger King, Domino's, Dairy Queen, McDonald's y Liverpool), tras descartar un Liverpool con código postal de Cabo San Lucas; las 5 probables requieren revisión.
- **SIC**: 25 horarios completos convertidos a `opening_hours`; de lugares recomendables: 5 museos y la zona arqueológica Las Flores.
- **Sitios oficiales**: Altama City Center `Mo-Su 11:00-21:00` (restaurantes hasta 24:00); MATT `Tu-Su 10:00-18:00` (coincide con el SIC); Turibus `Tu-Su 11:00-19:00` (sin lugar en el catálogo).
- Ningún horario se asignó por categoría; lo no interpretable queda en `null`.

### 11.3 Precios específicos de recreación y cultura (real)

| Lugar | Precio publicado | Unidad y condición | Fuente |
|---|---|---|---|
| MATT | $80 general · $20 niños | persona | SIC |
| Barco Museo del Niño | $40 mayores de 12 · $20 de 3 a 12 · gratis menores de 3 | persona | SIC |
| Museo de la Cultura Huasteca | $80 general; gratuidad con credencial y domingos (condiciones sin estructurar) | persona | SIC |
| Museo de Geología | Entrada libre | persona | SIC |
| Turibus Circuito Tampico | $130 adulto · $110 adulto local · $75 niño de 3 a 11 o INAPAM · $80 por persona en grupo de 10 | persona | Sitio oficial |

Cines, boliches, billares, arcades y parques de diversiones: sin precio publicado accesible; quedan como **desconocido**, sin estimación (no hay muestra suficiente para una razonable).

### 11.4 Gastronomía: muestras y referencias por subcategoría

Extracción con límite de 10 minutos por ejecución (los sitios caídos no se reintentan): 317 URLs propias de 420 lugares gastronómicos no pendientes; 109 con error o fuera de servicio (incluidos 4 menús de OlaClick dados de baja), 16 bloqueadas por robots.txt y 40 con importes.

- **Muestras aptas (real, JSON-LD)**: 6 menús de establecimientos independientes, todos de pedido en línea salvo uno con canal no especificado. Consumo de referencia por persona calculado con la mediana de cada tipo de elemento del menú (método **propuesto**):

  | Establecimiento | Subcategoría | Canal | Consumo de referencia | Estimación |
  |---|---|---|---|---|
  | Heroes and Villains | comida_rapida | pedido en línea (OlaClick) | 1 principal + 1 bebida | $187 |
  | Ribbs Hot Dogs | comida_rapida | no especificado (menú digital) | 1 principal + 1 bebida | $147 |
  | Karuna | restaurante | pedido en línea (OlaClick) | 1 principal + 1 bebida | $175 |
  | Tacontodo | restaurante | pedido en línea (sitio propio) | 1 principal + 1 bebida | $161 |
  | Caribbean Crab | mariscos | pedido en línea (OlaClick) | 1 principal + 1 bebida | $220 |
  | Tacos Orientales Las Haciendas | tacos_antojitos | pedido en línea (OlaClick) | 1 principal + 1 bebida | $85 |

  Peccato Rosso (OlaClick) no es apta: su menú no publica bebidas. Estas cifras sirven como **estimación específica** candidata de cada establecimiento (precios de pedido en línea, que pueden diferir del consumo presencial), no como referencia de su subcategoría.
- **Muestras no aptas**: 33 páginas con importes en texto libre. La revisión mostró promociones, montos mínimos de envío, precios de catering, HTML binario mal decodificado y textos ajenos al menú (p. ej. cuotas de un grupo scout); quedan como `requiere_revision_manual` y no entran en ningún rango. Sitios de cadenas: precios nacionales o promociones, no menús locales.
- **Referencias por subcategoría**: ninguna subcategoría alcanza la muestra mínima propuesta de 5 establecimientos por canal. Por tanto **no se propone ningún rango**, y las ocho subcategorías (restaurante, tacos_antojitos, comida_rapida, mariscos, cafeteria_neveria, heladeria, bar y antro) quedan con evidencia insuficiente. Cafetería, heladería, bar y antro no tienen ninguna muestra apta. No hay muestras de consumo presencial distinguibles.
- **Para completar la evidencia** [P]: transcribir a mano menús publicados por los propios establecimientos (fotos de carta en su sitio, menús QR), con consumo presencial y delivery por separado, hasta reunir ≥5 por subcategoría y canal. Los agregadores de delivery siguen sin evaluar.

### 11.5 Eventos (real)

- Cartelera METRO de diciembre: 16 eventos, 14 vigentes al 2026-12-05 (2 finalizados el 3 de diciembre), todos con fecha y recinto enlazado al catálogo; 13 con hora; precio: 5 gratuitos publicados y el resto desconocido.
- Portales municipales: sin eventos futuros publicados el día de la medición; su antelación (0–7 días) obliga a consultarlos a diario, como ya prevé la frecuencia de 24 h.
- Ninguna fuente pública revisada publica una cartelera estructurada de la zona; la cobertura de eventos dependerá de pocas fuentes y de revisión manual. Ningún evento depende de boletaje o reservación.

### 11.6 Cobertura (real, sobre 7,284 lugares recomendables)

Solo valores incorporables (coincidencia confiable o por identificador, lugar del catálogo, dato vigente). Archivo: `cobertura/cobertura.json`, que incluye el desglose por subcategoría.

| Dato | Recomendables con el dato | Fuentes (recomendables) |
|---|---|---|
| Horario | 26 (0.36 %) | ATP 19 · SIC 6 · sitio oficial 2 (MATT coincide con el SIC) |
| Precio específico publicado | 4 (museos) | SIC 4 (Turibus no tiene lugar en el catálogo) |
| Evento vigente | 2 recintos, 14 eventos | Cartelera METRO |
| Muestra de menú apta | 8 registros (6 menús) | JSON-LD |

| Categoría | Recomendables | Horario | Precio específico | Evento | Menú |
|---|---|---|---|---|---|
| comida | 5,920 | 14 | 0 | 0 | 8 |
| cafe_postres | 707 | 5 | 0 | 0 | 0 |
| vida_nocturna | 332 | 0 | 0 | 0 | 0 |
| aire_libre | 142 | 0 | 0 | 0 | 0 |
| compras | 70 | 1 | 0 | 0 | 0 |
| entretenimiento | 56 | 0 | 0 | 0 | 0 |
| cultura | 46 | 5 | 4 | 2 | 0 |
| patrimonio | 11 | 1 | 0 | 0 | 0 |

| Municipio | Recomendables | Horario | Precio específico | Evento | Menú |
|---|---|---|---|---|---|
| Tampico | 3,660 | 20 | 3 | 2 | 6 |
| Ciudad Madero | 2,026 | 3 | 1 | 0 | 1 |
| Altamira | 1,598 | 3 | 0 | 0 | 1 |

Conclusión: el enriquecimiento automático alcanza cadenas y cultura institucional; entretenimiento, vida nocturna y aire libre no tienen horarios ni precios en fuentes accesibles. Esto confirma que el producto debe funcionar con la incertidumbre visible ([PROYECTO.md §6](../PROYECTO.md#62-precios)).

**Automatización y permisos por fuente** (`consolidado/fuentes.json`):

| Fuente | Automatizable | Permiso de reutilización |
|---|---|---|
| All The Places | Sí (GeoJSON estable) | **Confirmado** (CC0) |
| SIC, fichas | Parcial (texto libre en «Horarios y costos») | **Confirmado** (uso libre citando la fuente) |
| Menús con JSON-LD (OlaClick y sitios propios) | Sí | Sin confirmar (sin términos visibles) |
| Menús en texto libre | Parcial; requiere revisión manual | Sin confirmar |
| Sitios oficiales (Altama, MATT, Turibus) | Parcial (HTML propio de cada sitio) | Sin confirmar |
| Portales municipales (WordPress REST) | Parcial (API estable, fechas en texto libre) | Sin confirmar; Tampico declara `use=reference` |
| Cartelera METRO (PDF de imágenes) | No: manual | Sin confirmar |

### 11.7 Calidad del catálogo (reporte de la investigación)

Las correcciones se aplicaron después, en la fase 1 del enriquecimiento ([§12](#12-fase-1-calidad-del-catálogo-2026-12-05)).

[calidad.ts](../research/enriquecimiento/calidad.ts) revisa 2,558 lugares de entretenimiento, cultura, patrimonio, aire libre, centros comerciales y mercados. Las reglas por nombre requieren revisión humana.

- **146 clasificaciones dudosas**, entre ellas: «cine» con Bolsas Plásticas de Tampico, Cemex y un laboratorio universitario; «museo» con Tamales Plaza, Secretaría de Turismo y un archivo histórico; «centro_comercial» con Oxxo, HEB, ISUZU, una congeladora y Muebles Liverpool; «mercado» con Telcel; «marina_muelle» con terminales industriales (Protamsa, Termimar, Puerto Altamira); «arcade» con Pronósticos y tragamonedas (apuestas); «area_natural» con una pastelería, una capilla, albercas, ranchos y lugares nombrados en Veracruz o SLP con coordenadas en la zona; «parque_diversiones» con Six Flags México y salones de fiestas; «sitio_historico» con ~40 ejidos, fraccionamientos y torres; «monumento» con lápidas. Corrección sugerida en cada registro.
- **172 grupos de duplicados probables** (≤300 m y nombres similares): Cinépolis Altama ×4, Museo de la Ciudad ×3, Espacio Cultural Metropolitano ×3, Antigua Aduana ×2, Recórcholis ×2, Incrediboul/Increibowl, parques y playas repetidos. Algunos son falsos positivos (p. ej. «Campo Villa Hermosa 1» y «2»).
- **Sitios web ajenos**: Cine Olimpia enlazado a una nota de prensa; otro registro a un dominio sospechoso.
- 434 lugares recomendables están afectados por algún hallazgo.

### 11.8 Desviaciones de implementación (reporte, sin corregir el código)

| # | Desviación | Decisión afectada | Sugerencia [P] |
|---|---|---|---|
| D1 | El esquema no tiene dónde guardar horarios, precios, unidad de cobro, tipo de precio, cierre conocido, marca ni fecha de comprobación por dato (hallazgo F1 de [ROADMAP §5](ROADMAP.md#5-auditoría-de-alcance-2026-12-05)); ARQUITECTURA §3 ya describe referencias de precio que no existen | PROYECTO.md §6.2, §6.3, §7 | Tablas propias de enriquecimiento en la etapa que las necesite, sin tocar las del catálogo |
| D2 | `db:import --reconstruir` borra y recrea el catálogo: un enriquecimiento guardado con FK a `places` se perdería | §7.2 «conservar la última información válida» | El enriquecimiento debe sobrevivir a una recarga del catálogo. **Resuelto** en la fase 2 ([§13](#13-fase-2-protección-de-identificadores-y-asociaciones-2026-12-05)) |
| D3 | El id `lugar-…` es el hash del registro ancla: si una nueva consolidación cambia el ancla, el id cambia y el enriquecimiento queda huérfano | §7 procedencia | Enlazar el enriquecimiento por `place_sources.record_id` (estable por fuente) o mantener una tabla de correspondencias. **Resuelto** en la fase 2 por registro de origen ([§13](#13-fase-2-protección-de-identificadores-y-asociaciones-2026-12-05)) |
| D4 | `data_sources` no tiene frecuencia de actualización ni estado de la última ejecución | §7.2 frecuencias configurables por fuente | Columnas de frecuencia y última ejecución cuando exista la tarea programada |
| D5 | `horario_fuente` solo guarda el texto de OSM (2.2 %) | §6.3 | Sin cambio urgente: los horarios nuevos vendrán de otras fuentes |

### 11.9 Recomendaciones de almacenamiento y actualización [P]

- Una tabla de valores enriquecidos por lugar (horario o precio), con fuente, URL, valor original y normalizado, unidad de cobro, tipo de precio, fechas de obtención y comprobación y vigencia calculada (vigente, desactualizada, desconocida). La IA y el motor solo leen esta tabla; nunca consultan fuentes.
- Eventos en su propia tabla, con fecha, lugar del catálogo o ubicación identificable, hora y precio opcionales, fuente y estado (vigente, finalizado, cancelado conocido).
- Referencias gastronómicas por subcategoría como datos versionados (migración de datos de referencia o archivo revisado), no calculadas en caliente: su muestra cambia poco y requiere revisión.
- Un script por fuente (ATP, SIC, sitios oficiales, menús, portales municipales) invocado por la tarea programada única según la frecuencia de cada fuente; ante error, conservar el último valor y marcarlo desactualizado cuando venza su frecuencia.
- Revisión manual explícita para fuentes sin estructura (carteleras en PDF), registrada como tal en la procedencia.

### 11.10 Limitaciones y permisos

- Ningún sitio revisado autoriza ni prohíbe expresamente el acceso automatizado; se respetaron robots.txt, una petición por segundo y caché local. La conclusión sobre términos no es asesoría legal.
- No se crearon cuentas, no se usaron APIs privadas, navegadores automatizados, OCR ni IA de extracción, y no se contactó a ningún establecimiento.
- Coincidencias de ATP por distancia y nombre: las «probables» no se cuentan como horarios nuevos.
- Precios de cadenas: nacionales, sin garantía de que apliquen en la zona.
- La revisión visual de la cartelera en PDF puede contener errores de lectura; lo ilegible quedó como desconocido.

### 11.11 Scripts

Desde la raíz, con Bun y en este orden: `atp.ts`, `sic_fichas.ts`, `menus.ts` (límite `MENUS_MINUTOS`, 10 por omisión), `eventos.ts` y `eventos_anticipacion.ts` (requieren red; caché en `research/samples/enriquecimiento/cache/`); después `recreativos.ts`, `eventos_curados.ts`, `referencias.ts`, `consolidar.ts`, `calidad.ts` y `cobertura.ts` (sin red). `bash research/enriquecimiento/empaquetar.sh` genera el ZIP de entrega. Índice en [research/enriquecimiento/LEEME.md](../research/enriquecimiento/LEEME.md). Pruebas: `bun test research/enriquecimiento`.

## 12. Fase 1: calidad del catálogo (2026-12-05)

Primera fase de la implementación del enriquecimiento ([ROADMAP §0.2](ROADMAP.md#02-plan-de-implementación-del-enriquecimiento)), sobre los hallazgos de [§11.7](#117-calidad-del-catálogo-reporte-de-la-investigación). Cerrada y aprobada el 2026-12-05. Sin cambios en PostgreSQL, esquema, importadores ni `data/normalized/`.

**Mecanismo.** Excepciones versionadas en [scripts/consolidar/excepciones.ts](../scripts/consolidar/excepciones.ts), aplicadas por `scripts/consolidar/main.ts` sobre los registros antes de agrupar. Se identifican por ID de registro de origen (estable por fuente) y llevan evidencia; la consolidación falla si el registro no existe, si su nombre o el sitio web a quitar cambiaron en la fuente, si ya estaba excluido o si una fusión no cumple licencia compatible, mismo municipio, categoría compatible y distancia ≤ 500 m (OSM nunca se fusiona). Los lugares y excluidos afectados conservan la excepción en `excepciones` / `excepcion`, y `resumen.json` y `REPORTE.md` las cuentan. No se reabrió la detección de coincidencias ni las reglas de normalización. El límite de 500 m es una salvaguarda, no un criterio suficiente de coincidencia; un espacio geográficamente extenso puede justificar una excepción explícita al límite si hay evidencia suficiente (aprobado el 2026-12-05).

### 12.1 Correcciones (63 registros)

| Acción | Registros | Casos |
|---|---:|---|
| Excluir: apuestas | 16 | Pronósticos y tragamonedas registrados como arcade (15 DENUE, 1 Overture) |
| Excluir: giro ajeno | 22 | Comercios o servicios como cine, centro comercial o mercado (Bolsas Plásticas, Cemex, Oxxo, HEB, ISUZU, Telcel, congeladora, herrería, estética, recargas…); terminales industriales como muelle (Puerto de Altamira, Protamsa; 4 de OSM) |
| Excluir: no público | 1 | Laboratorio universitario registrado como cine |
| Excluir: ubicación errónea | 4 | Lugares de otros estados con coordenadas en la zona (Tamiahua, Media Luna y Meco de SLP, Six Flags México) |
| Excluir: registro erróneo | 1 | Lápidas registradas como monumento |
| Pendiente (`clasificacion_incorrecta`) | 8 | Tamales Plaza y Secretaría de Turismo como museo; instituto como recinto de espectáculos; dos colonias, una estación y el campo de una iglesia como parque; un temazcal como área natural |
| Reclasificar | 8 | Postres → `cafe_postres/dulceria`; tacos → `comida/tacos_antojitos`; capilla → `patrimonio/templo` (pendiente sin respaldo, como todo templo); salón de fiestas → `salon_eventos` (pendiente); Muebles Liverpool → `tienda_departamental`; archivo histórico → `biblioteca`; jaulas de bateo y escuela de patines → `deporte` |
| Quitar sitio web ajeno | 3 | Cine Olimpia (nota de prensa), Facultad de Música (dominio sospechoso), Parque de las Tortugas (nota de prensa) |

El estado de un registro reclasificado lo decide la regla de la normalización (`decidirEstado`) con la nueva subcategoría, conservando los motivos pendientes ajenos a la categoría.

### 12.2 Duplicados confirmados (19 grupos, 42 registros)

Museo de la Ciudad (DENUE + SIC + Overture), Cinépolis VIP Altama, Cinépolis Altama, Cinemex Tampico, Cinépolis Tampico, Cinebox (DENUE + SIC), Espacio Cultural Metropolitano (DENUE + SIC + Overture), Centro Cultural Bicentenario (DENUE + SIC), Recórcholis, Auditorio Américo Villarreal, La Rueda de Tampico, Increíbowl, Billar Valentinos (DENUE + Overture), Las Flores (SIC + DENUE + Overture), Plaza Rondinella, Parque del Charro, Parque Laguna del Carpintero (3 registros), parque de la colonia Serapio Venegas y Antigua Aduana (Overture internos). Distancias de 6 a 433 m. Algunos grupos sumaron registros ya enlazados por coincidencias altas (p. ej. Cinépolis VIP Altama queda con 3).

### 12.3 Resultado (consolidación regenerada)

| | Antes | Después |
|---|---:|---:|
| Lugares del catálogo principal | 14,405 | 14,342 |
| · recomendables | 7,284 | 7,231 |
| · contextuales | 2,454 | 2,439 |
| · pendientes | 4,667 | 4,672 |
| Lugares consolidados (registros) | 1,597 (3,206) | 1,611 (3,243) |
| Catálogo OSM (recomendables) | 361 (164) | 357 (159) |
| Registros excluidos | 1,043 | 1,087 |

Recomendables por categoría: aire libre 142 → 125, entretenimiento 56 → 41, cultura 46 → 37, compras 70 → 59, patrimonio 11 → 9, comida 5,920 → 5,921. Identificadores: 67 `lugar-`/`osm-` desaparecen (44 por exclusión, 23 absorbidos por una fusión) y ninguno es nuevo; 27 registros pasan a otro lugar. Es la situación D3 de [§11.8](#118-desviaciones-de-implementación-reporte-sin-corregir-el-código): hoy no hay enriquecimiento enlazado, así que no se pierde nada, pero la fase 2 debe resolverlo antes de guardar datos.

Revisión de calidad repetida con `calidad.ts` (salida en `research/samples/enriquecimiento/calidad_fase1/`): clasificaciones dudosas 146 → 102 (93 ya pendientes), grupos de duplicados probables 172 → 156, sitios web ajenos 2 → 0, recomendables afectados 434 → 359.

### 12.4 Casos ambiguos pendientes de revisión

No se corrigieron por falta de evidencia suficiente; quedan para una revisión posterior:

- **Duplicados a más de 500 m o con nombres de dependencias:** MATT (600–900 m), Multiplaza (~600 m), METRO Tampico (~500 m), Centro Cultural Metropolitano frente al Espacio Cultural Metropolitano (~1 km), un punto de la Laguna del Carpintero (`overture:78a6b47d`, a 406–567 m de los demás), Palapa de Champayán, Tancol y colonia Moscú; Archivo Histórico de Tampico (Overture) frente a «Archivo Histórico de Tampico Carlos González Salas» (DENUE). Cinépolis VIP Altama y Cinépolis Altama son salas distintas (no se fusionan).
- **Duplicados entre OSM y el catálogo principal** (31 grupos probables): no se fusionan por la separación ODbL; la presentación deberá evitar mostrarlos juntos.
- **Albercas y ranchos recomendables que podrían ser privados:** Rancho El Cenizo, Alberca Tulipán, Alberca Casa Antonia y dos albercas de OSM.
- **Bibliotecas y archivos institucionales** contextuales (4) y salones de eventos, institutos bíblicos, ejidos y fraccionamientos como `sitio_historico` (43): ya pendientes o contextuales; no afectan a los recomendables.
- Los demás grupos de duplicados probables (sobre todo parques y templos) incluyen falsos positivos (p. ej. «Campo Villa Hermosa 1» y «2»); no se intentó resolverlos todos.

### 12.5 Estado de PostgreSQL

Al cerrar la fase 1, la base de desarrollo conservaba el catálogo anterior (14,405 lugares; 361 OSM). El catálogo corregido se importó en la fase 2 ([§13.3](#133-reimportación-del-catálogo-corregido)).

## 13. Fase 2: protección de identificadores y asociaciones (2026-12-05)

Segunda fase del enriquecimiento ([ROADMAP §0.2](ROADMAP.md#02-plan-de-implementación-del-enriquecimiento)). Cerrada y aprobada el 2026-12-05. Sin migraciones ni cambios de esquema: todavía no hay tablas de enriquecimiento (fase 3). Diseño en [ARQUITECTURA.md §3](ARQUITECTURA.md#identificadores-y-asociaciones-con-el-catálogo-c).

### 13.1 Solución a D2 y D3

- **D3 (el id de lugar cambia):** las asociaciones con el catálogo se guardan por **registro de origen** (`place_sources.record_id` u `osm_places.record_id`, es decir `fuente:id_externo`), no por `lugar-…`. El lugar vigente se obtiene uniendo con `place_sources`, así que sobrevive a fusiones confirmadas y a cambios de ancla.
- **D2 (la reconstrucción borra en cascada):** `db:import` ya no vacía las tablas. Inserta o actualiza cada fila, mueve los registros a su lugar nuevo y borra solo lo que ya no está en `data/consolidated/`, todo en una transacción.
- **Bloqueo de operaciones destructivas:** antes de escribir, el importador revisa las claves foráneas de otras tablas hacia el catálogo y se niega a importar si alguna asociación se perdería (registro excluido o id cambiado por el proveedor), si referencia un id de lugar o si su `ON DELETE` borraría o desvincularía filas en silencio. PostgreSQL vuelve a garantizarlo al borrar (`NO ACTION`/`RESTRICT`).
- Los ids de proveedor no se suponen inmutables: si uno cambia, la importación se bloquea y lista los registros afectados. La resolución es explícita (corregir la consolidación o eliminar esas asociaciones); no hay reasignación automática.

### 13.2 Cambios

- `scripts/db/importar.ts`: comprobación de asociaciones, inserción o actualización por lotes (`ON CONFLICT DO UPDATE`), borrado de lo que ya no existe, rechazo de ids repetidos antes de escribir y resumen de cambios (lugares y registros nuevos o eliminados, registros que cambian de lugar).
- `tests/db.test.ts`: pruebas con una tabla de enriquecimiento sintética en `hangout_test` (fusión con cambio de ancla e id, bloqueo por registro desaparecido del catálogo principal y de OSM sin cambiar nada, rechazo de asociaciones por id de lugar o con cascada, ids repetidos).
- `.gitignore`: `data/respaldos/`.

### 13.3 Reimportación del catálogo corregido

1. Base comprobada: `hangout` en `localhost:5432` (desarrollo), PostgreSQL 19.0. Solo tenía el catálogo y los datos de referencia: ninguna otra tabla, vista ni clave foránea hacia el catálogo, así que no había información adicional que perder.
2. Respaldo previo con `pg_dump -Fc` en `data/respaldos/hangout_antes_fase2_2026-12-05.dump` (3.2 MB, no versionado), restaurado de prueba en una base temporal (14,405 / 16,014 / 361 filas, 3 migraciones) y eliminada después.
3. Archivos validados regenerando la consolidación (idempotente, con sus validaciones) y con `comprobarCompleto`; el importador aceptó el catálogo primero en `hangout_test`.
4. `bun run db:import -- --reconstruir`: 63 lugares y 40 registros eliminados (exclusiones y fusiones de la fase 1), 27 registros movidos a otro lugar, 4 lugares OSM eliminados, ninguno nuevo.
5. Verificación posterior: 14,342 lugares (7,231 recomendables, 2,439 contextuales, 4,672 pendientes), 15,974 registros y 357 lugares OSM, igual que `resumen.json`; sin registros huérfanos, lugares sin registros ni anclas incorrectas; categorías y municipios válidos; las 17,418 correspondencias de `correspondencia.ndjson` y los campos principales de los 14,342 lugares coinciden; ninguno de los 1,087 excluidos está en la base. `drizzle-kit push --explain`: sin cambios de esquema.

### 13.4 Limitaciones

- La protección depende de que las tablas futuras declaren su clave foránea hacia el registro de origen; una asociación guardada sin clave foránea no se detecta.
- Si un proveedor cambia el id de un establecimiento, la asociación no se recupera sola: hay que resolverla a mano.
- Con dos registros fusionados que aporten valores distintos (p. ej. dos horarios), ambos quedan bajo el mismo lugar; elegir entre ellos corresponde a las fases 3 y 4.
- El importador sigue siendo una reconstrucción completa del catálogo, no una sincronización incremental (pospuesta).

### 13.5 Recomendaciones para la fase 3

- Tablas de horarios, precios y eventos con columna de registro de origen y clave foránea `ON DELETE RESTRICT` hacia `place_sources.record_id` u `osm_places.record_id` (dos columnas opcionales con `CHECK` de exclusividad, como ya prevé §3 de ARQUITECTURA para referencias polimórficas).
- Eventos sin lugar del catálogo: ubicación propia, sin clave foránea obligatoria.
- Añadir una prueba de importación con las tablas reales en cuanto existan.

## 14. Fases 3 a 5: almacenamiento, normalización e importación del enriquecimiento (2026-12-05)

Fases 3 (almacenamiento), 4 (integraciones de All The Places y SIC, en su forma manual) y 5 (referencias económicas, solo la estructura) del [ROADMAP §0.2](ROADMAP.md#02-plan-de-implementación-del-enriquecimiento), ejecutadas en las etapas operativas 3.1–3.7. Diseño en [ARQUITECTURA.md §3](ARQUITECTURA.md#enriquecimiento-horarios-precios-y-eventos-c). Nada de lo no confirmado entró: ni eventos, ni menús, ni sitios oficiales, ni portales municipales.

### 14.1 Almacenamiento

Dos migraciones nuevas (5 en total): `*_enriquecimiento` (tablas `opening_hours`, `prices`, `events`, tipos `price_kind` y `price_unit`, `data_sources.enrichment_refresh_days`) y `*_seed-enrichment-sources` (All The Places como proveedor CC0 y frecuencias de 30 días para All The Places y SIC). Todas las restricciones de integridad están en la base y probadas en `tests/enriquecimiento.test.ts`.

### 14.2 Normalización

`bun run enriquecer:normalizar` convierte las cachés de la investigación y los horarios OSM del catálogo en filas con las columnas de las tablas, en `data/enrichment/` (no versionado), con un informe de cada decisión. La fecha de comprobación es la de la descarga real (`OBTENIDO.json`, regenerable con `bun run enriquecer:obtenido` desde el registro de la propia descarga), no la de la ejecución. Idempotente: dos corridas dan archivos idénticos.

| Fuente | Entrada | Resultado |
|---|---|---|
| All The Places (corrida 2026-11-28) | 26 spiders de giros de Plan B; 30 sucursales en la zona, 27 con horario | 16 horarios asociados |
| SIC (fichas de 57 registros) | 25 fichas con «Horarios y costos» | 25 horarios y 7 precios publicados (4 museos) |
| OSM | 2 elementos con `opening_hours` | 1 horario; «mi casa» (`osm:node/13821613714`) descartado |

**Asociación de All The Places** (`scripts/enriquecer/coincidencia.ts`): se prioriza la precisión sobre la cobertura. Una sucursal se asocia a un lugar solo con un único candidato, nombre equivalente (≥ 0.75), ninguna contradicción (teléfono distinto, calle o número distintos) y alguna de estas pruebas: teléfono y dirección (≤ 500 m, por si las coordenadas del catálogo están corridas), teléfono (≤ 300 m, dirección sin dato), dirección y código postal (≤ 150 m) o nombre casi idéntico a ≤ 25 m sin ningún dato contrario. Resultado de las 26 sucursales evaluadas: 16 confiables (10 por teléfono y dirección, 5 por dirección, 1 por proximidad: Domino's 12361, aceptada por el usuario), 4 ambiguas, 6 sin coincidencia; otra, con dirección de Cabo San Lucas y coordenadas de Altamira, se descarta antes. Los umbrales experimentales de la investigación (150 m y similitud 0.6) habrían dado 23 y aceptaban casos con calle o número distintos o un lugar equivocado. Los duplicados sin fusionar del catálogo provocan parte de las ambigüedades; no se resolvieron.

**Descartes (15):** 4 ambiguas, 6 sin coincidencia, 3 sin horario y 1 con dirección fuera de la zona (All The Places), y 1 registro excluido (OSM). Detalle en `data/enrichment/descartes.ndjson`.

### 14.3 Importación

`bun run enriquecer:importar` (`scripts/enriquecer/importar.ts`) es manual e independiente de `db:import`. Valida antes de escribir: archivos requeridos, formato (un archivo truncado se rechaza con su línea), conteos total y por fuente contra `resumen.json` (vacío solo si el resumen declara cero), horarios con `validarSemana`, importes enteros en centavos, unidad, moneda, condición, fechas (no futuras y coherentes con la adquisición declarada), fuentes autorizadas por tipo de dato, destino único, claves repetidas y eventos (solo se admite la ausencia declarada). Dentro de una transacción comprueba que las fuentes estén en `data_sources` y que cada registro de origen exista, e inserta o actualiza. Reglas de actualización: [ARQUITECTURA.md §3](ARQUITECTURA.md#enriquecimiento-horarios-precios-y-eventos-c). Informa la base efectiva y admite `--base=<nombre>`. Pruebas: `tests/enriquecer.test.ts` (19, normalización) y `tests/enriquecer-importar.test.ts` (27, de ellas 7 en PostgreSQL).

### 14.4 Importación en la base de desarrollo

1. Comprobado antes: base `hangout`, 5 migraciones, 14,342 / 15,974 / 357 y las tres tablas vacías.
2. Respaldo previo `data/respaldos/hangout_antes_importar-enriquecimiento_2026-12-05.dump` (sumas en `data/RESPALDOS.sha256`), restaurado de prueba en una base temporal (después eliminada).
3. `bun run enriquecer:importar -- --base=hangout`: 42 horarios y 7 precios insertados; una segunda corrida, 0 inserciones y 0 actualizaciones.
4. Después: mismos conteos del catálogo y huella (md5 de las filas) idéntica a la del respaldo previo en `places`, `place_sources`, `osm_places` y `data_sources`; sin asociaciones huérfanas ni restricciones sin validar; sin datos sintéticos; todas las observaciones con `checked_on` 2026-12-05 (la descarga) y `source_date` de la fuente. Respaldo posterior `hangout_enriquecimiento-importado_2026-12-05.dump`.

### 14.5 Cobertura real (PostgreSQL, `bun run enriquecer:cobertura`)

Observaciones son filas; lugares únicos, establecimientos distintos.

| Catálogo | Lugares | Recomendables | Obs. horarios | Lugares con horario | Recomend. con horario | % | Obs. precios | Lugares con precio | Recomend. con precio | % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Principal | 14,342 | 7,231 | 41 | 41 | 21 | 0.29 | 7 | 4 | 4 | 0.06 |
| OSM | 357 | 159 | 1 | 1 | 1 | 0.63 | 0 | 0 | 0 | 0.00 |
| Total | 14,699 | 7,390 | 42 | 42 | 22 | 0.30 | 7 | 4 | 4 | 0.05 |

| Tipo | Fuente | Observaciones | Lugares únicos |
|---|---|---:|---:|
| Horarios | All The Places | 16 | 16 |
| Horarios | OSM | 1 | 1 |
| Horarios | SIC | 25 | 25 |
| Precios | SIC | 7 | 4 |

Recomendables con horario por municipio: Tampico 15 de 3,692; Ciudad Madero 4 de 2,045; Altamira 3 de 1,653. Por categoría: cultura 5 de 37 (13.51 %) y 4 con precio, patrimonio 1 de 26, comida 13 de 5,921, café y postres 2 de 707, aire libre 1 de 267; sin cobertura vida nocturna, compras ni entretenimiento. Eventos disponibles: 0. Referencias económicas: 0.

La cobertura es baja por la muestra disponible, no por el procedimiento; se acepta (el catálogo es un recurso y lo desconocido sigue siendo recomendable con la incertidumbre visible).

### 14.6 Licencias y procedencia

Revisión de lo importado: All The Places (CC0-1.0, 16 horarios), SIC (uso libre citando la fuente, 25 horarios y 7 precios) y OSM (ODbL 1.0, 1 horario, solo en el catálogo OSM). Las tres fuentes tienen su licencia en `data_sources` y cada fila su URL, `source_date` y `checked_on`. El repositorio no contiene ningún dato importado (`data/` y `research/samples/` están ignorados). Obligaciones al publicar: [LICENCIAS.md](LICENCIAS.md).

### 14.7 Limitaciones

- Cobertura: 22 de 7,390 recomendables con horario y 4 con precio. Sin eventos ni referencias económicas.
- Las observaciones llevan `original_text` y `checked_on` de la observación; los días conservados de observaciones anteriores pueden no estar en el texto (ver ARQUITECTURA §3).
- Los duplicados del catálogo sin fusionar dejan 4 sucursales ambiguas; «mi casa» sigue en el catálogo OSM como problema de calidad pendiente.
- La regla de teléfono y dirección acepta hasta 500 m (Domino's 11101 a 342 m); es la más permisiva.
- Los precios del SIC proceden de una lista transcrita y revisada a mano; si una ficha cambia, el precio se descarta hasta revisarlo.
- La adquisición no está automatizada: las cachés vienen de la investigación y se regeneran con sus scripts (`research/enriquecimiento/atp.ts` y `sic_fichas.ts`, con red). La tarea programada (fase 6) sigue pendiente.

## 15. Rediseño relacional del modelo de datos (2026-12-06)

Nota: los conteos y nombres de tablas de las secciones 11 a 14 describen el modelo anterior (5 migraciones, hito `milestone/data-ready`). El 2026-12-06 se rediseñó la persistencia (18 tablas y una vista, 2 migraciones iniciales) sin cambiar los datos ni sus conteos: la equivalencia semántica está en [rediseno-equivalencia.md](rediseno-equivalencia.md) y el modelo vigente en [ARQUITECTURA §3](ARQUITECTURA.md#3-datos). Las conclusiones de viabilidad no cambian.
