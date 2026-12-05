# Viabilidad de fuentes de datos (fase 0)

> **Estado (2026-12-05):** pasos 1 (revisión documental), 2 (descarga de datos base) y 3 (normalización, deduplicación y consolidación de lugares) completados. Siguiente: investigación de fuentes de precios, horarios y eventos ([ROADMAP.md §0](ROADMAP.md#0-estado-actual-2026-12-05)), con los criterios de [PROYECTO.md §6–§7](../PROYECTO.md#62-precios). Lo que no se ha medido figura como *hipótesis* o «no verificado». No es asesoría legal; las conclusiones sobre términos requieren revisión jurídica antes del lanzamiento.

Base: [PROYECTO.md §7](../PROYECTO.md#7-datos-estrategia-y-fase-de-viabilidad).

## 1. Pregunta

¿Podemos construir y mantener un catálogo regional suficientemente confiable mediante procesos **mayoritariamente automatizados**? La captura manual solo se usa en fase 0 como referencia y en operación como mecanismo auxiliar. «Suficiente» se mide por la capacidad de generar planes útiles con alternativas, no por cobertura exhaustiva ni por el porcentaje de campos completos; el enriquecimiento es progresivo ([PROYECTO.md §7](../PROYECTO.md#7-datos-estrategia-y-fase-de-viabilidad)).

Orden de preferencia de mecanismos: 1) bases abiertas descargables, 2) APIs externas, 3) carteleras oficiales y fuentes públicas autorizadas, 4) IA con búsqueda web y extracción estructurada.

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
4. Investigación de fuentes de precios, horarios y eventos (siguiente etapa, sin iniciar): fuentes estructuradas y reutilizables primero; pruebas con claves (Ticketmaster, OpenRouteService, Anthropic, FSQ OS Places, agendas del ITCA) solo si se aprueban y aportan a los planes.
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
