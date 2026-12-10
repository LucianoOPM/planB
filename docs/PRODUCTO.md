# Producto

Resumen operativo de [PROYECTO.md](../PROYECTO.md) y **fuente de las reglas funcionales del MVP** aprobadas en la planificación del 2026-12-06 (plantillas, selección, economía, tiempo, desplazamientos, diversidad, alternativas, personalización, planes compartidos, mapa y formulario). Ante cualquier diferencia manda `PROYECTO.md`. El diseño técnico está en [ARQUITECTURA.md](ARQUITECTURA.md), la interfaz en [DESIGN.md](DESIGN.md) y el orden de implementación en [ROADMAP.md](ROADMAP.md).

Leyenda: **[C]** decisión aprobada · **[P]** parámetro provisional o propuesta: hipótesis que se calibra con pruebas y mediciones, no un requisito · **[?]** pendiente · **[X]** pospuesto o fuera del alcance inicial. Lo que no aparece como [C] no está aprobado. Los valores de [§5](#5-parámetros-provisionales-y-pendientes) son hipótesis de partida.

## 1. Alcance del MVP

Definición del producto: [PROYECTO.md §2](../PROYECTO.md#2-definición-del-producto) **[C]**. Incluido y excluido: [PROYECTO.md §4](../PROYECTO.md#4-alcance-del-mvp) **[C]**.

Plan B da **recomendaciones, no garantías**, y las **alternativas** compatibles son parte central de cada plan. El catálogo es un recurso para generar planes; no se exige información completa de cada lugar.

Recordatorio de exclusiones que más tientan a colarse: cuentas, favoritos o historial persistente, portal de establecimientos u organizadores, panel administrativo, reservaciones, disponibilidad de mesas, aforo o boletos, pagos o intermediación, monitoreo en tiempo real, cartelera independiente de eventos (pospuesta), notificaciones, clima, navegación GPS, reseñas propias. No crear tablas, permisos, integraciones ni endpoints para ellas ([PROYECTO.md §3](../PROYECTO.md#3-decisiones-consolidadas)).

### Dos versiones **[C]**

- **Primera versión funcional** (el núcleo, se desarrolla primero): ubicación, formulario de preferencias, generación basada en plantillas, resultados, detalle del itinerario, «Generar más», alternativas **consultables** (no aplicables), información de los establecimientos, mapa complementario, avisos y atribuciones. La reevaluación individual puede incorporarse si no complica esta versión.
- **MVP público** (después del núcleo): añade reevaluación, aplicar alternativas, retirar complementos, bloquear y desbloquear, regeneración parcial, restaurar el original y **planes compartidos**.

### Pospuesto o fuera del alcance inicial **[X]**

Eventos dentro de los planes (el modelo de datos los admite; no hay fuente autorizada), IA, proveedores externos de rutas, autenticación y cuentas, PWA instalable (opcional, no requisito), modo explícito para explorar toda la zona metropolitana, añadir actividades manualmente, usar un plan compartido como punto de partida de una búsqueda, calendarios de feriados, deporte y eventos como intereses visibles (ocultos por configuración), cartelera independiente de eventos.

## 2. Flujos

### 2.1 Generar planes (flujo principal) [C]

Solo **ubicación, presupuesto y personas** son obligatorios para obtener resultados. No se añaden campos sin una necesidad funcional concreta; el formulario debe completarse rápido desde un teléfono.

| Campo | Valor inicial | Reglas |
|---|---|---|
| Ubicación (en la **cabecera**, fuera del formulario) | Según el permiso | Tres modos, siempre distinguidos: GPS; punto de referencia con coordenadas; municipio como zona general |
| Presupuesto | Vacío (sin importe ficticio) | Pesos enteros, normalizados a un **límite grupal en centavos**. Modalidad **Total** (predeterminada) o **Por persona**, con la equivalencia visible. Se permite $0 (con un acceso sencillo tipo «Busco algo sin gastar» [P]) |
| Personas | 1 (incluye al propio usuario) | Entero positivo |
| Intereses (visibles, opcionales) | «Sorpréndeme» | [§2.4](#24-intereses-del-usuario-c) |
| *Opciones avanzadas (plegadas)* | | |
| Fecha y hora | «Hoy, desde ahora» | Tres modos: **hoy, desde ahora**; fecha y hora indicadas; fecha futura sin hora. No se aceptan fechas ni horas ya transcurridas: una hora indicada que ya pasó, o una fecha sin hora que ya llegó (hoy o antes), responde «hora expirada», sin sustituirla por otra ni reutilizar la memoria con condiciones distintas, y el usuario la actualiza o elige otra. Anticipación máxima: 30 días |
| Tiempo máximo disponible | Sin especificar | Opcional; es un máximo, no un objetivo que deba rellenarse. Una duración corta pero válida no es un error de formulario |
| Menores | Sin especificar | Cantidad opcional (nunca mayor que el total; no se corrige en silencio). Se distingue «sin menores», «cantidad indicada» y «composición no especificada». No se piden edades |
| Radio | Según origen | Solo con origen preciso (GPS o punto de referencia); 1, 3, 5, 10, 20 o 50 km. No modifica la cobertura geográfica |
| Caminando | Desactivado | Preferencia de proximidad, no un modo de transporte ([§3.6](#36-tiempo-horarios-y-desplazamiento)) |

Descartados del MVP: tipo de compañía, selector de franja horaria y selector completo de medios de transporte (el motor no los aprovecha de forma útil).

**Ubicación [C].**

- **Permiso:** pantalla inicial **sencilla** (explicación breve y una acción), sin onboarding de varios pasos. Concedido: se obtiene la ubicación sin mostrar la bienvenida; pendiente: se muestra la pantalla; denegado, error o fuera de cobertura: se elige un punto de referencia o un municipio en esa misma pantalla, con una pista breve para reactivar el permiso si se denegó. Solo `getCurrentPosition` con precisión normal; sin `watchPosition`. No se rastrea la posición.
- **Cabecera:** un control discreto muestra la ubicación detectada y permite cambiarla. Si falta al pedir planes, se facilita resolverla desde la cabecera en lugar de mostrar un error [P].
- **Punto de referencia:** parques, plazas, playas, patrimonio, cultura, centros comerciales y mercados del catálogo, como puntos con una responsabilidad geográfica distinta de la de una actividad recomendada (no se fija a una categoría recreativa). Lista acotada y búsqueda de texto; sin geocodificadores externos ni coordenadas inventadas de colonias, códigos postales o direcciones; no se exponen registros pendientes, excluidos o no aptos para consulta pública.
- **Solo municipio:** no se inventan coordenadas ni se usan centroides; no se calcula traslado inicial ni distancia a la primera actividad; **no hay radio**; todas las actividades quedan dentro del municipio; se informa que la duración no incluye el traslado hasta el primer establecimiento. Con GPS o punto de referencia sí se pueden cruzar límites municipales dentro del radio y la cobertura.
- **Cobertura geográfica ≠ disponibilidad cercana.** Se determina con los polígonos municipales del INEGI (con la tolerancia costera de 300 m ya aprobada para la normalización, [ARQUITECTURA §3.1](ARQUITECTURA.md#31-especificación-del-catálogo-c)), comprobada en el navegador y repetida en el servidor; para la ubicación del usuario, la tolerancia vale solo frente a la costa marítima ([ARQUITECTURA §3.2](ARQUITECTURA.md#32-cobertura-de-la-ubicación-y-acceso-de-la-aplicación-c)). Un usuario cubierto con pocas opciones cerca recibe menos planes y una explicación.
- **Puntos de referencia** (búsqueda manual) **[C]**: lugares con coordenadas, recomendables o contextuales, que sirven para orientarse: parques, plazas, playas, malecones, áreas naturales, marinas y muelles, monumentos, sitios históricos, zonas arqueológicas, templos, museos, galerías, centros culturales, teatros, auditorios, bibliotecas, centros comerciales y mercados. Servir de punto de referencia **no** convierte a un lugar en candidato a recomendación. Solo se listan los que están dentro de la cobertura.
- **Fuera de cobertura:** se informa y se permite explorar manualmente una región compatible. **Nunca se cambia la ubicación en silencio** ni se asume otro municipio.
- **Privacidad:** las coordenadas viven solo en memoria del cliente y viajan en el cuerpo de las solicitudes que las necesitan; nunca a PostgreSQL, registros, enlaces ni IA. El redondeo de coordenadas **no está aprobado**: no se presenta como garantía de anonimización.

**Validaciones [C].** Junto a cada campo, accesibles y comprensibles; un error no impide editar otros campos; la validación definitiva está en el servidor. Se distinguen información obligatoria, restricciones funcionales, preferencias, información contextual y límites técnicos de seguridad. Los límites de entrada **[C]** están en [§5](#5-parámetros-provisionales-y-pendientes).

**Edición de búsquedas [C].** Editar conserva los valores anteriores; editar sin ejecutar no cambia resultados ni memoria. Una solicitud ejecutada con cambios efectivos reinicia resultados, semilla y memoria (una modalidad económica distinta con el mismo límite grupal no es un cambio efectivo). Si se perderían experiencias modificadas o bloqueadas, se informa brevemente antes; sin confirmaciones en búsquedas normales.

### 2.2 Agenda de eventos — pospuesta

La cartelera independiente queda fuera del MVP (2026-12-05) **[X]**; los eventos tampoco se usan en los planes iniciales por falta de fuente autorizada. Lo definido antes (exploración sin presupuesto, «planear alrededor de este evento») se conserva en [PROYECTO.md §5](../PROYECTO.md#5-experiencia-de-usuario) solo como referencia si se retoma.

### 2.3 Plan compartido (MVP público) [C]

Reemplaza el identificador aleatorio persistido y el *snapshot* completo previstos antes: **no hay persistencia ni tabla `shared_plans`**. El enlace es **autocontenido** y firmado ([ARQUITECTURA §5](ARQUITECTURA.md#5-interfaces)).

- **Contenido:** plantilla, establecimientos (por `record_id`), orden de actividades, fecha prevista, **inicio y duración orientativos de cada actividad**, total de participantes, fecha de creación e identificador de versión del formato. Se comparte la versión actual de la experiencia, original o modificada.
- **Excluido:** coordenadas, origen, punto de referencia, radio, presupuesto, intereses, cantidad de menores, semilla, memoria, bloqueos, original, historial, alternativas consultadas, nombres y texto libre del usuario.
- **Vista pública** de solo lectura, sin cuenta: reutiliza el detalle normal, con datos **actuales** del catálogo, distinguidos del itinerario compartido; sin consultar fuentes en tiempo real. Muestra un aviso visible de posibles cambios en precios, horarios y disponibilidad. No afirma que se ajuste al presupuesto de nadie ni que un precio «cambió»; el traslado inicial del creador no se transfiere al destinatario; el transporte sigue fuera del presupuesto.
- **Experiencias antiguas o incompatibles:** una experiencia compartida no desaparece por haber pasado su fecha ni por perder compatibilidad. Se distinguen: pasada (se indica la fecha prevista, sin reinterpretarla como «ahora»), información actual insuficiente, actualmente incompatible, establecimiento que ya no está en el catálogo (se informa sin inventar su nombre), enlace inválido y contenido manipulado. Nunca se sustituyen establecimientos ni horarios automáticamente.
- **Clasificación al abrir:** recomendable, se muestra normal; contextual, informativo si sigue apto para publicación; pendiente, no como recomendación vigente; eliminado, «ya no disponible»; excluido por motivos que impiden publicarlo, no se muestran sus datos. Un enlace no es un mecanismo para acceder a información no apta para consulta pública.
- **Sin caducidad artificial, sin revocación individual y sin promesa de permanencia.** Acción «Compartir» en el detalle (copiar enlace, menú nativo si existe, alternativa funcional) con una nota breve de qué datos se comparten. «Encontrar mi propio plan» lleva al formulario.
- La decisión definitiva del formato depende de la estabilidad de `record_id` entre ediciones y de la revisión legal de los catálogos ([§5](#5-parámetros-provisionales-y-pendientes)).

### 2.4 Intereses del usuario [C]

El usuario puede indicar opcionalmente qué le apetece hacer. Selección múltiple sobre **ocho intereses habilitados**:

Comer · Conocer la ciudad · Divertirse · Relajarse · Arte y cultura · Salir de noche · Aire libre · Compras.

Deporte y eventos permanecen en el vocabulario ([ARQUITECTURA §3.1](ARQUITECTURA.md#31-especificación-del-catálogo-c)) pero **ocultos por configuración** en la interfaz pública.

- Por defecto: **«Sorpréndeme»** (ningún interés seleccionado).
- Los intereses **priorizan, no restringen**: aumentan la afinidad de los candidatos afines, pero no excluyen al resto. Un plan de «Conocer la ciudad» puede incluir una comida complementaria.
- Las restricciones duras son presupuesto, fecha y horario, ubicación y radio. Los intereses nunca las relajan; **los menores no son una restricción** ([§3.4](#34-selección-y-orden-de-candidatos)).
- Sin perfiles de gustos, historial, embeddings ni aprendizaje: la afinidad se calcula con los intereses de la solicitud y la clasificación del catálogo ([§3.2](#32-clasificación-del-catálogo-y-criterios-de-selección)).
- Si ningún resultado satisface un interés indicado, puede comunicarse discretamente cuando sea relevante; no se inventan recomendaciones para cubrirlos todos.

### 2.5 Resultados y detalle [C]

Mobile-first, sencillo y centrado en ayudar a decidir; sin saturar con tarjetas, advertencias ni datos repetidos. Información necesaria para elegir en la lista; el resto, en el detalle (divulgación progresiva).

- **Lista de experiencias resumidas** con acceso al detalle. **Tres por generación** como valor inicial [P] (no es un mínimo; 3–6 sigue siendo referencia). El mismo formato para experiencias individuales, flexibles y compuestas.
- **Cabecera compacta** de la solicitud (ubicación, presupuesto con su equivalencia, personas, fecha y hora cuando corresponda) con una forma clara de editarla. Las limitaciones generales se comunican **una sola vez** (p. ej. transporte excluido). La hora de generación puede mostrarse con discreción.
- **Tarjeta:** responde qué voy a hacer, cuánto podría costarme, cuánto tiempo necesito y qué tan lejos empieza. Título basado en la plantilla; actividades en orden; duración total orientativa; resumen económico; indicaciones relevantes de incertidumbre; **distancia en línea recta hasta la primera actividad solo con origen preciso**. Textos funcionales sencillos derivados de las actividades reales; sin descripciones generadas por IA ni características inventadas.
- **Advertencias:** compactas en la tarjeta y completas en el detalle; sin un máximo rígido por tarjeta si ocultaría información importante; la incertidumbre económica siempre es visible. Se distinguen: horario desconocido, discrepancia relevante, cierre próximo, posible exceso económico, «Orientado a adultos» (propia de la actividad, independiente del grupo) y restricción de edad confirmada («+18»). Nunca solo con color. **«+18» queda pendiente [C]** (2026-12-07): hoy no hay restricciones de edad confirmadas, así que no se muestra, y la falta de información no confirma que se admitan menores.
- **Economía visible:** se distinguen costo publicado, estimado con respaldo, gratuidad confirmada, gratuidad inferida («Sin costo previsto»), costo necesario desconocido, posible exceso y gastos excluidos. No se muestra $0 cuando el costo se desconoce ni se afirma que «cabe» sin información suficiente. Las experiencias inciertas son recomendaciones admisibles y **no tienen sección aparte**.
- **Detalle** organizado alrededor del **itinerario**: hora de inicio solicitada o sugerida, actividades en orden, horas y duraciones orientativas, esperas visibles, márgenes de desplazamiento, distancias en línea recta entre actividades, información económica por actividad y total, etiquetas y advertencias, acceso a alternativas y al establecimiento, procedencia y atribuciones. Sin una sección independiente por cada tipo de información.
- **Establecimiento:** nombre, actividad correspondiente, dirección disponible, horario habitual publicado, contacto disponible, tarifas publicadas y condiciones, procedencia, fecha de consulta y acceso al mapa externo. La ausencia de un dato no se presenta como confirmación de una característica.
- **Alternativas:** bajo demanda, para una actividad concreta ([§3.7](#37-combinación-diversidad-memoria-y-alternativas)). Primera versión: consultables.
- **«Generar más»:** acción explícita; añade experiencias nuevas **debajo** de las anteriores, sin reemplazarlas, sin scroll infinito ni paginación compleja; conserva el desplazamiento al volver del detalle. Evalúa el momento actual cuando corresponde.
- **Pocos o ningún resultado:** se muestran menos experiencias sin generar planes artificiales. Se distinguen pocos resultados, ausencia de resultados, agotamiento comprobado, límite de búsqueda alcanzado y falta de diversidad; se ofrecen ajustes concretos como **acciones explícitas** del usuario, nunca cambios silenciosos ni la sugerencia de ampliar un radio que el modo de ubicación no usa. Ni los menores ni los intereses son causa de ausencia de resultados.
- **Vigencia:** se distinguen *generar más*, *reevaluar* una experiencia existente con el momento actual (sin sustituir sus establecimientos, sin consultar fuentes y sin afirmar que se confirmó la apertura) e *iniciar una búsqueda nueva* (acción explícita que reinicia resultados, memoria y semilla). Actualizar no obliga a reiniciar la búsqueda; no hay actualizaciones automáticas ni procesos en segundo plano. El tratamiento visual de experiencias antiguas queda **[?]**.

### 2.6 Personalización (MVP público) [C]

Reutiliza toda la lógica de selección, combinación y validación; **sin motor independiente**, sin constructor manual de itinerarios, sin historial persistente. Las modificaciones explícitas **no pasan por las reglas de admisión** de nuevas experiencias.

- **Reemplazo estricto:** una alternativa aplicada debe producir una experiencia compatible **sin modificar silenciosamente las demás actividades**; si exigiera retirar otro complemento, sustituir otra actividad o cambiar la identidad de la experiencia, no se aplica (el usuario lo hace explícitamente). Se puede reemplazar el establecimiento ancla con alternativas que cumplan el propósito de su ranura; la plantilla se conserva. Se recalculan y muestran las diferencias relevantes.
- **Bloquear y desbloquear:** local a una experiencia y a un establecimiento dentro de su ranura; sin bloqueos globales ni preferencias persistentes; no afecta a «Generar más». Una actividad bloqueada puede consultarse (con sus alternativas) pero **no puede reemplazarse ni retirarse hasta desbloquearla explícitamente**. Protege al establecimiento, no su hora, duración, costo o condiciones temporales, que pueden reevaluarse. Si la experiencia ya no es compatible con la actividad bloqueada, se informa sin desbloquear ni sustituir.
- **Regeneración parcial:** disponible con al menos una actividad bloqueada y otra libre. Conserva plantilla, bloqueadas, restricciones y coherencia; no es obligatorio cambiar todas las libres, pero debe haber un **cambio efectivo**; la proximidad se evalúa respecto de lo conservado y del itinerario completo; la escalera de novedad no impide lo pedido expresamente. Sin otra combinación adecuada: se distingue agotamiento comprobado de límite de búsqueda alcanzado y se conserva el plan actual.
- **Complementos:** se pueden retirar los opcionales; no se retira una obligatoria que deje la plantilla incompleta. Un complemento retirado deliberadamente no reaparece automáticamente; los bloqueados se conservan; retirar uno para lograr compatibilidad se comunica. No se añaden actividades manualmente ni ranuras ajenas a la plantilla [X].
- **Validación:** toda modificación se valida contra el estado actual; incompatible, no se aplica; incierta, se aplica comunicándolo; $0 mantiene sus reglas. Si una alternativa dejó de ser compatible entre la consulta y la aplicación, se informa y se conserva el plan.
- **Original:** la experiencia se modifica en su lugar y se conserva **una sola copia del original, solo en memoria del cliente**. «Restaurar original» (un nivel) **revalida**: no restaura a ciegas horarios ni costos; en «Hoy, desde ahora» considera el momento actual; si ya no es compatible, se informa y se conserva la actual; nunca se sustituyen establecimientos del original ni se aplican bloqueos de la versión modificada. El comportamiento visual queda **[?]**.
- **Memoria:** reemplazo, retirada y regeneración parcial registran la combinación resultante; el original sigue registrado; consultar alternativas, bloquear, desbloquear y reevaluar **no consumen novedad**; restaurar una combinación ya registrada no la duplica.
- **Reevaluación:** reutiliza la validación completa con el momento actual en «Hoy, desde ahora» y la solicitud original en fecha explícita; no sustituye actividades; si una deja de ser compatible, informa y ofrece las acciones que correspondan; no consulta fuentes ni afirma que se confirmó la apertura.

### 2.7 Mapa complementario [C]

Solo dentro del detalle de la experiencia, para mostrar dónde están las actividades. Toda la información indispensable existe sin el mapa. Sin navegación, rutas, mapas de calor, buscadores, capas, visualización del catálogo, seguimiento, geolocalización desde el mapa ni edición mediante marcadores.

- **Única excepción [C]** (2026-12-07): el selector de ubicación puede cargar bajo demanda un mapa para distinguir puntos de referencia **existentes**; no permite elegir coordenadas arbitrarias ni muestra el resto del catálogo.
- **Marcadores numerados** según el orden del itinerario, sin líneas que parezcan rutas y **sin mostrar el origen ni las coordenadas del usuario**; encuadre automático inicial con margen y límite de acercamiento, interacción manual después (sin reencuadrar de forma que interfiera). Marcador combinado **solo** con coordenadas idénticas; sin agrupación dinámica ni plugins (se evalúa con pruebas de interfaz).
- Seleccionar una actividad destaca o centra su marcador; el marcador muestra nombre, actividad, número, acceso a la información del establecimiento y una acción para abrir el destino en un mapa externo (el enlace lleva solo el destino). **Formato inicial [C]:** `https://www.google.com/maps/search/?api=1&query=LAT,LON`, sin claves, SDK ni rutas; no decide el proveedor de teselas. Sin probar en Android ni iOS.
- **Bajo demanda:** la biblioteca y las teselas se cargan solo cuando el usuario abre el mapa; no hay mapas en las tarjetas ni precarga. Un fallo del mapa no afecta al resto: aviso discreto, el itinerario, la información y los enlaces externos siguen disponibles; sin proveedores secundarios ni reintentos agresivos.
- **Atribuciones** siempre visibles dentro del mapa, distinguiendo la licencia de la biblioteca, la de los datos geográficos, las condiciones del servicio de teselas y la procedencia del catálogo. Un mapa de OpenStreetMap no resuelve la revisión legal pendiente de los catálogos. Proveedor y biblioteca: OpenFreeMap con MapLibre GL JS ([ARQUITECTURA §5.4](ARQUITECTURA.md#54-mapa-maplibre-gl-js-6210-y-openfreemap-c)); el texto visible es el de la propia biblioteca, «OpenFreeMap © OpenMapTiles Data from OpenStreetMap».
- **Requisito y privacidad [C]:** WebGL 2 solo para el mapa interactivo; sin él se avisa y el resto de Plan B funciona, sin polyfills. Plan B no transmite explícitamente las coordenadas GPS del usuario ni las condiciones de la búsqueda; las solicitudes cartográficas no llevan `Referer`; el proveedor puede recibir información de red y conocer el área que se visualiza, y los recursos cartográficos solo se piden al abrir un mapa. «Acerca de los datos» lo explica.
- **Mapa del selector [C]:** solo con 2 a 8 resultados de la búsqueda; con más se pide afinar.

## 3. Reglas de negocio

Las reglas generales de precios, horarios, eventos y datos están en [PROYECTO.md §6 y §7](../PROYECTO.md#6-reglas-de-negocio); aquí están las reglas del motor aprobadas en la planificación.

### 3.1 Aclaraciones y límites de entrada

- **[C]** «Conservar actividades favoritas dentro del plan» ([PROYECTO.md §5](../PROYECTO.md#flujo-principal)) se llama **«bloquear actividad»**: fijarla dentro de una experiencia durante la sesión. No es la función «favoritos» excluida.
- **[C]** Tampico, Ciudad Madero y Altamira se tratan como **una sola zona metropolitana**. Una experiencia puede combinar municipios dentro del radio de un origen preciso; no hay mínimos por municipio. En municipios con menos oferta no se fuerzan experiencias compuestas: una individual sigue siendo un resultado válido, y no se cambia el municipio ni se amplía el radio sin intervención del usuario.
- **[C]** «Agotado» y «cancelado» solo se conocen si la fuente lo publica; la ausencia de dato se trata como disponibilidad desconocida. No se consulta disponibilidad de boletos ni de lugares.
- **[C]** Límites de entrada (personas, monto, duración, horizonte de fechas y radios): aprobados, en [§5](#5-parámetros-provisionales-y-pendientes).

### 3.2 Clasificación del catálogo y criterios de selección

**Cuatro niveles de clasificación [C].** Un lugar puede relacionarse con varios intereses y varias actividades.

| Nivel | Qué es | Cardinalidad | Ejemplo |
|---|---|---|---|
| Categoría original | Clasificación tal como la publica la fuente (clase SCIAN del DENUE, `taxonomy` de Overture, etiquetas OSM, tabla del SIC). Se conserva sin alterar | Una por registro de fuente | DENUE 722512 «Restaurantes con servicio de preparación de pescados y mariscos» |
| Categoría normalizada | Vocabulario propio del proyecto que unifica las fuentes | Una por lugar | Restaurante de mariscos |
| Intereses | Intereses de [§2.4](#24-intereses-del-usuario-c) que el lugar puede satisfacer | Varios | Comer algo, Salir de noche |
| Actividades | Lo que realmente se puede hacer ahí | Varias | Comer; ver el atardecer en terraza |

El vocabulario de categorías normalizadas, la correspondencia con las fuentes, los intereses y los campos se proponen en [ARQUITECTURA.md §3.1](ARQUITECTURA.md#31-especificación-del-catálogo-c) **[C]**.

**Selección: catálogo amplio [C].**

- Conservar todo establecimiento potencialmente útil aunque no interese a todos los usuarios: gimnasios, panaderías, dulcerías, librerías, instalaciones deportivas, etc.
- Excluir únicamente lo que claramente no aporta valor al producto o no es una actividad accesible al público.
- Conservar no implica recomendar: un lugar puede quedar en el catálogo sin recomendarse por defecto o hasta completar información.
- Los archivos crudos se conservan completos, sin importar los filtros posteriores.

**Estado de uso [C].** Es un atributo simple del lugar, no un mecanismo aparte. Ningún estado es un filtro rígido ligado a los intereses.

| Estado | Uso | Ejemplos |
|---|---|---|
| Recomendable | Candidato en cualquier plan, incluido «Sorpréndeme» | Restaurante, parque, museo, cine |
| Contextual | Solo como respaldo secundario autorizado por una ranura de plantilla ([§3.4](#34-selección-y-orden-de-candidatos)); hoy, únicamente `arcade` | Gimnasio, panadería, dulcería, librería, instalación deportiva |
| Pendiente de validación | Conservado, pero no se usa en planes hasta validarlo | Nombre genérico, parque sin nombre, coordenadas dudosas, templo sin respaldo patrimonial |
| Excluido del catálogo utilizable | No se usa; el registro sigue en los archivos crudos | Hospedaje, casinos y apuestas |

**Casos decididos [C]:**

- Se conservan los puestos semifijos identificables, los gimnasios e instalaciones deportivas, y las panaderías, dulcerías y librerías.
- Los templos se conservan como candidatos de interés cultural o turístico.
- Los parques sin nombre quedan pendientes de validación.
- Los salones de fiestas solo se consideran cuando exista una actividad accesible al público.
- El hospedaje queda fuera de las recomendaciones iniciales del MVP.
- Se excluyen casinos, apuestas, industrias, oficinas y establecimientos claramente ajenos al propósito de la aplicación.

Ningún registro se elimina de los archivos crudos. Tampoco se descarta un establecimiento solo por su número de empleados, ni un registro de Overture solo por su confianza.

### 3.3 Plantillas y ranuras [C]

El generador usa **plantillas de experiencias** para que la distribución desigual del catálogo (82 % de los recomendables es comida) no domine los resultados. Una plantilla es **configuración TypeScript versionada** compuesta por **ranuras con propósito**, obligatorias u opcionales; sin tablas, DSL, motor genérico de reglas ni IA. Individual, flexible y compuesta son etiquetas conceptuales derivadas de las ranuras, sobre un único modelo. Nombres **provisionales**; no se amplía el catálogo por ahora ni se limita una plantilla por ancla.

| # | Plantilla | Tipo | Obligatorias | Opcionales |
|---|---|---|---|---|
| 1 | Paseo al aire libre | Individual | pasear | — |
| 2 | Salir a comer | Individual | comer | — |
| 3 | Café y algo dulce | Individual | café o postre (solo cafetería y heladería) | — |
| 4 | Visita cultural | Flexible | visitar exposición | café o postre |
| 5 | Salida de diversión | Flexible | divertirse | comer |
| 6 | Salida de compras | Flexible | recorrer | comer o café |
| 7 | Noche fuera | Flexible | bar o antro | comer o cenar |
| 8 | Paseo y algo de comer | Compuesta | pasear + comer | café o postre (solo si el consumo principal fue comida) |
| 9 | Recorrido por la ciudad | Flexible | patrimonio | pasear, comer |

- **Ranuras declarativas:** cada una declara explícitamente las subcategorías, actividades y catálogos que admite; hay pruebas de coherencia con los vocabularios. «Visita cultural» admite museo, galería y centro cultural; «Salida de diversión», cine, billar, boliche, parque de diversiones y zoológico (`arcade` como único respaldo contextual); «Salida de compras», centro comercial y mercado (se distingue recorrer de comprar; recorrer no se asume gratuito: con $0 solo entra si la regla cerrada lo incluye, y hoy no incluye centros comerciales ni mercados); «Recorrido por la ciudad», monumento, sitio histórico, zona arqueológica y templo. `otros_alimentos` no está autorizado.
- **Selección de plantillas:** se distingue la plantilla *potencialmente viable* (hay candidatos para sus obligatorias) de la *efectivamente viable* (existe una combinación válida). Una plantilla con una obligatoria vacía no se presenta como completa ni se degrada en silencio a otra. Con varios intereses se priorizan las plantillas que los cubren; «Sorpréndeme» usa un orden de familias con sorteo reproducible; con presupuestos bajos o $0 solo son viables las plantillas cuyas actividades cumplen las reglas económicas.
- Máximo de **3 ranuras** por experiencia; el número de actividades lo determina la plantilla. No se fuerzan complementos para alargar planes.

### 3.4 Selección y orden de candidatos

- **Elegibilidad [C]:** candidatos *recomendables*; los pendientes y excluidos nunca. Los contextuales solo con autorización explícita de la ranura y como respaldo secundario (sin un parámetro `m` de mezcla): se intentan primero los recomendables y se habilitan los contextuales si no hay recomendables compatibles, no alcanzan para experiencias válidas o ya se usaron. Un lugar sin horario o sin precio conocido sigue siendo elegible.
- **Orden por niveles discretos [C], sin suma ponderada ni puntuación visible.** Por candidato: elegibilidad, estado (recomendable antes que contextual), afinidad con los intereses, banda de proximidad, novedad dentro de la banda y desempate reproducible. Por experiencia: afinidad efectiva, cobertura de intereses no representados, diversidad, compacidad, certeza y desempate; no es un optimizador global y una afinidad ligeramente superior no debe impedir la variedad. Fuera de la puntuación: número de fuentes, teléfono, dirección, web, redes y conflictos de datos.
- **Certeza [C]:** proporción de datos desconocidos entre los costos y horarios aplicables del itinerario. Hoy cada actividad aporta un costo y un horario: **(costos desconocidos + horarios desconocidos) ÷ (2 × actividades)**. Va primero la proporción menor; con la misma proporción hay empate, sea cual sea la longitud. Un «Sin costo previsto» cuenta como costo conocido. **Motivo:** casi ningún lugar tiene precio u horario, así que un conteo penalizaba cada actividad añadida y la información disponible decidía el tipo de experiencia, en contra de [§3.5](#35-economía). Medido con el conteo (Tampico, 12:00, 40 semillas): los planes de una actividad pasaban de 29 % a 67 % y los de tres, de 14 % a 0 %.
- **Aleatoriedad reproducible [C]:** el orden de familias en «Sorpréndeme» y los desempates usan una **semilla propia** de la generación inicial (no derivada solo de las preferencias, no persistida) con derivación por generación; un orden previo estable evita depender del orden de iteración.
- **Geografía [C]:** se mantienen separados el radio desde el origen (qué se considera), la proximidad al ancla de búsqueda (solo reduce candidatos; no es una restricción funcional adicional) y la distancia entre actividades consecutivas (se valida). Las distancias son Haversine, siempre rotuladas como **línea recta**.
- **Identidad del establecimiento [C]:** se acepta cualquier `record_id` y se resuelve a su lugar canónico; dos referencias que resuelven al mismo lugar son el mismo establecimiento para repetición, sustitución por sí mismo, novedad, comparación de combinaciones y bloqueos. Distancia o similitud entre catálogos no es identidad.
- **Catálogos [C]:** el principal y OSM se mantienen **separados** por licencia. Hay tres modalidades configurables: solo el principal; ambos en experiencias separadas; mezcla dentro de una misma experiencia. La revisión legal decide cuáles son admisibles; no se da por autorizada la presentación conjunta en una tanda porque cada experiencia use uno. **Pendiente [?].**
- **Menores [C]:** no excluyen ni penalizan nada. Etiqueta **«Orientado a adultos»** (inferida por categoría; hoy `bar` y `antro`) y **«+18»** solo para restricciones confirmadas; una advertencia adicional aparece solo si hay menores y el plan incluye una actividad así. «Noche fuera» sigue disponible. Etiquetas, *tags* y tablas adicionales quedan pospuestos.
- **Compras y gratuidad [C]:** ver [§3.5](#35-economía).

### 3.5 Economía

- **Estados de la información económica [C]:** *publicado*; *estimado* con evidencia o referencia validada; *gratuito* con fundamento (**confirmada**, por observación publicada, o **inferida**, «Sin costo previsto»); *desconocido*. Un precio desconocido **nunca** es gratuito, ni siquiera con $0. No se inventan precios ni estimaciones para compensar la falta de cobertura. No se modifican los enums ni el esquema.
- **Compatibilidad económica [C]**, separada de los cuatro estados: **compatible**; **incierto** (un rango que puede superar el límite o costos necesarios desconocidos con presupuesto positivo: se recomienda con aviso, sin sección aparte, mostrando el subtotal o rango conocido y sin afirmar que cabe); **incompatible** (el mínimo conocido supera el presupuesto: se descarta). El presupuesto es un **criterio de compatibilidad y selección**, no un filtro que descarte lo que no tiene precio; la información económica es un factor de confianza y **no domina** intereses ni el tipo de experiencia.
- **Presupuesto $0 [C]:** restricción estricta. Cada actividad necesita gratuidad confirmada o inferida mediante una **regla versionada y controlada** (lista cerrada de tipos de espacio y actividades: parques, plazas, malecones, playas y monumentos, cuando corresponda), aplicable a ambos catálogos con criterios propios de cada fuente. Ni la ausencia de precio ni la ausencia de señales negativas bastan; no se almacenan precios de $0 ficticios; la presencia en dos fuentes no garantiza gratuidad. Una gratuidad **condicionada** (p. ej. «gratis para menores de 3 años») no hace gratuita la actividad para el grupo.
- **«Sin costo previsto» [C]** (lista versión 2026-12-06.1, `src/config/sin-costo.ts`): solo lugares recomendables de OSM sin ninguna observación de precio ni referencia aplicable, según la etiqueta que justifica su clasificación: parques y jardines, plazas y quioscos, playas, y monumentos, memoriales y obras artísticas, con cuatro registros excluidos. Overture y los malecones quedan fuera mientras no haya una clasificación confiable.
- **Aplicabilidad antes que conversión [C]:** primero se descartan las tarifas que no pueden aplicar al grupo. Si una publicada que puede aplicar no se puede convertir (por hora, mesa, partida, otra moneda o tarifa grupal con condición) y no está claro que sea otro servicio, la tarifa queda visible, el costo grupal desconocido y con $0 se rechaza; no se sustituye por una estimación. Un $0 publicado sin condición confirma la gratuidad, en cualquier unidad, si ninguna otra tarifa aplicable lo contradice. Precios publicados que se contradicen dan un rango, nunca gratuidad. Ante una condición no reconocida se usa la tarifa general y, sin ella, el costo es desconocido. Las condiciones reconocidas son textos exactos en `src/config/parametros.ts`; que «niño» cubra de 0 a 12 años es una convención provisional **[P]**.
- **Costos incluidos [C]:** el presupuesto cubre todos los gastos obligatorios de las actividades incluidas (acceso, consumos, alquileres, servicios obligatorios), también los de una ranura opcional incorporada. El gasto verdaderamente opcional solo se menciona. Un costo necesario desconocido sigue siendo parte del costo de la experiencia y **no** es un «gasto excluido».
- **Transporte [C]:** **excluido siempre** del presupuesto (sin estimar combustible, taxi, transporte público ni estacionamiento), con un aviso explícito, también con «Caminando». Con $0 una experiencia puede recomendarse si todas sus actividades cumplen la regla de gratuidad, informando que llegar puede costar; no se bloquea por ello.
- **Unidades y tarifas [C]:** centavos enteros y rangos cuando haya información suficiente. Persona × participantes; entrada × entradas necesarias cuando se conozca la relación; tarifa grupal una vez cuando las condiciones lo permitan. **No** se asume nada sobre tarifas por hora (independencia del número de personas, fracciones, redondeo, una sola mesa o grupo): sin información suficiente se muestra el precio publicado con su unidad y el costo efectivo permanece desconocido. No se cambian las unidades de PostgreSQL ni se implementan cálculos sin una necesidad concreta.
- **Condiciones [C]:** reglas mínimas y explícitas, sin intérprete de lenguaje natural. Se distinguen tarifa general, para adultos, infantil, rangos de edad y condición desconocida; una tarifa general no es exclusiva para adultos; «mayor de 12 años» no equivale a ser adulto; no se asumen descuentos no publicados ni edades. La gratuidad condicionada aplica solo a quienes cumplen las condiciones conocidas. Con composición desconocida puede usarse una tarifa general sin afirmar la composición.
- **Sin consumos compartidos, cantidades de alimentos ni mínimos de consumo** en el MVP; no se inventan precios de platos, bebidas, postres ni servicios.
- **Riesgo funcional [C]:** la cobertura de precios es hoy mínima (7 observaciones en 4 museos, sin referencias económicas gastronómicas validadas), por lo que el presupuesto diferencia poco entre experiencias mientras los costos sigan desconocidos. No se considera resuelto porque el motor admita costos desconocidos; evaluar las referencias económicas respaldadas es una **condición pendiente antes del lanzamiento público**.

### 3.6 Tiempo, horarios y desplazamiento

**Ventana y duración [C].**

- «Hoy, desde ahora» es una salida que puede empezar en ese momento, **sin aplazarla** automáticamente a otra franja ni cambiar en silencio la hora solicitada. Se distinguen la hora de inicio de la salida, la llegada al primer establecimiento y el inicio de cada actividad. El reloj es el del servidor en `America/Monterrey`; «Generar más» reevalúa el momento actual sin reiniciar la memoria.
- No se excluye un lugar por estar cerrado al generar: la incompatibilidad se evalúa contra la hora prevista. Se permiten experiencias que terminan al día siguiente; el límite de madrugada **[?]** no se fija con una constante arbitraria: primero se evalúa si bastan las reglas de duración, horarios, franjas y coherencia, y cada actividad se valida con su fecha, horario y duración.
- **Duraciones:** valores orientativos del planificador por actividad, con excepciones por subcategoría, con **mínima razonable** y **típica**; sin máxima ni cambios por tamaño del grupo; se muestran como estimaciones y no se guardan como observaciones en PostgreSQL. Esto sustituye el requisito de [PROYECTO.md §15](../PROYECTO.md#15-pendientes-y-supuestos-explícitos) de duraciones respaldadas por datos locales solo en lo relativo a estas estimaciones, con revisión mediante pruebas manuales antes del lanzamiento regional. Tabla inicial en `src/config/parametros.ts` **[P]**, pendiente de calibración.
- **Ajuste al tiempo disponible:** primero con duraciones típicas; luego se omiten opcionales sin tiempo; luego se ajustan actividades flexibles (parque, café); por último se evalúa otra plantilla. Las actividades poco flexibles (una película) no se acortan. Sin optimizador, sin rellenar el tiempo. **Recorte [C]:** se recorren las actividades flexibles de la última a la primera, volviendo a simular el itinerario con cada recorte porque el ahorro puede convertirse en espera. Se aplica el menor que cumpla el máximo sin introducir incompatibilidades; si ninguno basta en una actividad, se conserva el menor que logre la mayor reducción y se sigue con la anterior. Si aun así no cabe, el itinerario se devuelve sin recortes y marcado como excedido.
- **Franjas:** mañana (desde las 06:00), tarde (12:00), noche (19:00) y madrugada, con límites provisionales **[P]**; tres niveles (preferente, admisible, poco razonable). La preferente es un criterio tardío entre experiencias comparables, no una restricción; en las salidas que empiezan de las 19:00 a antes de las 06:00 **[C]**, con la tanda ya elegida pasan además al final los planes con alguna parada fuera de su franja preferente (a la hora local de llegada) y sin horario publicado, sin cambiar el orden dentro de cada grupo; «poco razonable» se evita sin evidencia y la evidencia publicada de apertura puede permitirla. Para fecha futura sin hora, la plantilla declara una franja preferente y la hora es una propuesta que respeta horarios conocidos y duración. El orden temporal de cada plantilla es preferente, no inamovible. La actividad gastronómica es genérica (sin desayuno, comida o cena por establecimiento).
- **Horizonte** de fechas **[C]**: 30 días de anticipación como máximo; solo hoy y futuro.

**Horarios [C].** Reutilizan el modelo existente (`Semana`: `null` = desconocido, `[]` = cerrado, franjas en minutos, cierre > 1440 si cruza la medianoche, la franja pertenece al día en que empieza); sin esquema ni formato nuevo.

- **Tres estados funcionales** (no almacenados): compatible, incompatible y desconocido. Un día ausente de una observación parcial nunca se interpreta como abierto ni cerrado; si falta el día anterior, antes de las 06:00 el estado es desconocido, no cerrado.
- Se evalúa el **intervalo completo** de la actividad, no solo la llegada, sobre intervalos con fechas concretas (múltiples franjas, descansos, 24 h, cierres posteriores a medianoche, franjas heredadas del día anterior); una actividad debe caber en un intervalo continuo y no atraviesa un cierre intermedio conocido. Se fusionan intervalos contiguos solo **dentro de una observación**, nunca entre fuentes. Si cabe la duración típica, es compatible; si solo cabe una reducida pero razonable y la actividad la admite, se compatibiliza actualizando la duración y avisando del cierre próximo; sin tiempo suficiente, incompatible.
- **Observaciones contradictorias:** cada observación se evalúa sobre el intervalo concreto de la actividad, sin prioridades entre proveedores ni unión o intersección. Todas compatibles: compatible; todas incompatibles: incompatible; mezcla: **desconocido con aviso de discrepancia** (solo si afecta a lo solicitado); las que no aportan información aplicable no participan; sin ninguna aplicable: desconocido. Varias fuentes no confirman la apertura.
- **Fechas futuras:** se usa el horario semanal publicado del día correspondiente, presentado como **habitual/publicado**, sin afirmar que se verificaron feriados, excepciones, cierres extraordinarios, modificaciones recientes ni disponibilidad de servicios. La fecha de consulta y la procedencia se muestran cuando existen; no hay umbral de caducidad ni sincronización programada.
- **Apertura ≠ disponibilidad:** un cine abierto no confirma una función, un museo abierto no confirma todas sus exposiciones, un boliche abierto no confirma pistas, un restaurante abierto no confirma que tome pedidos. Avisos específicos cuando sean relevantes; sin carteleras, reservaciones ni tiempos de espera.
- **Esperas:** breves, visibles, contadas en la duración total y dentro del máximo; no se presentan como actividad ni rellenan tiempo. Se prefiere resolver primero con otro candidato, una duración razonablemente ajustada o un orden alternativo autorizado; se prefieren las combinaciones sin esperas innecesarias; **no se aplaza toda la salida**. Límite de espera provisional: 20 minutos **[P]**.
- **Presentación temporal:** se distingue lo solicitado, lo publicado por una fuente, lo sugerido por el planificador, lo estimado y lo desconocido. «Publicado» no es «verificado»: Plan B no comprobó la vigencia con el establecimiento. Un resumen breve del estado temporal, indicaciones discretas de horario desconocido, advertencias solo por discrepancias que afectan a la experiencia y la hora de cierre cuando acorta la actividad o queda a 15 minutos o menos de su fin.

**Desplazamientos [C].**

- **Reservas orientativas de tiempo** por banda de distancia (convenciones del planificador, no tiempos de viaje medidos ni calculados sobre una red vial; no se afirma un margen de error). Se expresan como **«Margen de traslado»** o **«Tiempo reservado para desplazamiento»**. Sin APIs de rutas, motores de navegación, velocidades promedio, factores de rodeo, PostGIS ni proveedores.
- **Traslado inicial** solo con origen preciso (GPS o punto de referencia con coordenadas); se distinguen la hora de salida y la llegada prevista al primer establecimiento. Con solo municipio no hay traslado inicial ni distancia (ver [§2.1](#21-generar-planes-flujo-principal-c)).
- **Entre actividades:** cada actividad considera el fin estimado de la anterior, la reserva de traslado y la espera cuando corresponde; la llegada resultante es orientativa y su evaluación horaria no es una garantía. Si la duración total excede el tiempo máximo: omitir opcionales, ajustar flexibles, otra combinación u otra plantilla; nunca se acortan los traslados para que encaje.
- **Conceptos separados:** radio desde el origen, distancia máxima entre actividades consecutivas, bandas de proximidad (ordenan candidatos sin tratar diferencias insignificantes como mejoras) y reservas de tiempo. Haversine se usa para filtrar, evaluar el radio, agrupar, evaluar distancias entre actividades, comparar compacidad y evaluar alternativas; **nunca** se presenta como distancia por carretera, peatonal, recorrido recomendado, ruta accesible ni tiempo de viaje.
- **«Caminando»:** preferencia de proximidad, desactivada por defecto; favorece candidatos próximos y experiencias compactas, aplica una distancia máxima más restrictiva entre actividades consecutivas y respeta el radio sin modificarlo. No excluye por sí misma, pero una combinación puede quedar fuera por esa compacidad. No garantiza que el recorrido sea transitable, seguro ni accesible a pie; con solo municipio actúa únicamente sobre la compacidad entre actividades. No se inventan rutas, velocidades, tiempos, banquetas ni condiciones de seguridad.
- Plan B **no da instrucciones de navegación**; solo permite abrir cada destino en una aplicación externa de mapas.

### 3.7 Combinación, diversidad, memoria y alternativas

**Combinación [C].** Tres órdenes distintos: ancla conceptual (identidad), resolución de ranuras (la obligatoria con menos candidatos primero, luego las opcionales) e itinerario (declarado en la plantilla). Voraz con reintentos limitados: retirar o sustituir la opcional problemática; otro candidato; otra banda de proximidad; otra ancla; contextuales autorizados. Sin *backtracking* completo ni búsqueda exhaustiva; si se agota el límite no se afirma que no existe combinación. Una opcional entra si cabe y aporta valor (interés adicional, complemento natural, tiempo, diversidad o enriquecer «Sorpréndeme»), con variación controlada entre experiencias base y ampliadas; no entra solo porque haya candidatos. Regla vigente **[C]**: entra si añade un interés pedido que lo ya elegido no cubre; si no, solo a 500 m o menos de las paradas que tiene junto y cuando un sorteo reproducible por semilla amplía la experiencia (50 %). Los 500 m y el 50 % son valores iniciales. Se evitan comidas principales redundantes, cafeterías consecutivas y complementos innecesarios, sin un motor de incompatibilidades: una experiencia admite como máximo una comida y un café o postre. La **certeza** es la proporción de costos y horarios desconocidos, sin pesos ([§3.4](#34-selección-y-orden-de-candidatos)). La validación final es compartida: **validez** (ranuras, registros, límites, distancias, tiempo, duración, costos, regla de $0 y coherencia) y **admisión** (combinaciones previas, diversidad, repetición y cobertura). Una experiencia ya mostrada sigue siendo válida; la validación definitiva está en el servidor y la misma lógica se reutiliza al reemplazar, regenerar y reevaluar.

**Diversidad y «Generar más» [C].** Escalera de novedad de cinco niveles: (1) familia o plantilla no presentada; (2) misma plantilla con ancla de otra subcategoría; (3) misma plantilla con otro establecimiento ancla; (4) ancla ya presentada en otra plantilla; (5) misma plantilla y misma ancla con otros complementos (prioridad muy baja, no excluida). Las combinaciones idénticas se impiden; la familia nueva no tiene prioridad absoluta sobre los intereses. Sin cuotas gastronómicas: el equilibrio sale de las familias nuevas, la diversidad, las opcionales con valor y los intereses; si se agotan las no gastronómicas siguen las gastronómicas, y la proporción solo se mide como indicador. Con pocos candidatos: menos experiencias, sin relajar nada ni cambiar el municipio. La señal geográfica entre anclas y los duplicados físicos entre catálogos quedan pospuestos.

**Memoria [C].** Solo en el cliente, sin PostgreSQL, Redis, `localStorage` ni sesión: solicitud actual, semilla inicial, número de generación, experiencias presentadas y anclas presentadas. El servidor la valida con límites y nunca la toma como fuente de verdad. Solo una búsqueda nueva con parámetros distintos reinicia memoria y semilla; editar, «Generar más» o consultar alternativas no. Descartar la memoria cuando cambian las condiciones originales de la búsqueda es responsabilidad de la interfaz: el servidor no puede detectarlo. Al agotarse: «No encontramos más experiencias con esta búsqueda», con ajustes concretos; si solo quedan opciones de una familia, se siguen mostrando. Al alcanzar un límite de generaciones o memoria se conservan las experiencias, se informa y se ofrece una búsqueda nueva.

**Alternativas [C].** Reutilizan toda la lógica (sin motor independiente ni admisión). Dos o tres por actividad es una hipótesis, sin mínimo ni relleno. Equivalencia en dos niveles: **misma actividad** (prioridad) y **mismo propósito** de la ranura con otra actividad (permitido, menor prioridad); sin sustituciones entre ranuras de propósito distinto; no repiten el establecimiento actual ni otro de la experiencia; conservan la identidad de la experiencia y reaplican la coherencia de consumos. La proximidad se evalúa según el efecto en la experiencia completa (individual: origen; primera: origen y siguiente; intermedia: anterior y siguiente; última: anterior). La duración puede cambiar y se muestra; se evalúa la economía del plan completo. Se calculan **bajo demanda** (sin caché ni precálculo) y consultarlas no consume novedad. **Vigencia [C]:** se pueden consultar antes de que el plan empiece y mientras está en curso, hasta su final estimado y como máximo 12 horas desde su inicio; después responden «hora expirada». Se evalúan siempre a la hora original del plan: consultarlas no la reajusta ni lo reevalúa con la hora actual, que solo decide la vigencia.

## 4. Criterios de aceptación del producto

Derivados de [PROYECTO.md §12](../PROYECTO.md#12-pruebas-y-criterios-de-aceptación) y de las reglas anteriores. Los identificadores se usan en [ROADMAP.md](ROADMAP.md). Los casos de eventos (AC-05, AC-10 en su parte de eventos, AC-23) aplican cuando exista una fuente autorizada [X].

| ID | Caso | Resultado esperado | Verificación |
|---|---|---|---|
| AC-01 | Presupuesto por persona, 4 asistentes | Límite grupal = monto × 4, en centavos enteros | Unitaria |
| AC-02 | Precio por grupo y por hora | No se multiplica por personas; el costo por hora sin información suficiente queda desconocido (se muestra el precio y su unidad) | Unitaria |
| AC-03 | Presupuesto $0 | Solo actividades con gratuidad confirmada o inferida por la regla cerrada; la condicionada no se extiende al grupo | Unitaria |
| AC-04 | Rango cuyo máximo supera el presupuesto, o costo necesario desconocido con presupuesto positivo | Compatibilidad *incierta* con aviso, sin afirmar que cabe; mínimo superior al presupuesto: incompatible | Unitaria |
| AC-05 | Evento fuera de fecha o cancelado | No se recomienda [X] | Unitaria |
| AC-06 | Actividades solapadas, distancia entre actividades superior al máximo o fuera del tiempo máximo | Combinación rechazada | Unitaria |
| AC-07 | Duración omitida | Planes razonables que empiezan en la fecha elegida (pueden terminar al día siguiente); duración visible; sin valor predeterminado | Unitaria |
| AC-08 | Menores presentes | No excluyen ni penalizan; solo afectan tarifas aplicables y avisos de «Orientado a adultos» o «+18» | Unitaria |
| AC-09 | Actividad repetida entre planes | Permitida; combinación idéntica rechazada; dos `record_id` del mismo lugar cuentan como el mismo | Unitaria |
| AC-10 | Actividad bloqueada al regenerar o reemplazar | Se conserva; no se reemplaza ni retira sin desbloquear; si no hay combinación válida se informa y se conserva el plan | Unitaria |
| AC-11 | Fallo de una fuente o del mapa | Degradación clara sin fabricar datos; el motor no depende de IA, rutas ni mapa | Unitaria / integración |
| AC-12 | Importación repetida | No duplica registros | Integración |
| AC-13 | Sin permiso de ubicación | Búsqueda manual funcional | Manual en móvil |
| AC-14 | Plan compartido | No revela origen, presupuesto ni menores; conserva el itinerario original; no promete vigencia | Unitaria + manual |
| AC-15 | Hoy, actividad ya iniciada o cerrada | La incompatibilidad se evalúa contra la hora prevista; no se recomienda lo incompatible con horario conocido | Unitaria |
| AC-16 | Precios, costos, totales u otro campo que el contrato no define, enviados por el cliente | La solicitud se rechaza (400); los cálculos son siempre del servidor | Unitaria |
| AC-17 | «Sorpréndeme» (sin intereses) | Planes variados; ningún interés actúa como filtro | Unitaria |
| AC-18 | Intereses seleccionados | Los candidatos afines puntúan más; los no afines siguen siendo elegibles como complemento | Unitaria |
| AC-19 | Estados de uso | Los contextuales solo entran en ranuras que los autorizan y como respaldo; los pendientes y excluidos nunca | Unitaria |
| AC-20 | Precio desconocido | Nunca se trata como gratuito (tampoco con $0) ni como gasto excluido | Unitaria |
| AC-21 | Lugar sin horario conocido | Sigue siendo elegible; se marca la incertidumbre | Unitaria |
| AC-22 | Horario publicado incompatible con el intervalo completo; observaciones todas incompatibles | No se recomienda; observaciones mixtas: desconocido con aviso | Unitaria |
| AC-23 | Evento sin fecha o sin hora publicada | Sin fecha: fuera de un plan fechado. Sin hora: permitido con aviso [X] | Unitaria |
| AC-24 | Actividad con opciones compatibles | Ofrece alternativas de la misma actividad primero y del mismo propósito después; sin inventarlas ni rellenar con incompatibles | Unitaria |
| AC-25 | Plantilla con una obligatoria sin candidatos | No se presenta como completa ni se degrada en silencio | Unitaria |
| AC-26 | Solo municipio como ubicación | Sin radio, sin distancia ni traslado inicial; todas las actividades dentro del municipio; se avisa que el traslado inicial no está incluido | Unitaria |
| AC-27 | Transporte | Siempre excluido del presupuesto y comunicado; con $0 se advierte que llegar puede costar | Unitaria + manual |
| AC-28 | Mismas entradas y semilla | Resultados idénticos; el orden no depende de la iteración ni de colisiones de hash | Unitaria |
| AC-29 | «Generar más» | Añade debajo experiencias no repetidas según la escalera de novedad; no reinicia memoria | Unitaria |
| AC-30 | Reemplazo de una actividad | No modifica otras ranuras; incompatible no se aplica; no consume novedad al consultar | Unitaria |
| AC-31 | Restaurar original | Revalida; si falla, conserva la experiencia actual sin sustituir establecimientos | Unitaria |
| AC-32 | Enlace compartido manipulado, de versión desconocida o demasiado grande | Se rechaza antes de consultar el catálogo | Unitaria |
| AC-33 | Enlace antiguo: fecha pasada, establecimiento fuera del catálogo o incompatible hoy | Se muestra informativamente sin sustituir; no se inventan datos | Unitaria + manual |
| AC-34 | Coordenadas del usuario | No se persisten, registran, envían a terceros ni se incluyen en URLs ni enlaces | Revisión + manual |
| AC-35 | Ubicación fuera de cobertura | Se informa y se ofrece exploración manual; nunca se cambia en silencio | Unitaria + manual |
| AC-36 | Mapa no disponible | El itinerario, la información y los enlaces externos siguen funcionando | Manual |
| AC-37 | Horario publicado ≠ verificado | La interfaz no afirma que se comprobó la apertura ni confunde la fecha de consulta con confirmación | Manual |

AC-15 a AC-24 derivan de la definición de Plan B del 2026-12-05; AC-25 a AC-37, de la planificación del MVP del 2026-12-06.

## 5. Parámetros provisionales y pendientes

Estos valores **no son requisitos**: son hipótesis de partida que se calibran con pruebas representativas (incluidas ubicaciones de origen distintas de los centroides del catálogo y Altamira) y se mantienen en configuración TypeScript.

| Parámetro | Hipótesis [P] |
|---|---|
| Radio predeterminado / distancia máxima entre actividades | ≈ 3 km |
| Bandas de proximidad | 0.5, 1.5, 3 y 5 km, más una superior |
| Reservas de traslado | 5, 10, 15, 20 y 30 min por banda |
| Experiencias por generación / alternativas por actividad | 3 / 2 o 3 |
| Duraciones por actividad (mínima razonable y típica), franjas y su nivel por categoría | Tabla inicial en `src/config/parametros.ts` |
| Espera máxima / aviso de cierre próximo | 20 min / 15 min |
| Distancia máxima entre actividades caminando | 1 km |
| Límite de madrugada | Sin fijar: bastan por ahora duración, horarios y franjas |
| Longitud máxima del enlace compartido | 1,024 caracteres (hipótesis hasta medir con referencias reales) |

**Límites aprobados [C]** (2026-12-06): hasta 20 personas; presupuesto recibido de hasta $100,000 MXN (total o por persona); tiempo máximo de hasta 720 min; anticipación de hasta 30 días; radios de 1, 3, 5, 10, 20 y 50 km; 20 generaciones y 60 experiencias en memoria. Los topes de candidatos y evaluaciones están en `src/config/parametros.ts`.

**Pendientes que no se consideran resueltos** (no bloquean empezar la implementación; algunos sí bloquean el lanzamiento público, ver [ROADMAP §3](ROADMAP.md#3-condiciones-de-lanzamiento-y-pendientes)): revisión legal de la utilización de los catálogos (principal y OSM/ODbL); cobertura económica y referencias económicas respaldadas; proveedor definitivo de teselas; estabilidad de `record_id` entre ediciones (Overture y DENUE sin medir); duplicados físicos entre catálogos; avisos «+18» y cierres conocidos de establecimientos (el esquema no guarda esos datos y el evaluador no los aplica); formato del enlace a mapas externos; tratamiento visual de experiencias antiguas y de la restauración; zona metropolitana completa; tarifas por edad y composición con datos reales.
