# Diseño de interfaz

Base: [PROYECTO.md §5](../PROYECTO.md#5-experiencia-de-usuario) y las reglas de [PRODUCTO.md §2](PRODUCTO.md#2-flujos). Dirección visual **aprobada el 2026-12-06 [C]**: es una dirección, no un diseño exhaustivo ni un prototipo; los detalles se ajustan durante el desarrollo respetando estos criterios, y las cantidades indicadas (tokens, tamaños, iconos, breakpoints) **no son límites rígidos**: pueden cambiar cuando las pruebas de interfaz lo justifiquen. Los valores concretos marcados **[P]** se comprueban al implementar. Sin sistema de diseño complejo, UI kit, biblioteca de componentes, múltiples temas ni dependencias nuevas.

## 1. Principios

- **Mobile-first.** Diseñar para 360 px de ancho y ampliar. Una columna en móvil.
- **Resultado rápido.** Solo ubicación (en la cabecera), presupuesto y personas son necesarios antes del primer resultado; las opciones avanzadas permanecen plegadas.
- **Honestidad visible.** Plan B recomienda, no garantiza. Cada costo dice si es publicado, estimado, gratuito (confirmado o «Sin costo previsto») o desconocido; cada horario, si fue solicitado, publicado por una fuente, sugerido o desconocido. «Publicado» **no** es «verificado», y la fecha de consulta de un dato **no** confirma que el establecimiento esté abierto. Los supuestos (transporte excluido del presupuesto, distancias en línea recta, traslados como reservas orientativas, disponibilidad no verificada) se comunican **una sola vez** cuando corresponde, sin repetirlos en cada tarjeta.
- **Alternativas a mano.** Las alternativas de cada actividad se consultan sin rehacer el plan, para cuando algo esté cerrado, lleno o no convenza.
- **Poca carga visual.** Pocas tarjetas, jerarquía tipográfica clara, sin carruseles ni efectos. Plan B no debe parecer un directorio comercial, una aplicación de promociones ni una colección saturada de tarjetas, bordes, etiquetas o elementos decorativos.
- **Nada de urgencia artificial.** Sin «¡últimos lugares!» ni conteos que la fuente no confirme.
- **Lo secundario, después.** Divulgación progresiva: lo necesario para elegir en la lista; el resto en el detalle.

## 2. Dirección visual [C]

**Identidad.** Sobria, cálida y utilitaria. Wordmark sencillo «Plan B» en texto (sin logotipo definitivo). Sin fotografías, ilustraciones ni elementos decorativos innecesarios por ahora. Tuteo en español neutro; formatos regionales es-MX. Modo oscuro: **pospuesto**.

**Tipografía.** Fuente del sistema (una sola familia). Texto principal de **18 px** (nombres, datos y cuerpo de resultados e itinerario) y texto secundario de **16 px**; solo notas legales o muy secundarias pueden ser menores y nunca por debajo de lo legible. Jerarquía simple (título de pantalla, título de experiencia o actividad, texto, secundario) con `rem` para respetar las preferencias del usuario, interlineado holgado y `tabular-nums` en horas y montos. Nunca se desactiva el zoom del usuario.

**Paleta [P].** Propia, definida con **tokens semánticos** (fondo, superficie, texto, texto suave, acento, borde de campo y colores de aviso, error y confirmación con su fondo) en el bloque `@theme` de Tailwind; puede expresarse en OKLCH si resulta conveniente, conservando apariencia y contrastes. Sin escalas completas de colores. Valores iniciales de referencia:

| Token | Valor inicial | Uso |
|---|---|---|
| fondo / superficie | `#FAF8F5` / `#FFFFFF` | Fondo de página; tarjetas y campos |
| texto / texto suave | `#1F2328` / `#4A4F57` | Texto principal; secundario |
| acento | `#0B5C66` | Botón primario (texto blanco), enlaces, foco |
| borde de campo | `#8C867C` | Bordes de controles |
| aviso | texto `#6B4200` sobre `#FFF3D6` | Incertidumbre, cierre próximo |
| error | texto `#9B1C1C` sobre `#FDECEC` | Errores de validación y técnicos |
| confirmado | texto `#1B5E35` sobre `#E6F3EA` | Gratuidad confirmada |

Contraste (cálculo con la fórmula WCAG; **no sustituye la comprobación en el producto**): los pares de **texto** (principal, suave, acento y blanco sobre acento, avisos) resultan entre 6.8:1 y 15.8:1 frente al mínimo de **4.5:1** para texto; los **componentes** (borde de campo, indicador de foco) se miden contra el mínimo de **3:1** (≈3.4–3.6:1 el borde sobre fondo y superficie; el acento supera 7:1). Estos requisitos son distintos y se verifican por separado al implementar. Ningún estado depende solo del color: se acompaña de icono y texto.

**Espaciado.** Escala de 4 px de Tailwind, **holgado**, con un ritmo corto (grupo, elementos, bloques, secciones) y márgenes laterales de 16 px; contenido en una columna centrada de ancho acotado.

**Componentes básicos.** Controles **nativos** cuando sean adecuados (`input`, `radio`, `checkbox`, `details`, `button`, `a`) y componentes pequeños solo ante repetición real, con clases directas de Tailwind (sin `@apply` por defecto): botón (primario, secundario, de texto), campo (etiqueta, ayuda y error), aviso (informativo, advertencia, error), tarjeta de experiencia (una sola variante, **sin borde y sombra a la vez**) y etiqueta (solo para lo no habitual: incierto, «Orientado a adultos», «+18», «Bloqueada», «Modificada»). **Iconos SVG sencillos** en línea, sin dependencia. Una **acción primaria** claramente identificable por pantalla; áreas táctiles amplias.

## 3. Pantallas

| Pantalla | Contenido mínimo | Versión |
|---|---|---|
| Planificador (`/`): cabecera y formulario | Cabecera con «Plan B» y el control de ubicación (GPS, punto de referencia o municipio); pantalla inicial sencilla de permiso cuando corresponda; presupuesto vacío con Total/Por persona y equivalencia; personas (1); intereses visibles con «Sorpréndeme»; opciones avanzadas plegadas; botón «Generar planes» sin barra fija | Primera |
| Resultados | Cabecera compacta de la solicitud con «Editar»; lista de tarjetas (tres por generación); «Generar más» al final; estados de pocos o ningún resultado | Primera |
| Detalle | Itinerario vertical; información económica y desglose; advertencias; alternativas; información del establecimiento; mapa complementario bajo demanda; procedencia y atribuciones | Primera |
| Personalización | Acciones por actividad (alternativas, bloquear, quitar un complemento), regenerar parcialmente, restaurar el original | MVP público |
| Plan compartido (`/p/…`) | El mismo detalle en solo lectura, con aviso visible de posibles cambios y «Encontrar mi propio plan» | MVP público |
| Avisos legales y atribuciones | Privacidad, términos, atribuciones de datos y mapas | Lanzamiento |
| Agenda | Pospuesta; los eventos no están en los planes iniciales | — |

### 3.1 Formulario

Mantiene todas las decisiones funcionales ([PRODUCTO §2.1](PRODUCTO.md#21-generar-planes-flujo-principal-c)) y **no añade campos**: ubicación en la cabecera, presupuesto vacío con modalidad Total, una persona, ocho intereses habilitados y «Sorpréndeme», y opciones avanzadas plegadas (fecha y hora, tiempo máximo, menores, radio con origen preciso y «Caminando» desactivado). Debe completarse rápido desde un teléfono. Las validaciones aparecen junto a cada campo, un error no impide editar otros y, si falta la ubicación, se facilita resolverla desde la cabecera. Los errores se anuncian con `aria-live`.

### 3.2 Resultados

Una columna de tarjetas resumen con divulgación progresiva. Cada tarjeta responde qué voy a hacer, cuánto podría costarme, cuánto tiempo necesito y, con origen preciso, qué tan lejos empieza:

- Identidad de la experiencia (título basado en la plantilla) y actividades en orden.
- Duración orientativa y resumen económico. **No se describen todos los costos como aproximados**: se distinguen publicados, estimados con respaldo, gratuitos (confirmados o «Sin costo previsto») y desconocidos; nunca un $0 cuando el costo se desconoce.
- Distancia en línea recta hasta la primera actividad, solo cuando existe un origen preciso.
- Advertencias relevantes, compactas y sin un máximo rígido por tarjeta: **no se impone una sola línea de incertidumbre si ocultaría información importante**.

El título de la solicitud y las limitaciones generales aparecen una vez. «Generar más» es una acción explícita que añade debajo sin reemplazar; al volver del detalle se conserva el desplazamiento.

### 3.3 Detalle e itinerario

Itinerario vertical con hora orientativa (tabular), nombre y actividad, y debajo precio y horario con su tipo. Se mantiene la distinción entre: **hora solicitada**, **hora sugerida**, **duración estimada**, **horario habitual publicado**, **margen de desplazamiento** («Margen de traslado»), **espera** (visible, no presentada como actividad) e **información desconocida**. «Caminando» no es un modo de transporte verificado y no se afirma que una distancia corta sea transitable. Información secundaria en divulgación progresiva (sin una sección por cada tipo de dato). Acciones por actividad como botones de texto. Mapa **solo bajo demanda y complementario, también en escritorio**: no se carga Leaflet ni se solicitan teselas automáticamente por disponer de una pantalla grande; en `lg` el detalle puede pasar a dos columnas (itinerario y mapa), con el mapa cerrado hasta que el usuario lo abre; sin él, todo sigue disponible.

### 3.4 Personalización (MVP público)

Las acciones son botones de texto con icono y texto, no solo color. Una actividad bloqueada se marca como tal (icono y texto «Bloqueada») y sus acciones de reemplazo o retirada no están disponibles hasta desbloquearla. La experiencia modificada se indica discretamente. «Restaurar original» describe antes de aplicar qué se limpia (bloqueos y retiradas) y, si la revalidación falla, informa y conserva lo actual. Los avisos al perder experiencias modificadas o bloqueadas al lanzar una búsqueda nueva son breves.

### 3.5 Vista compartida

Reutiliza el componente de detalle sin acciones de edición. Aviso visible (redacción ajustable al implementar), por ejemplo: «Este itinerario se guardó en el enlace. Precios, horarios y disponibilidad pueden haber cambiado.». Cabecera «Plan compartido · creado el …». No presenta una experiencia pasada como caducada automáticamente; para una fecha pasada indica que estaba prevista para ese momento. Distingue pasada, información actual insuficiente, incompatible hoy, establecimiento ya no disponible, enlace inválido y contenido manipulado. **No afirma que el enlace sea privado** por llevar `noindex`. Acción primaria: «Encontrar mi propio plan».

## 4. Estados

Toda vista con datos remotos debe contemplar:

| Estado | Comportamiento |
|---|---|
| Cargando | Texto («Buscando planes…») en una región `aria-live="polite"`, sin bloquear el formulario; no solo un indicador gráfico |
| Pocos resultados | Mostrar los que haya sin rellenar; ofrecer ajustes concretos como acciones explícitas |
| Sin resultados | Explicar solo causas fundamentadas (presupuesto, fecha u horario, radio cuando aplica, tiempo máximo, cobertura); **los menores y los intereses nunca son la causa**; no sugerir ampliar un radio que el modo de ubicación no usa; nunca ajustar en silencio |
| Agotamiento, límite de búsqueda, falta de variedad o límite de memoria | Mensajes distintos entre sí; «No encontramos más experiencias con esta búsqueda» no afirma que no existan; con límite de memoria se conservan las experiencias y se ofrece una búsqueda nueva |
| Permiso de ubicación denegado o error | Búsqueda manual desde la cabecera, sin mensaje alarmante |
| Fuera de cobertura | Informar y permitir explorar manualmente una región compatible; nunca cambiar la ubicación en silencio |
| Error técnico | Aviso con «Reintentar»; **no destruye los resultados existentes ni se presenta como ausencia de experiencias**; se conserva lo escrito |
| Actividad sin alternativas compatibles | Decirlo; no rellenar con incompatibles |
| Mapa no disponible | Aviso discreto; el itinerario, la información y los enlaces externos siguen disponibles |
| Enlace compartido inválido, manipulado, antiguo o con un establecimiento ya no disponible | Pantalla clara con acceso al formulario; sin inventar nombres ni datos |
| Presupuesto $0 | Recordar que llegar a los lugares puede costar (el transporte no está incluido) |
| Experiencias que pierden vigencia | Tratamiento visual **pendiente** [?]; no se actualizan solas |

## 5. Componentes y contenido

- Montos siempre en MXN con formato `es-MX` (`$1,500`); rangos como `$400 – $650`. Horas y duraciones legibles («2 h 30 min»).
- Etiquetas y textos de confianza consistentes, redacción **[P]** que se fija al implementar: «Precio publicado», «Estimado», «Sin costo previsto», «Precio desconocido», «Horario no confirmado», «Disponibilidad no verificada», «Orientado a adultos», «+18». Nunca solo con color.
- Islas React: una principal (`Planificador`) con cabecera de ubicación, formulario, resultados y detalle, y una pequeña para la vista compartida; el resto, HTML renderizado en el servidor. El mapa se carga bajo demanda. Los archivos `.astro` son delgados.

## 6. Móvil y escritorio

Diseño mobile-first con una columna centrada para formulario y resultados en todos los tamaños; el detalle puede ofrecer dos columnas en escritorio. Sin menú ni navegación compleja: la cabecera lleva «Plan B» y la ubicación; el pie, el acceso a «Acerca de los datos» (avisos y atribuciones). Los breakpoints se definen con Tailwind y se ajustan con las pruebas de interfaz.

## 7. Accesibilidad

Objetivo: **WCAG 2.2 nivel AA** como criterio de diseño e implementación. Una propuesta visual o un cálculo de contraste **no demuestran por sí solos el cumplimiento**: se comprueba con pruebas representativas (teclado, lector de pantalla en un dispositivo real, zoom, reflujo, móvil).

- Contraste: 4.5:1 en texto normal y 3:1 en texto grande; 3:1 en componentes, bordes y estados de foco (criterios distintos, verificados por separado).
- Etiquetas visibles y asociadas; errores junto al campo, anunciados y comprensibles.
- Navegación completa con teclado, foco visible y orden lógico; al cambiar de vista, el foco va al encabezado sin interferir con la restauración del desplazamiento.
- Lectores de pantalla: roles y nombres correctos; número de resultados anunciado; el mapa es complementario y toda su información está en texto.
- Reflujo a 320 px y zoom hasta 200 % sin pérdida de contenido o función.
- Áreas táctiles de al menos 44 × 44 px (la meta de WCAG 2.2 es 24 × 24 px; se mantiene la más amplia).
- No depender solo del color; respetar `prefers-reduced-motion` (animaciones solo cuando se admiten).
- `lang="es-MX"` en el documento.

## 8. Tailwind CSS

Tailwind 4.3.5 con `@tailwindcss/vite` (comprobado en F1). Un solo archivo global de estilos, `src/styles/global.css`, con `@import "tailwindcss" source("../");` (detecta clases solo en `src/`) y un bloque `@theme` con tokens semánticos; **clases directas de Tailwind en los componentes**, sin `tailwind.config.js`, plugins, escalas completas de colores ni bibliotecas de componentes. Se extrae un componente solo cuando la repetición es real. El peso del paquete cliente se mide cuando exista una implementación representativa.
