# Evaluación de MapLibre GL JS y OpenFreeMap (F6.6.1)

**Estado: propuesta pendiente de aprobación [P].** Realizada el 2026-12-09. No sustituye todavía la decisión vigente de Leaflet 1.9.4 ([ARQUITECTURA §5.4](ARQUITECTURA.md#54-mapa-leaflet-194)); esa sigue en pie hasta que el usuario apruebe esta propuesta. Los mapas definitivos del detalle y del selector (F6.6.2) no están implementados.

**Qué se comprobó y qué no.** Todo lo de navegador se ejecutó **solo** en el navegador integrado de la herramienta de desarrollo: Chromium 156 (`Chrome/156.0.8078.129`), Windows 11, GPU NVIDIA GTX 1660 SUPER (ANGLE/Direct3D 11), 12 núcleos, 16 GB, red de escritorio. **No se probó** Safari, Firefox, las versiones mínimas del stack (Chrome 111, Safari 16.4, Firefox 128), móviles reales, redes lentas ni la pérdida real de conexión. Las simulaciones se marcan como tales.

## 1. Versiones y dependencias

| Pieza | Versión | Nota |
|---|---|---|
| `maplibre-gl` | **6.21.0** (fijada exacta) | Estable, publicada el 2026-12-04. La rama 6 comenzó el 2026-07-22 (6.0.0) y lleva 21 versiones menores; la rama 5 sigue viva (5.24.1). `npm` `latest` = 6.21.0. |
| Dependencias nuevas | 25 paquetes (`bun add`), `bun.lock` +51 líneas | `node_modules/maplibre-gl` ocupa 31 MB en disco (incluye mapas de origen); no llegan al cliente. |
| Entorno | Astro 7.4.14, `@astrojs/react` 7.1.9, React 19.3.1, Vite 8.4.1, Tailwind 4.3.5, TypeScript 7.0.2, Bun 1.4.4 | Sin cambios. `bun run typecheck`, `bun run build` y las 1047 pruebas pasan. |
| OpenFreeMap | servicio público, sin versión | Estilos `liberty` (claro) y `dark`; TileJSON `planet` con teselas del 2026-11-22. |

Leaflet no está instalado ni en `package.json` ni en `bun.lock`; solo aparece en documentos (sección 14).

## 2. Fuentes oficiales consultadas

- Context7 `/maplibre/maplibre-gl-js` (documentación y ejemplos de v6 y v5): WebGL2, `GPUInitializationError`, `Map.remove`, `setStyle`, `fitBounds`, `AttributionControl`, `Marker` personalizado, Vite y `setWorkerUrl`.
- Guía oficial de migración v5→v6 de MapLibre (ESM únicamente, CSP, `setWorkerUrl`) y `LICENSE.txt` / `package.json` del repositorio `maplibre/maplibre-gl-js`.
- Registro de `npm` (versiones y fechas).
- openfreemap.org: inicio, guía rápida, [Términos](https://openfreemap.org/tos/) (actualizados el 2026-11-24) y [Política de privacidad](https://openfreemap.org/privacy/) (2026-12-05).
- Repositorios `hyperknot/openfreemap` y `hyperknot/openfreemap-styles`: `LICENSE.md` y README.
- Los JSON reales que sirve OpenFreeMap: estilos `liberty` y `dark`, y TileJSON `planet`.
- Penpot (solo lectura): páginas 03 y 04, tableros «M1 · Mapa dentro del detalle», «D4 · Detalle con mapa a un lado» y «L3 · Selector: búsqueda y homónimos».

No se consultó openstreetmap.org/copyright ni los textos completos de las licencias de los estilos (se leyeron solo los encabezados del `LICENSE.md`).

## 3. Condiciones de uso, licencias y atribuciones

**Hechos tomados de las fuentes oficiales**

- MapLibre GL JS: BSD-3-Clause.
- Código de OpenFreeMap y de sus estilos: MIT. Datos de OpenStreetMap. OpenMapTiles: código BSD-3-Clause, diseño CC BY 4.0. Fuentes Noto Sans: SIL OFL 1.1. Iconos Maki: CC0. Natural Earth: dominio público. Los estilos son bifurcaciones de OSM Bright, OSM Liberty y Dark Matter.
- Uso comercial: la página de OpenFreeMap responde «Is commercial usage allowed? Yes.».
- Cuotas: «no hay límite de vistas de mapa ni de solicitudes»; sin registro, sin claves API, sin cookies. Se financia con donaciones y planes de apoyo.
- Sin SLA ni soporte («At the moment, I don't offer SLA guarantees or personalized support»). Los términos dicen que el servicio se ofrece «as-is» y que **puede discontinuarse en cualquier momento sin aviso**, con anuncios por X y Bluesky. Los términos y la política pueden cambiar en cualquier momento.
- Los términos prohíben recolectar datos del servicio de forma automatizada (salvo descargas sin conexión con límites). Esta evaluación solo hizo las solicitudes que haría un navegador al abrir el mapa, más unas pocas `HEAD`/`GET` con `curl` para medir los tamaños de esos mismos archivos.
- Jurisdicción húngara; arbitraje en Budapest; Cloudflare puede actuar como CDN. Quien integra el servicio debe ser mayor de 18 años o tener autoridad por una organización; no aplica a los usuarios finales.
- **Atribución obligatoria**: con MapLibre se añade sola: «OpenFreeMap © OpenMapTiles Data from OpenStreetMap». La parte «OpenFreeMap» es opcional según su página.

**Pendiente para F9 (revisión legal)**: confirmar la licencia de los datos de OSM y los términos completos de los estilos; documentar los proveedores en [LICENCIAS](LICENCIAS.md) y en «Acerca de los datos»; revisar de nuevo los términos antes del lanzamiento. No se da por garantizada la gratuidad ni la disponibilidad futuras.

## 4. Compatibilidad resultante

- **WebGL2 obligatorio en v6** (se eliminó WebGL1). Sin WebGL2, `new Map()` lanza `GPUInitializationError`: probado (simulado) en la sección 8.
- **Solo ESM**: sin UMD ni `require`. Con Vite hace falta `setWorkerUrl(import("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url"))`, que funciona en Astro 7 / Vite 8 sin `ssr.noExternal` porque la biblioteca solo se importa en el navegador, dentro de un efecto. El worker se sirve del mismo origen: bastaría `worker-src 'self'`.
- **Bajo demanda: comprobado en producción** (sección 6). Hallazgo: un `import("….css")` dinámico lo eleva Astro a la página (en desarrollo y en producción) y descarga 71 KB al cargarla; con `import("….css?url")` más un `<link>` creado al abrir, no.
- **Navegadores mínimos de Plan B**: MapLibre no declara en lo consultado una lista de versiones mínimas; su requisito explícito es WebGL2. **No se verificó** que el código de v6 se ejecute en Chrome 111, Safari 16.4 ni Firefox 128. Queda para F6.7 con navegadores reales.
- TypeScript 7 y `tsc`: los tipos de `maplibre-gl` compilan; `?worker&url` y `?url` los resuelven los tipos de `astro/client`.

## 5. Mediciones

Condiciones: compilación de producción (`bun run build`, `bun run start`) en `127.0.0.1`, red local para el servidor propio, internet de escritorio para OpenFreeMap, caché HTTP caliente tras la primera carga. Los tamaños son `bytes` sin comprimir / gzip / brotli (estos dos calculados con Node sobre los archivos compilados). Cifras aproximadas, de una sola máquina.

**Línea base (antes de la dependencia)** — `dist/client`: 409,411 B / 124,889 / 103,370. `Planificador` 152,306 / 46,210 / 35,232; `client` (React) 212,317 / 65,691 / 56,707; CSS 30,852 / 7,210 / 6,271.

**Después (compilación real, sin `/muestra`)**: idéntica salvo el CSS: 31,767 / 7,347 / 6,395. **El JavaScript del planificador no cambió (mismo hash y tamaño)**; el CSS creció **+915 B** (+137 B gzip) porque Tailwind escanea las clases de los archivos de la prueba aunque no se compilen. Desaparece al retirar la prueba. La página `/` no referencia ningún recurso de MapLibre ni de OpenFreeMap (0 coincidencias en su HTML ni en `dist`).

**Carga bajo demanda (compilación temporal que incluía `/muestra`)**

| Recurso | Sin comprimir | gzip | brotli |
|---|---|---|---|
| `maplibre-gl.*.js` | 1,120,752 | 304,046 | 249,174 |
| `maplibre-gl-worker-*.js` | 523,961 | 151,731 | 124,810 |
| `maplibre-gl.*.css` | 71,450 | 10,140 | 8,234 |
| Pequeños módulos de enlace | 130 | 170 | 137 |
| **Total** | **1,716,293** | **466,087** | **382,355** |

El servidor de Node de Astro **no comprime**: en producción, `encodedBodySize = decodedBodySize` (1,120,752 B transferidos para la biblioteca). La compresión tendrá que hacerla el proxy o la CDN del hosting (pendiente de F9).

**Al abrir el mapa (estilo oscuro, vista del plan)**: 3 archivos propios (biblioteca, worker, CSS) y **7 solicitudes a `tiles.openfreemap.org`**: estilo (3 KB), TileJSON (1.8 KB), sprite JSON (3.4 KB) y PNG (49 KB), un rango de fuentes (43 KB) y 2 teselas (28 KB y 4.7 KB). Aproximadamente 133 KB remotos. Con el zoom de los barrios (zoom 15–16) se piden más teselas; no se contó.

**Antes de abrir el mapa**: 0 solicitudes a `maplibre` y a `openfreemap` en producción. En desarrollo, el CSS sí se pedía por el hallazgo anterior; corregido.

**Cambio de estilo** (claro ↔ oscuro): 1 solicitud nueva del JSON del estilo más las mismas 2 teselas (probablemente de la caché HTTP; no verificado); sprite y fuentes no se vuelven a pedir.

**Tiempo hasta que resulta utilizable** (evento `load` desde el clic): 1.3 s la primera vez; 1.1–1.2 s en 20 repeticiones. Es con servidor local y caché; **no representa una red móvil**. «Inactivo» (`idle`): ~1.9 s.

**Memoria** (heap de JavaScript, `performance.memory`, tosca): 4.6 MB antes de abrir y 11.6 MB con el mapa abierto. La memoria de GPU no se pudo medir.

**Apertura y cierre repetidos** (20 ciclos, producción): 21 workers creados y 21 terminados; 21 contextos WebGL creados y 21 liberados (`WEBGL_lose_context` al llamar a `map.remove()`); 0 canvas y 122 nodos DOM al final (los mismos que al principio); el heap oscila entre 11 y 21 MB sin crecer (15.3 MB al inicio, 13.1 al final). **No se observaron fugas.** Cerrar el mapa antes de que termine la importación de la biblioteca no crea instancia ni worker y no produce errores.

## 6. Cobertura cartográfica y capturas

Capturas reales (Chromium 156), en [docs/evaluacion-mapas/](evaluacion-mapas/). Los puntos son del catálogo; el mapa del proveedor no los contiene.

| Zona | Claro (Liberty) | Oscuro (Dark) |
|---|---|---|
| Tampico y Madero (vista amplia) | [captura](evaluacion-mapas/claro-tampico-madero.png) | [Madero](evaluacion-mapas/oscuro-ciudad-madero.png) |
| Centro histórico de Tampico (Plaza de Armas) | [captura](evaluacion-mapas/claro-centro-tampico.png) | [captura](evaluacion-mapas/oscuro-centro-tampico.png) |
| Laguna del Carpintero | [captura](evaluacion-mapas/claro-laguna-del-carpintero.png) | [captura](evaluacion-mapas/oscuro-laguna-del-carpintero.png) |
| Playa Miramar | [captura](evaluacion-mapas/claro-playa-miramar.png) | no capturada |
| Altamira (municipio y zona urbana) | [municipio](evaluacion-mapas/claro-altamira-municipio.png), [urbana](evaluacion-mapas/claro-altamira-urbano.png) | no capturada |
| Coordenadas coincidentes | [captura](evaluacion-mapas/claro-coordenadas-coincidentes.png) | — |
| Pantalla de 320 px, 37 homónimos | [captura](evaluacion-mapas/movil-320px-homonimos.jpg) | — |

**Lectura (juicio visual, sin auditoría de OSM):**

- **Liberty (claro)**: calles con nombre desde el zoom del centro, laguna y lagunas costeras, bulevar costero, aeropuerto, colonias y parques legibles. En Altamira la zona urbana aparece con calles, nombres y puntos de interés; en la vista municipal solo carreteras y localidades. En el zoom 14 de Miramar la playa y el bulevar se ven, pero **sin etiqueta «Playa Miramar»** (faltan etiquetas de puntos de interés a esa escala).
- **Dark (oscuro)**: **contraste bajo**: las calles son gris sobre negro, los nombres de calles y el agua casi no se distinguen (ver capturas). Los marcadores sí contrastan. Es la parte más débil de la propuesta.
- Los puntos del catálogo y el mapa coinciden donde se miró: p. ej. «Patio interior del Palacio Municipal» en Altamira está bajo el marcador 1 del catálogo.

## 7. Prueba de concepto: qué existe y qué se comprobó

`/muestra` → «Mapa: evaluación F6.6.1». Con puntos reales de `cargarPuntos` (los puntos de referencia del catálogo, solo lectura) en tres conjuntos: un plan de 5 paradas numeradas con los tres colores, 2 puntos con coordenadas idénticas y los 37 homónimos del selector. Comprobado:

- Centrado en la zona metropolitana y ajuste de la vista a los marcadores (`fitBounds`, margen 56 px, acercamiento máximo 16); zoom y desplazamiento; botones `+`/`−`.
- Marcadores `<button>` propios con la paleta del proyecto; selección individual con panel inferior y su enlace «Abrir en mapas»; los dos puntos con las mismas coordenadas se unen en **un** marcador «2» sin mover sus posiciones y el panel lista ambos.
- Estilo claro, oscuro o el de la aplicación (sigue `data-tema` y `prefers-color-scheme`); cambiar de estilo conserva el mapa y los marcadores.
- Atribución visible y expandida (`compact: false`) también a 320 px (se parte en dos líneas).
- Apertura y cierre; liberación de workers, contextos y DOM al desmontar.

**Hallazgos de la prueba que F6.6.2 debe resolver**

1. **Atribución ilegible.** El control hereda el color de texto de la página: con el tema oscuro de la aplicación, «Data from» queda casi blanco sobre fondo blanco semitransparente (se midió `color` = oklch(95%) sobre `rgba(255,255,255,.5)`). Hace falta CSS propio, que además no cambia el texto obligatorio.
2. **Textos de MapLibre en inglés** (`Map`, `Zoom in`, `Zoom out`, `Toggle attribution`): la opción `locale` del mapa permite traducirlos.
3. **Si falla el estilo, los marcadores se quedan flotando sobre un recuadro vacío** (se observaron los 37). El diseño final debe sustituir el mapa por un aviso y no mostrar marcadores sueltos.
4. **Marcadores superpuestos a zoom bajo** (los 37 homónimos a la vez se amontonan). Según [PRODUCTO §2.7](PRODUCTO.md#27-mapa-complementario-c) solo se unen las coordenadas idénticas; el selector debe acercar o acotar la vista en lugar de agrupar.
5. **Avisos de consola**: 3 filtros del estilo Liberty (`highway-shield-non-us`, `road_shield_us`, `highway-shield-us-interstate`) generan «Expected value to be of type number, but found null. Falling back to false» (44 avisos en la sesión). Inofensivo (escudos de carreteras de EE. UU.), pero ruidoso.
6. **Gestos táctiles**: no se probó si el mapa atrapa el desplazamiento de la página en un teléfono; `cooperativeGestures` existe en la biblioteca y debe probarse.
7. La maqueta de Penpot muestra «© colaboradores de OpenStreetMap»; el texto oficial de OpenFreeMap es «OpenFreeMap © OpenMapTiles Data from OpenStreetMap». Debe decidirse (y consultarse con el proveedor si se quiere cambiar). En Penpot **no existe maqueta del mapa del selector** (solo la lista de homónimos con «Ver en otro mapa»), ni del estado de error del mapa; el mapa claro con panel del marcador y «Ocultar mapa» sí existe.

## 8. Comportamiento ante errores

| Escenario | Cómo se probó | Resultado |
|---|---|---|
| Navegador sin WebGL2 | **Simulación**: `getContext('webgl2')` devuelve `null`; la excepción es la real de MapLibre | `GPUInitializationError` reconocida; aviso «Este dispositivo no puede mostrar el mapa»; sin canvas; el resto de controles (17 botones) sigue activo |
| Error al inicializar el contexto | Igual que el anterior | Igual |
| Pérdida de contexto WebGL | **Evento real** del navegador (`WEBGL_lose_context`) | Aviso «El mapa se detuvo; se reanuda solo»; con `restoreContext` MapLibre se recompuso en ~3 s con los 37 marcadores y el aviso se retiró |
| Fallo al cargar el estilo | **Simulación**: `fetch` hacia `openfreemap` rechazado | Aviso «No se pudo cargar el mapa»; hallazgo 3 (marcadores flotando) |
| Fallo al cargar teselas | **Simulación**: estilo con fuente de dominio inexistente (`.invalid`) | 8 errores `AJAXError`; aviso discreto «Parte del mapa no se pudo cargar»; el mapa sigue vivo. Un 404 de teselas **no** produce error: MapLibre lo trata como tesela vacía |
| Ausencia de conexión | **No se desconectó la red real**; se cubre con las dos simulaciones anteriores | Como las dos anteriores |
| Fallo al descargar la biblioteca | **No probado** (solo revisión del código: `try/catch` → aviso) | Pendiente de probar con la biblioteca bloqueada |
| Apertura y cierre repetidos | **Real**, 20 ciclos | Sin fugas (sección 5) |
| Cambio de tema | **Real**, claro/oscuro/sistema, más de 12 cambios, incluidos cambios con 50–800 ms de separación | Siempre terminó en el estilo correcto; una lectura inicial a los 3 s mostró aún el estilo anterior y no se reprodujo |
| Pantalla estrecha | **Real** (Chromium emulando 320×640) | Sin desbordamiento horizontal; mapa 268×348; atribución en dos líneas |
| Teclado | **Real, parcial** | El canvas es enfocable (`tabindex=0`); las flechas desplazan el mapa; los marcadores son botones enfocables y se activan; `+`/`−` del teclado **no se pudo confirmar** con las teclas inyectadas por la herramienta; los botones de zoom son enfocables |
| El resto de la aplicación | **Real** (avisos) y **lectura de código** (enlaces) | Los avisos dejan activo el resto de la pantalla; los enlaces «Abrir en mapas» de `InfoDeLugar` ([F6.5](ROADMAP.md#f6-primera-versión-funcional)) usan `enlaceMapa`, una función pura que no importa la biblioteca; no se ejercitó con el mapa roto dentro del detalle real |

No se añadieron polyfills ni otra biblioteca cartográfica de recuperación.

## 9. Privacidad y seguridad

- **Dominio externo único**: `tiles.openfreemap.org` (estilo, TileJSON, sprites, fuentes `Noto Sans`, teselas y la capa raster de Natural Earth a zoom ≤ 6). Detrás puede estar Cloudflare ([términos](https://openfreemap.org/tos/)); sus servidores están en Hetzner (Alemania y Finlandia).
- **Qué recibe**: la IP de la conexión y las URL de las teselas `z/x/y`, que revelan el área aproximada que se ve; el navegador envía además su `User-Agent` y el `Referer` según su política (por omisión, solo el origen del sitio; **no se verificó** qué envía exactamente). MapLibre permite fijar `referrerPolicy` por solicitud en `transformRequest`; no se probó. No recibe GPS, presupuesto, personas, intereses, condiciones de búsqueda ni identificadores: la prueba no usa nada de eso y no hay marcador del usuario.
- **Registros del proveedor** (su política): sin cuentas, sin cookies, sin IP en los registros de acceso; los de error pueden guardar IP y URL 7 días; ante incidentes de seguridad, hasta 30 días.
- Las respuestas consultadas no traen `Set-Cookie`. La prueba no escribe `localStorage`, cookies ni coordenadas; el registro de URL con `transformRequest` existe solo en la prueba, en memoria.
- **Seguridad**: el contenido de los marcadores se crea con `textContent` y `aria-label`, nunca con HTML de nombres. La aplicación no tiene aún política de seguridad de contenido (CSP); cuando exista, MapLibre 6 pide `connect-src https://tiles.openfreemap.org`, `img-src blob: data:` y `worker-src 'self'` (según la guía oficial; no se probó con una CSP real).
- No se implementó un proxy cartográfico propio.

## 10. Cambios realizados en el repositorio (rama `feat/f6-6-mapas`, sin push)

- Dependencia: `maplibre-gl` 6.21.0 (`package.json`, `bun.lock`).
- Solo en desarrollo (la ruta `/muestra` ya no se compila): `src/muestra/mapa.ts` (cargador bajo demanda y dos funciones puras), `src/muestra/PruebaMapa.tsx`, `src/muestra/datos-mapa.ts` (consultas de solo lectura con el repositorio existente), cambios mínimos en `src/muestra/Muestra.tsx` y `muestra.astro`.
- Prueba: `tests/muestra-mapa.test.ts` (2 pruebas de las funciones puras).
- Documentación: este informe, sus capturas (`docs/evaluacion-mapas/`, 1.5 MB) y una nota de estado en el ROADMAP.
- **No se tocó**: motor, evaluador, generador, contratos, PostgreSQL ni datos, `astro.config.mjs` (se modificó temporalmente para compilar con `/muestra` y se revirtió), Penpot, referencias económicas ni F6.7.
- `.claude/launch.json` (servidor de desarrollo para el navegador integrado) se creó solo localmente y está excluido en `.git/info/exclude`.

## 11. Limitaciones y riesgos

1. Solo Chromium 156 en Windows con una GPU de escritorio; ningún navegador mínimo ni dispositivo móvil, y ninguna red lenta ni sin conexión real.
2. **Dependencia de un servicio gratuito sin SLA** que puede discontinuarse sin aviso, con términos modificables. Mitigaciones: el mapa es complementario; los enlaces a Google Maps y todo el itinerario no dependen de él; el cambio de proveedor se reduce a la URL del estilo (una constante), pero un proveedor sustituto tendría otras condiciones.
3. **Madurez**: v6 tiene unos 4.5 meses y lanza versiones casi semanales; conviene fijar la versión exacta y actualizar de forma deliberada. El estilo `dark` procede de un proyecto abandonado por su origen (Dark Matter).
4. Peso: ~466 KB comprimidos bajo demanda (1.7 MB sin comprimir); sin compresión en el servidor de Node, el usuario descargaría los 1.7 MB si el hosting no comprime.
5. Contraste bajo del estilo oscuro (sección 6) y atribución ilegible sin CSS propio.
6. Cumplimiento legal y atribuciones: pendiente de F9.
7. Marcadores DOM: bien para ≤ 10 (plan) y 37 (homónimos), con superposición a zoom bajo; para cientos habría que usar una capa del mapa (no es el caso del alcance aprobado).
8. Las teselas llegan hasta el zoom 14; a más zoom la biblioteca las amplía (sobre-escala).

## 12. Recomendación

**Adoptar MapLibre GL JS 6.21.0** como biblioteca: cumple lo pedido (bajo demanda comprobado, limpieza de recursos comprobada, fallos aislados), no añade peso al planificador y su coste (≈ 466 KB gzip bajo demanda) es razonable para un mapa que se abre a petición. Es más pesado que Leaflet; esa es la contrapartida.

**Adoptar OpenFreeMap con estilo `liberty` como proveedor de la primera versión, condicionado:** gratis, sin claves, uso comercial permitido y 1 solo dominio externo; pero sin SLA ni garantía de continuidad. La condición es que su caída o retirada no afecte al producto (ya lo cumple) y que F9 revise los términos y la atribución antes del lanzamiento.

**Estilo oscuro:** no recomiendo `dark` tal cual. Opciones, para decidir con el diseño: (a) mapa claro en ambos temas, que además coincide con [DESIGN](DESIGN.md) («el mapa sigue claro»); (b) `dark` con el contraste mejorado, lo que exige alojar un estilo propio (JSON) y asumir su mantenimiento, algo que hoy está fuera de lo aprobado.

## 13. Propuesta de implementación de F6.6.2 (para aprobar)

Sin cambios de contratos, de PostgreSQL ni del motor. Los datos ya viajan: `lat`/`lon` de los lugares del plan (F6.5) y de `puntosReferencia`.

1. `src/lib/mapa.ts` (TypeScript del cliente, sin React): el cargador de esta prueba (`?url` para el CSS, `setWorkerUrl`, reintento si falla) y las funciones puras (agrupar coordenadas idénticas, clasificar el error). Una constante con la URL del estilo en `src/config/mapa.ts`, sin interfaz de proveedor.
2. `src/components/Mapa.tsx`: una isla de mapa **genérica** (lista de marcadores con número/color/etiqueta, selección, ajuste de la vista, aviso de error, `remove()` al desmontar y `locale` en español). Dos usos:
   - **Mapa del plan** dentro de `Detalle.tsx` («Ver mapa» / «Ocultar mapa»; itinerario y mapa en dos columnas solo si hay espacio): marcadores numerados con los colores de `NumeroParada`, un marcador combinado solo con coordenadas idénticas, panel del marcador con «Ver información» y «Abrir en mapas».
   - **Mapa de desambiguación** dentro del selector (`ElegirUbicacion` / `BuscadorPuntos`): solo los homónimos de la búsqueda, acotados al acercar; seleccionar un marcador elige el registro del catálogo; sin elegir coordenadas.
3. CSS propio para la atribución (contraste con ambos temas), sin cambiar el texto obligatorio; objetivos táctiles ≥ 44 px; `prefers-reduced-motion` respetado.
4. Fallo del mapa: aviso discreto sin marcadores sueltos; enlaces externos siempre disponibles.
5. Pruebas: puras del cliente (`bun:test`) y un recorrido manual en navegador (Chromium; Safari, Firefox y móvil real quedan para F6.7).
6. Se retira `PruebaMapa` de `/muestra` (la muestra se conserva hasta F6.7 con el mapa real) y se quita la dependencia de Tailwind sobre sus clases.
7. Decisiones previas necesarias: estilo oscuro (a/b de la sección 12), texto de atribución, política de `Referer`, `cooperativeGestures`.

## 14. Cambios documentales necesarios para sustituir la decisión de Leaflet

Solo se aplican tras la aprobación; hoy solo se añadió la nota de estado en el [ROADMAP](ROADMAP.md#f6-primera-versión-funcional).

- **AGENTS.md** («Restricciones técnicas», Stack): «Leaflet» → «MapLibre GL JS».
- **PROYECTO.md**: la fila de la tabla de tecnologías (Leaflet 1.9.4, proveedor «pendiente») y la mención de «Tailwind, Leaflet, peso del cliente» en las pruebas de interfaz.
- **README.md**: la línea del stack («Leaflet se incorpora con el mapa»).
- **ARQUITECTURA.md**: §2 (tabla/stack), **§5.4** (reescribir: API directa de MapLibre, carga bajo demanda con `?url`, atribución, `locale`), **§6** (fila de teselas: OpenFreeMap y sus condiciones), y una entrada nueva en **§8** (registro de decisiones).
- **ROADMAP.md**: alcance de F6, criterio «Sin el mapa (fallo de teselas o de Leaflet)», fila F6.6, riesgos y pruebas pendientes (Tailwind y Leaflet).
- **PRODUCTO.md §2.7**: el proveedor de teselas y las atribuciones (el resto del texto es neutro respecto del proveedor).
- **DESIGN.md**: «el mapa sigue claro mientras no se decida un proveedor» y el texto de atribución de la maqueta.
- **LICENCIAS.md** y «Acerca de los datos»: añadir MapLibre, OpenFreeMap, OpenMapTiles y OpenStreetMap con sus atribuciones.
- **VIABILIDAD.md §3.4** («Mapas base (Leaflet)»): es un registro histórico; solo añadir una nota que remita a este informe.

## Cómo reproducir

```powershell
bun run db:up
bun run dev
```

Abrir `http://localhost:4321/muestra` y elegir «Mapa: evaluación F6.6.1». Las cifras de producción salen de compilar con una modificación temporal local que incluye la muestra (no versionada).
