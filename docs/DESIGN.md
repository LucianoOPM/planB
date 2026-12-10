# Plan B — Identidad visual y criterios de diseño

**Estado:** dirección visual aprobada; decisiones de las exploraciones en [§13](#13-decisiones-consolidadas-de-las-exploraciones-2026-12-07).  
**Ubicación prevista:** `docs/DESIGN.md`.

Este documento orienta el diseño en Penpot y la implementación posterior de Plan B. PRODUCTO, ARQUITECTURA y ROADMAP conservan la autoridad sobre requisitos funcionales, contratos y alcance. Penpot representa las pantallas aprobadas; este documento registra las decisiones visuales. Si existe una contradicción, debe resolverse antes de implementar.

## 1. Concepto y personalidad

Plan B ayuda a decidir qué hacer en la ciudad a partir de las condiciones de una salida. Debe sentirse como un amigo que propone ideas, no como un directorio turístico, un formulario administrativo o un asistente conversacional de IA.

La dirección aprobada es **minimalismo expresivo — Verano urbano**: juvenil, divertida, espontánea, cercana y moderna. Juvenil no significa infantil ni excluye a otros públicos. La claridad tiene prioridad sobre la decoración.

La sensación buscada es «vamos a hacer algo», no «tengo que configurar una búsqueda». El color y la tipografía aportan personalidad; la estructura aporta simplicidad.

## 2. Decisiones y grado de definición

| Aspecto | Decisión | Estado |
| --- | --- | --- |
| Personalidad | Divertida, espontánea y cercana | Aprobada |
| Estética | Minimalismo expresivo, composición abierta | Aprobada |
| Paleta | Verano urbano, varios colores vivos | Aprobada |
| Tipografía | Plus Jakarta Sans | Aprobada |
| Apariencia | Preferencia claro, oscuro o sistema; sistema es la predeterminada | Aprobada (2026-12-07) |
| Navegación móvil | Isla flotante de acciones contextuales | Aprobada como dirección |
| Navegación escritorio | Sin sidebar por defecto | Aprobada |
| Cards | Uso selectivo, no estructura universal | Aprobada |
| Resultados | Planes separados por espacio y líneas; ninguno se presenta como el mejor sin una regla de producto que lo justifique | Aprobada (2026-12-07) |
| Isla contextual | Carbón con acción principal coral | Aprobada (2026-12-07) |
| Itinerario | Paradas numeradas, con la misma correspondencia en el mapa | Aprobada (2026-12-07) |
| Alternativas | Dentro del itinerario, en su parada | Aprobada (2026-12-07) |
| Contraste | Colores derivados de la paleta cuando haga falta para accesibilidad | Aprobada (2026-12-07); valores por revisar |
| Nombres de establecimientos | Se muestran como vienen en el catálogo | Provisional (2026-12-07) |
| Recursos gráficos | Combinación equilibrada; no depender de fotos | Aprobada |
| Comunicación | Casual, como un amigo, en español mexicano | Aprobada |
| Formas | Cápsulas, geometría y curvas moderadas | Aprobada con Penpot (2026-12-07) |
| Tokens, medidas, composición exacta | Páginas 01 a 05 de Penpot y [§13](#13-decisiones-consolidadas-de-las-exploraciones-2026-12-07) | Aprobada (2026-12-07); contraste por comprobar en la interfaz |
| Logotipo y eslogan | Marca tipográfica provisional | No definitivos |

## 3. Color

### Paleta de referencia

| Color | HEX | Uso inicial propuesto |
| --- | --- | --- |
| Coral | `#FF6948` | Marca y acciones principales |
| Amarillo solar | `#FFD447` | Descubrimiento, acentos y énfasis |
| Azul urbano | `#3975EF` | Acentos secundarios y recursos gráficos |
| Verde menta | `#36C9A3` | Variedad visual y elementos complementarios |
| Crema | `#FFF8EE` | Fondo base claro |
| Carbón | `#212121` | Texto principal sobre crema y fondo base oscuro |

La identidad multicolor no obliga a utilizar todos los colores en cada pantalla. Evitar fondos saturados en grandes áreas de lectura y no asignar significado funcional exclusivamente mediante color. Las categorías pueden utilizar acentos si ayudan a distinguirlas, sin convertir cada elemento en una tarjeta multicolor.

### Tokens y temas

- Separar valores de marca de roles semánticos: fondo, superficie, texto, texto secundario, borde, acción principal, acción secundaria, foco, error, advertencia y éxito.
- Proponer variantes mediante OKLCH, compatibles con Tailwind y variables CSS. Los HEX anteriores son referencias de marca, no una obligación de utilizarlos sin ajustes en todos los roles.
- Diseñar ambos temas explícitamente. En oscuro usar carbón como punto de partida, superficies diferenciadas y texto claro; no invertir automáticamente el tema claro.
- Ofrecer claro, oscuro y sistema, con sistema como predeterminada. **Aprobado [C] (2026-12-07):** recordar solo esta preferencia en `localStorage`, como única excepción a la prohibición de almacenamiento del navegador; nunca búsquedas, ubicaciones, planes, presupuestos ni otros datos del usuario.
- Verificar contraste de cada pareja real de texto/fondo, incluidos estados interactivos. No asumir que blanco sobre coral o azul es accesible; preferir carbón sobre coral, amarillo y menta cuando el contraste lo permita.
- Los colores semánticos deben acompañarse de texto o iconos comprensibles. No confundir coral de marca con error ni menta con éxito.

## 4. Tipografía

Usar **Plus Jakarta Sans** como familia principal única. Reservar fuentes alternativas para fallback del sistema. Verificar soporte de español, números y signos monetarios; utilizar archivos y licencia adecuados para web. Favorecer una carga eficiente, idealmente WOFF2 variable si está disponible y resulta conveniente.

Escala inicial para móvil (ajustable tras revisión):

| Rol | Tamaño | Peso |
| --- | --- | --- |
| Titular principal | 36–44 px | 800 |
| Título de pantalla | 28–32 px | 700 |
| Título de plan | 22–24 px | 700 |
| Subtítulo | 18–20 px | 600 |
| Cuerpo | 16 px | 400 |
| Botón | 16 px | 600 |
| Información secundaria | 14 px | 400 |
| Precio destacado | 28–36 px | 800 |

Usar jerarquía, peso y espacio antes que contenedores. Evitar mayúsculas extensas, texto comprimido, truncado de datos esenciales y tamaños fijos que impidan ampliar texto. El precio, las unidades y las condiciones deben leerse juntos. Permitir saltos de línea en nombres reales largos.

## 5. Composición, formas y componentes

### Composición abierta

No construir la aplicación como un dashboard de tarjetas. Agrupar mediante alineación, espacio en blanco, encabezados y separadores. Las cards se reservan para unidades de información que necesiten delimitarse, por ejemplo un plan destacado o una opción realmente independiente. No anidar tarjetas por defecto ni envolver cada campo o icono en una caja.

| Elemento | Tratamiento de partida |
| --- | --- |
| Formulario | Secciones abiertas, campos claros y etiquetas persistentes |
| Resultados | Lista abierta o tarjetas selectivas, sin ranking ficticio |
| Detalle | Itinerario cronológico y secciones abiertas |
| Alternativas | Lista asociada a la parada correspondiente |
| Presupuesto | Cifra protagonista con unidad y alcance explícitos |
| Intereses | Chips seleccionables, con estado visible y accesible |
| Botones principales | Cápsulas; icono solo cuando aporte significado |
| Campos y superficies | Bordes discretos, curvas moderadas |
| Separadores | Líneas finas o espacio, según contexto |
| Iconos | Familia coherente, trazos simples |
| Ilustraciones | Geométricas, planas y expresivas |

Proponer una escala de espacio pequeña y coherente (por ejemplo 4, 8, 12, 16, 24, 32 y 48 px). Radios y sombras deben responder a la función: evitar que toda la UI tenga exactamente la misma forma. Usar sombras con moderación, especialmente para separar la isla flotante del contenido. No fijar una biblioteca de componentes sin evaluar necesidad, accesibilidad y compatibilidad con el stack existente.

### Recursos gráficos

Las fotografías son complementarias, no requisito del diseño. El catálogo no garantiza imágenes verificadas de cada lugar. No usar fotos de otros establecimientos como si fueran reales ni generar imágenes que simulen documentar un lugar. Se permiten ilustraciones de actividades y formas abstractas claramente decorativas. Evitar stock genérico dominante, degradados indiscriminados, glassmorphism excesivo y ornamentación sin función.

## 6. Navegación y adaptación responsive

Plan B tiene un flujo de formulario, resultados y detalle; consultar alternativas no constituye una nueva sección permanente. No inventar favoritos, perfiles, historial persistente o pestañas para justificar un menú.

### Isla flotante contextual

En móvil, explorar una barra inferior flotante con acciones relevantes a la vista. La forma propuesta es una cápsula con una acción principal y acciones secundarias claramente identificables.

| Vista | Acción principal candidata | Secundaria candidata |
| --- | --- | --- |
| Formulario | Encontrar un plan | Según necesidad real |
| Resultados | Dame más ideas | Editar búsqueda |
| Detalle | Ver mapa, si corresponde al alcance aprobado | Volver |

La isla no es una barra de pestañas ni debe sustituir la navegación nativa del navegador. Respetar la lógica de historial existente. Si una acción está agotada o no disponible, mostrarlo de forma comprensible; no dejar controles que simulen funcionalidad inexistente.

- Reservar espacio inferior suficiente para que la isla nunca tape contenido, atribuciones, mensajes o controles.
- Considerar `safe-area-inset-bottom`, teclado virtual, zoom, pantallas pequeñas y orientación horizontal.
- No duplicar acciones visualmente ni esconder controles imprescindibles cuando aparece el teclado.
- Usar etiquetas accesibles, orden de foco lógico y áreas táctiles cómodas (objetivo de 44 × 44 px).
- En escritorio, adaptar las acciones a la composición: barra contextual integrada, lateral o flotante solo si mejora el uso. No exigir sidebar ni trasladar literalmente el patrón móvil.

### Responsive

Diseñar primero para móvil y comprobar anchos pequeños (por ejemplo 320–390 px), luego escritorio (por ejemplo 1280–1440 px). Son tamaños de referencia, no breakpoints obligatorios. Usar ancho de lectura razonable, columnas únicamente cuando aporten valor y contenido que fluya sin scroll horizontal. La aplicación debe ser usable con teclado y puntero, no solo mediante gestos táctiles.

## 7. Pantallas y flujos de F6

El agente debe contrastar estos criterios con PRODUCTO, ARQUITECTURA, ROADMAP y contratos vigentes antes de dibujar. No ampliar el alcance de F6 por una decisión estética.

### Formulario

- Presentar presupuesto, personas y origen de manera clara; reflejar correctamente las modalidades de presupuesto y origen disponibles.
- Mostrar la fecha/hora según las modalidades reales; facilitar intereses y opciones adicionales sin esconder restricciones relevantes.
- Diferenciar valores obligatorios, opcionales y predeterminados. Usar ayudas contextuales en vez de una explicación extensa inicial.
- El selector de puntos de referencia debe permitir buscar localmente y distinguir opciones ambiguas con datos reales. Si hacen falta campos adicionales o exclusiones, proponerlos antes de cambiar contratos. No inventar colonias ni fusionar catálogos sin autorización.

### Resultados

- Mostrar las condiciones activas de búsqueda, no las de una solicitud pendiente.
- Cada plan debe comunicar su propuesta de actividades y costo estimado; mostrar duración, horario, distancia y advertencias según disponibilidad y requisitos vigentes.
- No presentar un plan destacado visualmente como «el mejor» si el motor no aporta esa distinción. La diferenciación gráfica no debe inventar una puntuación o garantía.
- Generar más anexa experiencias y conserva la memoria; una nueva búsqueda aceptada sustituye la anterior. Representar agotamiento, poca variedad y límites sin prometer resultados adicionales.

### Detalle y alternativas

- Mostrar actividades en orden cronológico, con información disponible de cada lugar y traslados. Un itinerario no equivale a navegación GPS ni reserva.
- Identificar costos estimados, datos ausentes y restricciones sin ocultarlos tras decoración.
- Asociar las alternativas a la parada que se consulta; distinguir reemplazos de misma actividad y mismo propósito cuando corresponda.
- Consultar alternativas no modifica el plan, memoria ni historial. No diseñar un botón de aplicar como funcionalidad disponible si pertenece a una fase posterior.
- Mantener atribuciones visibles y acordes con las fuentes utilizadas; la selección final de teselas y condiciones legales se rige por la documentación del proyecto. No atribuir una imagen o dato a una fuente sin evidencia.

### Estados

Diseñar variantes representativas de carga inicial, carga adicional, error de validación, error de red, saturación, expiración, resultado vacío, agotamiento y poca variedad. Incluir consulta de alternativas en carga, vacía o fallida. Una búsqueda fallida conserva resultados anteriores; una tanda vacía válida de una nueva búsqueda los sustituye. No confundir saturación con falta de resultados.

Mostrar progreso indeterminado cuando no exista información real de avance. Evitar barras o porcentajes inventados. No introducir reintentos automáticos ni modificar los plazos aprobados como parte del diseño.

## 8. Comunicación y confianza

Tono casual, natural y breve, en español mexicano. Evitar humor forzado, diminutivos excesivos, emojis repetidos y jerga técnica. Los mensajes de error deben decir qué ocurrió y qué acción puede tomar la persona.

| Situación | Ejemplo orientativo |
| --- | --- |
| Inicio | ¿Qué hacemos hoy? |
| Presupuesto | ¿Con cuánto contamos? |
| Personas | ¿Cuántos somos? |
| Acción principal | Encontrar un plan |
| Resultados disponibles | ¡Ya hay plan! |
| Generación adicional | Dame más ideas |
| Consulta de reemplazos | ¿Y si hacemos otra cosa? |
| Carga | Armando tu plan… |
| Sin resultados | No encontramos un plan con estas opciones. Probemos con algo diferente. |
| Saturación | Hay muchas solicitudes en este momento. Intenta de nuevo en unos segundos. |
| Error de red | No pudimos conectar. Revisa tu conexión e intenta de nuevo. |
| Hora expirada | La hora que elegiste ya pasó. Elige otra para seguir. |
| Horario desconocido | Horario no confirmado |

Los ejemplos no son copy definitivo. No atribuir una saturación necesariamente a muchas personas: también puede deberse a carga prolongada. No mostrar «¡Ya hay plan!» si no hay resultados.

**Cinco estados de costo [C]:** publicado, estimado, gratuito confirmado, «Sin costo previsto» y desconocido, según la información real del contrato. **Un plan cuya evaluación económica es incierta no se presenta como compatible** ni se afirma que cabe en el presupuesto, que sigue siendo un parámetro fundamental de la experiencia. Mostrar MXN y si el importe corresponde al grupo o a una persona. No convertir estimaciones en precios garantizados, horarios desconocidos en cierres o aperturas confirmadas, distancias estimadas en rutas exactas ni alternativas en disponibilidad asegurada.

## 9. Accesibilidad y movimiento

Objetivo de diseño: WCAG 2.2 AA, sujeto a verificación en implementación (no constituye declaración de conformidad).

- Contraste mínimo objetivo de 4.5:1 en texto normal y 3:1 en texto grande según su definición normativa; 3:1 en elementos no textuales relevantes cuando aplique.
- Etiquetas explícitas, foco visible, navegación por teclado, orden de lectura correcto y avisos de error vinculados al campo correspondiente.
- No depender únicamente del color, del icono, del hover o de un gesto.
- Gestionar foco al navegar entre vistas y abrir/cerrar elementos superpuestos; anunciar cambios de estado relevantes sin exceso de mensajes.
- Comprobar ampliación de texto, reflow, nombres largos, ambos temas y áreas táctiles.
- Animaciones breves y funcionales (referencia inicial 120–220 ms); respetar `prefers-reduced-motion`. No animar continuamente adornos ni bloquear acciones por una transición.

## 10. Trabajo en Penpot

Usar el MCP conectado al agente de desarrollo como herramienta de diseño. Confirmar sus capacidades reales antes de prometer entregables o automatizaciones. No asumir que exporta código de producción fiel ni usar una imagen aplanada como sustituto de componentes editables.

### Primera ronda: explorar móvil

1. Leer documentación funcional y revisar contratos y estado actual.
2. Crear una página de referencia con paleta, tipografía, ejemplos de composición y marca provisional.
3. Proponer wireframes de formulario, resultados, detalle y consulta de alternativas; después aplicar la identidad visual a las composiciones principales.
4. Presentar variantes únicamente cuando exista una decisión visual relevante (por ejemplo composición de resultados o isla contextual).
5. Entregar enlaces o identificadores verificables de Penpot, capturas si es posible y una explicación breve de las decisiones y dudas. Detenerse para revisión humana.

### Segunda ronda: extender lo aprobado

Adaptar las pantallas principales a escritorio y tema oscuro. Diseñar estados representativos y componentes básicos: botones, campos, chips, separadores, iconos, lista/plan destacado e isla contextual. Usar estilos, componentes y variantes editables cuando aporten reutilización real. No construir una biblioteca exhaustiva ni representar cada combinación de estados.

### Tercera ronda: implementación

Solo después de aprobación explícita de las pantallas, acordar la división técnica de F6. Implementar en Astro, React y Tailwind respetando el reducer, hooks, contratos y navegación existentes. Penpot guía el aspecto; el repositorio gobierna comportamiento y datos. Retirar la página técnica temporal de F5 conforme al ROADMAP.

## 11. Criterios de revisión visual

Antes de autorizar código, verificar:

- La marca se reconoce sin depender de fotografías, tarjetas repetidas o adornos excesivos.
- Las acciones principales son evidentes y el flujo se entiende sin explicación técnica.
- Los campos y resultados representan el alcance real; no hay funciones ficticias.
- La isla contextual aporta utilidad, no tapa contenido ni exige secciones inventadas.
- Los modos claro y oscuro son coherentes y las parejas de color se comprueban.
- Los diseños móviles y de escritorio se adaptan, no son una ampliación literal.
- Costos, horarios, incertidumbre y atribuciones son comprensibles.
- Los estados de carga, error y ausencia de resultados tienen una salida clara.
- Se utilizan componentes editables y reutilizables de manera proporcionada.

## 12. Fuera de alcance y decisiones pendientes

No se aprueba mediante este documento un logotipo o eslogan final, una biblioteca de componentes concreta, un proveedor de mapas, cambios de contratos o nuevas funcionalidades. Tampoco se modifican los límites del servidor ni se implementa escalado, balanceo o protección contra abuso; esas evaluaciones corresponden a las fases previstas en ROADMAP.

Los tamaños, colores, composición de escritorio, ubicación de los controles y tratamiento de puntos ambiguos se validaron en Penpot ([§13](#13-decisiones-consolidadas-de-las-exploraciones-2026-12-07)). Si se modifica una decisión aprobada, actualizar este documento tras aprobación humana.

No confundir un boceto visual aprobado con el cierre técnico de F6. La implementación deberá verificarse con datos reales, navegador, accesibilidad y criterios funcionales vigentes.

## Anexo: criterios vigentes del documento anterior

Se conservan de la versión aprobada el 2026-12-06 porque no son identidad visual y este documento no los sustituye. Si alguno ya no aplica, se retira con aprobación.

- **Cabecera y flujo:** la ubicación vive en la cabecera, con pantalla inicial de permiso cuando corresponda ([PRODUCTO §2.1](PRODUCTO.md#21-generar-planes-flujo-principal-c)); los estados de ubicación, resultados, personalización y plan compartido siguen [PRODUCTO §2](PRODUCTO.md#2-flujos).
- **Honestidad:** «publicado» no es «verificado»; los supuestos (transporte excluido, distancias en línea recta, disponibilidad no verificada) se comunican una sola vez; sin urgencia artificial. Con presupuesto $0 se recuerda que llegar puede costar.
- **Formatos:** montos en MXN `es-MX` (`$1,500`, rangos `$400 – $650`), duraciones como «2 h 30 min», `tabular-nums` en horas y montos, tamaños en `rem`, zoom nunca desactivado y `lang="es-MX"`.
- **Etiquetas de confianza** (redacción **[P]**): «Precio publicado», «Estimado», «Sin costo previsto», «Precio desconocido», «Horario no confirmado», «Disponibilidad no verificada», «Orientado a adultos», «+18» (pendiente: no se muestra sin restricciones de edad confirmadas, y la falta de información no confirma que se admitan menores).
- **Mapa:** solo bajo demanda, también en escritorio.
- **Implementación:** controles nativos cuando sean adecuados; Tailwind con un solo `src/styles/global.css` (`@import "tailwindcss" source("../");` y tokens en `@theme`), sin `tailwind.config.js` ni `@apply` por defecto; un componente se extrae solo ante repetición real.

## 13. Decisiones consolidadas de las exploraciones (2026-12-07)

Penpot: páginas 01 y 02 (exploraciones móviles), 03 (ajustes, ubicación, mapa, estados y oscuro móvil), 04 (escritorio e intermedio) y 05 (tema y componentes).

### Aprobado [C]

La segunda exploración móvil es la referencia visual.

- Composición abierta; experiencias identificadas con bloques de color ligeramente inclinados; numeración de paradas con color constante.
- Menta como único color de selección de intereses, con marca y borde. Botón coral único en el formulario.
- Isla carbón con acción coral en resultados y detalle, contorno de 4 px y sombra reducida.
- Itinerario como línea temporal; información del establecimiento desplegable; alternativas dentro de su parada en un contenedor menta, máximo tres, con carga, vacío y error propios. Un solo desplegable abierto por parada; pueden estar abiertos en paradas distintas.
- Estados económicos diferenciados por texto, forma e icono.
- **Formulario:** presupuesto vacío al inicio y distinto de $0; «Busco algo sin gastar»; lápiz de edición ligero; ubicaciones largas se recortan en la cabecera. Tiempo disponible: sin especificar (predeterminado, no significa infinito), 1, 2, 3, 4 o 6 h, u otra duración dentro de los límites del contrato.
- **Resultados:** se puede abrir el detalle tocando toda la experiencia; el encabezado se adapta a la búsqueda y a lo que realmente se conoce; al pedir más ideas se acumulan sin perder la posición y el foco pasa a la primera nueva.
- **Detalle:** el cambio de día se rotula; la hora sugerida se distingue de la publicada; el origen se representa según GPS, punto o municipio (en municipio no hay salida).
- **Alternativas:** la distancia nombra desde dónde se mide; el costo de la parada se separa del costo del plan; sin colores buenos o malos por durar más o menos; reintento manual.
- **Isla móvil:** el espacio inferior sigue la altura real de las acciones; respeta áreas seguras; pasa al flujo o apila las acciones cuando el teclado, 320 px o el texto ampliado lo exigen. Se verifica en navegadores reales durante la implementación.

### Aprobado al cerrar el diseño [C]

Con los ajustes pedidos al aprobar. **Donde Penpot difiera, manda este documento:** D1 (formulario de escritorio), D3 (detalle), la posición móvil del control de tema y el rótulo «pendiente» de L4 son anteriores a estos ajustes.

- **Escritorio (1280):** formulario en dos columnas (presupuesto y personas; intereses, opciones y botón en el flujo), con los mismos elementos gráficos del formulario móvil; resultados en tres columnas separadas por líneas, que se acumulan por filas; la isla se mantiene centrada. Sin sidebar ni pestañas.
- **Detalle:** sin mapa, una columna de anchura de lectura controlada, sin reservar espacio vacío; itinerario y mapa en dos columnas solo cuando se pide el mapa y hay espacio.
- **Intermedio (768):** resultados en dos columnas; formulario y detalle en una columna, como en móvil.
- En cualquier tamaño están todas las actividades y toda la información funcional.
- **Ubicación:** pantalla de permiso con una sola acción principal (la pista para elegir a mano abre el selector, y mientras se obtiene la posición hay «Elegir sin esperar»); con permiso denegado, error o fuera de cobertura, el punto y los municipios se eligen en la propia pantalla (ajustes de F6.3); selector como vista en móvil y panel anclado a la cabecera en escritorio; homónimos con dirección cuando existe y «Ver en otro mapa», sin inventar diferencias. Además, mapa de desambiguación bajo demanda con los puntos de referencia existentes; no permite elegir coordenadas arbitrarias ([PRODUCTO §2.7](PRODUCTO.md#27-mapa-complementario-c)).
- **Mapa del plan:** dentro del detalle, marcadores numerados, sin líneas ni punto de partida, panel del marcador seleccionado y atribución visible. Implementado en F6.6.2: «Ver mapa» en la isla; dos columnas en escritorio (mapa fijo a la derecha) y mapa sobre el itinerario en pantallas estrechas; marcador seleccionado con anillo; «Ver en el mapa» y «Ver en el itinerario» llevan de uno a otro.
- **Mapa de desambiguación:** dentro del selector, solo con 2 a 8 resultados; números como los de la lista, panel del punto seleccionado con «Elegir este punto» y «Ver en otro mapa»; se cierra con el panel.
- **Fallos del mapa:** aviso con título y detalle en el recuadro, sin marcadores sueltos; «Intentar de nuevo» solo cuando sirve; el itinerario y los enlaces externos siguen igual.
- **Tema:** control «Sistema / Claro / Oscuro» en la cabecera compartida de las vistas principales; sistema es la predeterminada y `localStorage` guarda solo esta preferencia. En pantallas de menos de 768 px se abre desde un botón de la cabecera (F6.2, aprobado visualmente el 2026-12-07). El icono de ese botón representa la preferencia elegida, no el tema que resulta: monitor (sistema), sol (claro) o luna (oscuro).
- **Oscuro:** mismos acentos con texto carbón sobre ellos; la isla pasa a superficie elevada con borde; la selección segmentada se invierte. El mapa (OpenFreeMap, estilo Liberty) es claro también en el tema oscuro: no se usa el estilo Dark, de contraste bajo; su atribución lleva fondo claro propio.

### Tokens medidos [C]

| Rol | Claro | Oscuro |
| --- | --- | --- |
| Fondo | `#FFF8EE` | `#1A1917` |
| Texto | `#212121` (15.3:1) | `#F5EFE4` (15.4:1) |
| Texto secundario | `#5C5750` (6.8:1) | `#BDB5A8` (8.7:1) |
| Enlace y foco | `#2456C4` (6.2:1) | `#8FB4FF` (8.5:1) |
| Borde de control | `#8A8378` (3.6:1) | `#7E776B` (4.0:1) |
| Línea decorativa | `#E7DECF` | `#38352F` |
| Selección tenue | `#E3F7F1` | `#173A31` |
| Error | `#B3261E` (6.2:1) | `#FF8A80` (7.7:1) |
| Isla | `#212121` | `#34312B`, borde `#57524A` |

Texto carbón sobre coral 5.7:1, amarillo 11.3:1 y menta 7.7:1; el azul queda para recursos decorativos. Contraste calculado sobre los valores; desde F6.2 lo comprueba `tests/tokens.test.ts` sobre los de `src/styles/global.css`. Las pantallas finales siguen sin auditar.

### Componentes mínimos

Botón principal, botón de contorno, enlace de acción, isla, chip, control segmentado, número de parada, bloque de familia, estado de costo (cinco), campo, aviso con acciones. Están dibujados en la página 05; no son componentes de biblioteca de Penpot.
