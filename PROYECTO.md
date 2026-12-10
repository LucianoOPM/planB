# Plan B — Documento maestro del proyecto

> Estado: preparación de datos y base de datos completadas; adquisición experimental de precios, horarios y eventos cerrada y aprobada; planificación funcional, arquitectura técnica y dirección visual del MVP **aprobadas y consolidadas el 2026-12-06** ([PRODUCTO](docs/PRODUCTO.md), [ARQUITECTURA](docs/ARQUITECTURA.md), [DESIGN](docs/DESIGN.md)); la implementación del MVP sigue el [ROADMAP](docs/ROADMAP.md) · Nombre técnico: `hangout-app` · Mercado inicial: Tampico, Ciudad Madero y Altamira, Tamaulipas, México.

## 1. Propósito del documento

Este documento es la fuente de verdad del proyecto. Su [§2](#2-definición-del-producto) es la **definición oficial del producto**; el resto consolida las decisiones funcionales, el alcance del MVP, la arquitectura propuesta y los criterios de aceptación. Las propuestas técnicas son revisables cuando la investigación aporte evidencia; no ampliar el alcance sin justificarlo.

## 2. Definición del producto

**Plan B** es una plataforma de descubrimiento, recomendación y planificación de actividades recreativas, gastronómicas, sociales, culturales y de entretenimiento (definición aprobada el 2026-12-05; sustituye el nombre provisional «¿Qué hacer?»). Responde a la pregunta:

> ¿Qué puedo hacer con mi tiempo libre, considerando mi presupuesto, ubicación, compañía y preferencias, y qué alternativas tengo si algo no sale como esperaba?

Genera planes personalizados a partir de: ubicación, presupuesto, tiempo disponible, cantidad de personas y menores, preferencias e intereses, compatibilidad entre actividades, distancias en línea recta y márgenes orientativos de traslado, precios publicados o estimados, horarios publicados cuando existan y eventos temporalmente compatibles. Alcance geográfico inicial: Tampico, Ciudad Madero y Altamira.

No es un directorio exhaustivo de establecimientos, una alternativa a Google Maps, una plataforma de reservaciones, una cartelera de eventos convencional, un chatbot generalista, una red social ni un marketplace. **El catálogo de lugares y eventos es un recurso para generar planes, no el objetivo del producto.**

### Principios

- **Recomendaciones, no garantías.** Plan B orienta; no garantiza que un lugar esté abierto, tenga cupo, conserve un precio o pueda recibir al usuario. La incertidumbre sobre el estado real de un establecimiento no es, por sí sola, una deficiencia que deba resolverse con nuevas integraciones o infraestructura.
- **Alternativas como parte central.** Cada actividad principal de un plan debe poder contar con alternativas compatibles cuando existan opciones razonables en el catálogo, para que el usuario recurra a ellas si algo está cerrado, lleno o no le atrae. La aplicación no necesita detectar esas situaciones (ver [§6.4](#64-diversidad-cantidad-y-alternativas)).
- La calidad se mide por la capacidad de generar planes útiles, coherentes y adaptados al usuario, no por la cantidad de registros ni por el porcentaje de campos completos.
- Priorizar utilidad, simplicidad y confiabilidad sobre volumen de recomendaciones.
- No inventar establecimientos, eventos, tarifas, horarios ni disponibilidad.
- El presupuesto es un máximo, no una meta de consumo.
- La aplicación informa y recomienda; no vende entradas, reserva, cobra ni garantiza disponibilidad.
- La experiencia pública no requiere cuenta.
- Comenzar regionalmente y ampliar cobertura únicamente cuando los datos lo permitan.

## 3. Decisiones consolidadas

| Tema | Decisión |
|---|---|
| Cobertura | Tampico, Ciudad Madero y Altamira |
| Plataforma | Web responsive mobile-first; PWA instalable opcional, no requisito |
| Fecha | «Hoy, desde ahora» por defecto (opciones avanzadas); permitir fecha y hora indicadas o fecha futura sin hora |
| Ubicación | En la cabecera: geolocalización consentida, punto de referencia del catálogo o municipio como zona general; sin geocodificadores externos |
| Presupuesto | Total del grupo o por persona, en MXN; aceptar $0 |
| Compañía | Total de personas (1 por defecto) y cantidad opcional de menores; sin tipo de compañía ni edades; los menores no excluyen ni penalizan actividades |
| Duración | Opcional; es un tiempo máximo disponible, no un objetivo; determina cuántas actividades caben, no cuántos planes deben mostrarse |
| Preferencias | Intereses opcionales de selección múltiple que priorizan sin restringir; «Sorpréndeme» por defecto (ver [PRODUCTO.md §2.4](docs/PRODUCTO.md#24-intereses-del-usuario-c)) |
| Distancia | Radio opcional solo con origen preciso; distancias Haversine rotuladas como línea recta; zona metropolitana como cobertura inicial |
| Transporte | Excluido siempre del presupuesto; sin proveedor de rutas; reservas orientativas de traslado («Margen de traslado»); preferencia opcional «Caminando»; sin instrucciones de navegación |
| Resultados | Experiencias generadas con plantillas (individuales, flexibles y compuestas); tres por generación como valor inicial y «Generar más»; objetivo orientativo de 3–6, no una cuota |
| Alternativas | Cada actividad principal admite alternativas compatibles (misma actividad primero, mismo propósito después), calculadas bajo demanda; la incertidumbre se resuelve con alternativas, no con garantías de disponibilidad ([§6.4](#64-diversidad-cantidad-y-alternativas); [PRODUCTO §3.7](docs/PRODUCTO.md#37-combinación-diversidad-memoria-y-alternativas)) |
| Diversidad | Permitir actividades repetidas entre planes, evitar planes equivalentes |
| Precios | Estrategia híbrida: publicado, estimación específica, estimación por subcategoría o desconocido, con unidad de cobro; desconocido nunca equivale a gratuito ([§6.2](#62-precios)) |
| Horarios | Opcionales; criterio de selección y priorización por compatibilidad; su ausencia no impide recomendar; nunca inventados ([§6.3](#63-tiempo-horarios-y-desplazamiento)) |
| Eventos | Actividades complementarias que enriquecen los planes; nunca una dependencia obligatoria para generarlos; requieren fecha conocida y ubicación identificable ([§6.5](#65-eventos)) |
| Agenda | Cartelera independiente de eventos **pospuesta** fuera del MVP (decisión del 2026-12-05) |
| Interacción | «Generar más» y alternativas consultables en la primera versión funcional; reemplazar, retirar complementos, bloquear, regenerar parcialmente, restaurar el original y compartir por enlace autocontenido en el MVP público ([PRODUCTO §2.6](docs/PRODUCTO.md#26-personalización-mvp-público-c)) |
| IA | **Fuera del MVP inicial**; el motor convencional funciona de forma independiente. Si se incorpora, nunca es autoridad sobre hechos o cálculos |
| Datos | Datos abiertos, APIs gratuitas compatibles y scraping ligero de fuentes públicas con reutilización permitida; sin convenios comerciales ni contacto con establecimientos; enriquecimiento progresivo y actualización automatizada por fuente ([§7](#7-datos-estrategia-y-fase-de-viabilidad)) |
| Disponibilidad | Informativa; recomendaciones, no garantías; advertir cuando no esté verificada |
| Cuentas | Sin registro de visitantes ni autenticación en MVP |
| Negocio | Gratuito inicialmente; monetización futura posible |
| Servicios | Admitir servicios de pago cuando su valor y costo estén justificados |

**Decisión de alcance más reciente:** no habilitar publicaciones, registro de establecimientos, cuentas de organizadores ni participación comercial en el MVP. La posibilidad discutida anteriormente queda diferida. No crear tablas, permisos o endpoints para funcionalidades futuras.

## 4. Alcance del MVP

### Incluido

1. Formulario de planificación con ubicación (en la cabecera), presupuesto, personas, intereses y opciones avanzadas.
2. Catálogo regional de lugares y actividades permanentes, alimentado por importaciones externas y enriquecido de forma progresiva. Los eventos temporales están soportados por el modelo de datos pero fuera de los planes iniciales (sin fuente autorizada).
3. Motor basado en plantillas de experiencias que construye, valida, ordena y presenta múltiples experiencias, con alternativas compatibles para sus actividades.
4. Detalle de planes con horarios sugeridos, costos desglosados (publicados, estimados, gratuitos o desconocidos), fuentes, distancias en línea recta y márgenes de traslado orientativos, y un mapa complementario.
5. Personalización (MVP público): reemplazo, retirada de complementos, bloqueo y regeneración parcial manteniendo las restricciones, y restauración del original.
6. Compartir planes (MVP público) mediante enlaces autocontenidos y firmados, sin persistencia y sin incluir coordenadas ni origen.
7. Scripts internos de importación, actualización y corrección de datos. PWA instalable: opcional.

El MVP se entrega en dos versiones ([PRODUCTO §1](docs/PRODUCTO.md#1-alcance-del-mvp)): la **primera versión funcional** (generación, detalle, «Generar más», alternativas consultables, mapa) y el **MVP público** (personalización y planes compartidos).

### Excluido

Aplicaciones nativas, cuentas de usuarios, favoritos e historial persistente por usuario, portal comercial, organizadores, moderación pública, panel administrativo completo, publicidad, notificaciones, recomendaciones meteorológicas, navegación GPS, reseñas propias, expansión nacional, sistemas multiagente, infraestructura distribuida, IA y proveedores externos de rutas en el MVP inicial. Pospuesta: cartelera o agenda independiente de eventos.

Plan B **no es responsable** de: gestionar reservaciones; consultar disponibilidad de mesas, ocupación o aforo en tiempo real; verificar disponibilidad de boletos, vender entradas o gestionar accesos; procesar pagos de actividades o realizar intermediación comercial; garantizar precios, horarios o la realización de actividades; monitorear en tiempo real la ejecución de un itinerario; mantener una cobertura exhaustiva de información de todos los establecimientos. No desarrollar funcionalidades, integraciones, modelos de datos ni infraestructura destinados exclusivamente a resolver estos problemas.

## 5. Experiencia de usuario

### Flujo principal

1. Ubicación (en la cabecera) mediante permiso explícito de geolocalización; si falla o se rechaza, búsqueda manual de un punto de referencia o un municipio.
2. Presupuesto (total o por persona) y cantidad de personas, con los intereses visibles y «Sorpréndeme» por defecto.
3. Opciones avanzadas plegadas: fecha y hora («Hoy, desde ahora» por defecto), tiempo máximo disponible, cantidad de menores, radio (con origen preciso) y «Caminando».
4. Generar experiencias con alternativas para sus actividades y mostrar la duración orientativa, el resumen económico con su certeza, las actividades en orden, las incertidumbres y la procedencia de los datos.
5. Abrir el detalle, consultar alternativas y pedir más experiencias; en el MVP público, personalizar (reemplazar, retirar complementos, bloquear, regenerar parcialmente, restaurar el original) y compartir.

Reglas completas del formulario y de cada paso: [PRODUCTO.md §2](docs/PRODUCTO.md#2-flujos).

No exigir todos los filtros antes de mostrar resultados. La interfaz debe explicar claramente el significado de presupuesto por persona y total. Usar diseño mobile-first, tipografía legible y evitar saturación de tarjetas ([DESIGN.md](docs/DESIGN.md)).

### Agenda de eventos (pospuesta)

La cartelera independiente de eventos queda fuera del MVP (decisión del 2026-12-05). Los eventos se usan dentro de los planes ([§6.5](#65-eventos)). Si se retoma, partir de lo ya definido: explorar eventos sin presupuesto, mostrar fecha, recinto, precio si existe, enlace oficial y última actualización, y planear alrededor de un evento sin modificar el presupuesto en silencio.

## 6. Reglas de negocio

### 6.1 Parámetros

- Presupuesto no negativo, moneda MXN. Si el importe es por persona, multiplicarlo por el número de participantes para calcular el límite total.
- Número de participantes entero positivo. Validar límites técnicos de entrada; definir el máximo durante la implementación.
- Menores: cantidad opcional (nunca mayor que el total de personas); **no excluyen ni penalizan actividades**. Solo afectan a las tarifas aplicables y a los avisos de «Orientado a adultos» o «+18». No se piden edades ni se asume una composición cuando se omite ([PRODUCTO §3.5](docs/PRODUCTO.md#35-economía)).
- Fecha y hora interpretadas en `America/Monterrey`; almacenar instantes temporales con zona horaria y preservar la fecha local para eventos de día completo.
- Con «Hoy, desde ahora» se considera el momento actual: no se recomiendan actividades incompatibles con el horario conocido a la hora prevista, sin aplazar en silencio la salida ([PRODUCTO §3.6](docs/PRODUCTO.md#36-tiempo-horarios-y-desplazamiento)).
- Duración omitida: no asumir tiempo ilimitado ni plan de varios días, ni un valor predeterminado. Proponer experiencias razonables y mostrar su duración orientativa: la salida empieza en la fecha elegida y puede terminar al día siguiente. La duración indicada es un máximo, no un objetivo.
- Transporte: sin selector de medio. Los traslados son reservas orientativas del planificador ([§6.3](#63-tiempo-horarios-y-desplazamiento)); «Caminando» es solo una preferencia de proximidad. Nunca se presentan como rutas ni tiempos de viaje confirmados.

### 6.2 Precios

Estrategia **híbrida** (aprobada el 2026-12-05). Se admiten, en este orden de prioridad cuando resulten aplicables a la actividad recomendada:

1. Precios publicados por fuentes identificables.
2. Estimaciones específicas de un establecimiento cuando exista evidencia suficiente.
3. Estimaciones por subcategoría cuando sean razonablemente confiables.
4. Gratuidad inferida por la regla cerrada («Sin costo previsto»), solo sin precio publicado, estimación específica ni referencia por subcategoría.
5. Precio desconocido cuando no exista información suficiente.

Prioridad por tipo de actividad (aprobada el 2026-12-05): en **gastronomía**, referencias propias por subcategoría respaldadas por muestras locales de precios, expresadas como un consumo de referencia consistente (por ejemplo, plato principal y bebida, combo individual, bebida y postre o porción individual) y distinguiendo consumo presencial y delivery; no se busca el precio individual de cada establecimiento gastronómico. En **actividades recreativas y culturales**, precios específicos publicados del establecimiento o la actividad. Todo precio indica su **unidad de cobro** (persona, entrada, partida, mesa, hora, grupo u otra) y sus condiciones conocidas. No inventar precios cuando no exista evidencia suficiente: se conservan como desconocidos.

Distinguir siempre precio publicado, estimado y desconocido. Un precio desconocido **nunca** se interpreta como gratuito; la gratuidad debe estar respaldada por información razonablemente confiable. Usar rangos cuando sea posible en lugar de estimaciones con precisión artificial; no asignar precios específicos ficticios. Los precios sirven para evaluar la compatibilidad de actividades y alternativas con el presupuesto; no es necesario conocer el precio exacto de todo el catálogo. No implementar precios en tiempo real, monitoreo permanente de menús, procesamiento de pagos ni integraciones comerciales solo para mejorar la precisión.

Pendientes de aprobación tras la etapa de adquisición experimental: rangos por subcategoría, fuentes, mecanismos de adquisición y reglas de almacenamiento (frecuencias: [§7.2](#72-actualización)). Como punto de partida para esa investigación (no como decisión): modelar gratuito, por persona, por grupo, por hora, consumo estimado y rango, con unidad, moneda, mínimo, máximo, fuente, fecha de observación y confianza, y tarifas por edad cuando haya evidencia.

Trabajar con centavos enteros o decimal exacto; no usar aritmética monetaria de punto flotante. El costo grupal debe considerar cantidad, unidad y duración. Incluir cargos obligatorios conocidos. No incluir transporte en el presupuesto de actividades en el MVP; advertir expresamente esta exclusión y no describir un plan de $0 como salida totalmente gratuita si el traslado pudiera costar dinero.

**Compatibilidad económica** (aprobada el 2026-12-06, sustituye la regla conservadora de «suma de máximos» y la sección aparte de planes que pueden exceder el presupuesto): *compatible*, *incierto* (se recomienda con aviso, sin afirmar que cabe, mostrando el subtotal o rango conocido) o *incompatible* (el mínimo conocido supera el presupuesto). El presupuesto es un criterio de compatibilidad y selección, no un filtro estricto que descarte lo que no tiene precio. Un presupuesto de $0 solo admite actividades con gratuidad confirmada o inferida mediante una regla cerrada y versionada. El precio desconocido nunca cuenta como gratuito. Detalle: [PRODUCTO.md §3.5](docs/PRODUCTO.md#35-economía).

### 6.3 Tiempo, horarios y desplazamiento

Los horarios de los establecimientos son **opcionales**: información complementaria y criterio de selección y priorización por compatibilidad horaria (aprobado el 2026-12-05). Distinguir tres conceptos:

- **Horario publicado** del establecimiento: dato de una fuente.
- **Duración estimada** de una actividad: sugerencia del planificador; puede estimarse con reglas generales por categoría.
- **Horario sugerido** dentro de un plan: resultado del planificador.

Con horario publicado: usarlo para priorizar actividades compatibles con el intervalo solicitado y evitar recomendaciones que contradigan horarios vigentes conocidos, sin presentarlo como garantía de apertura. Sin horario conocido: el establecimiento sigue siendo recomendable, se identifica la incertidumbre y puede recibir menor prioridad frente a opciones equivalentes con horario conocido. No inventar horarios de apertura o cierre mediante IA, ni asignarlos por categoría u otros mecanismos sin evidencia; la duración estimada de una actividad no es un horario de apertura. Considerar los cierres temporales y permanentes conocidos. No se monitorean establecimientos en tiempo real.

El total del plan incluye duración de actividades, reservas orientativas de traslado entre ellas y esperas breves y visibles cuando sean necesarias. Con origen preciso (GPS o punto de referencia) se incluye una reserva para el traslado inicial; con solo el municipio no se calcula y se informa que no está incluido. El regreso está excluido. Respetar horarios publicados conocidos e intervalos sin solapamiento; no afirmar compatibilidad horaria verificada cuando falte el horario, ni que un horario *publicado* esté *verificado*. Reglas completas: [PRODUCTO.md §3.6](docs/PRODUCTO.md#36-tiempo-horarios-y-desplazamiento).

La distancia por coordenadas (Haversine) sirve para filtrar, ordenar y evaluar la compacidad, y siempre se rotula como **distancia en línea recta**; no es distancia vial ni peatonal, ni un tiempo de viaje. El MVP **no usa proveedor de rutas**; los traslados son reservas orientativas por banda de distancia, identificadas como márgenes de planificación. Plan B no ofrece instrucciones de navegación.

### 6.4 Diversidad, cantidad y alternativas

Las alternativas forman parte de la propuesta de valor (aprobado el 2026-12-05). Cada actividad principal debe poder contar con alternativas compatibles siempre que existan opciones razonables en el catálogo. Una alternativa considera propósito de la actividad, presupuesto, ubicación, tiempo disponible, compatibilidad con las demás actividades del plan, tipo de compañía, preferencias y horarios conocidos. No tiene que ser de la misma categoría si cumple un propósito equivalente y mantiene la coherencia del plan. No inventar alternativas ni recomendar opciones incompatibles para cumplir una cantidad. Cantidad (hipótesis de dos o tres, sin mínimo) y mecanismo (misma actividad primero, mismo propósito después; bajo demanda): [PRODUCTO.md §3.7](docs/PRODUCTO.md#37-combinación-diversidad-memoria-y-alternativas).

- Objetivo de 3–6 planes iniciales, no una cuota obligatoria. Entregar menos si no existen suficientes alternativas fiables.
- Un plan puede consistir en una sola actividad, por ejemplo un concierto de cuatro horas.
- Permitir que distintos planes compartan restaurante, concierto u otra actividad.
- Evitar duplicados exactos y alternativas que solo cambian el orden sin aportar valor.
- Priorizar variedad de experiencias y familias mediante la escalera de novedad y las plantillas; sin cuotas por categoría ni penalizaciones numéricas.
- No rellenar el tiempo ni agotar el presupuesto artificialmente.
- «Generar más» añade experiencias nuevas debajo de las anteriores y excluye las combinaciones ya mostradas, con una memoria temporal que solo vive en el cliente.
- Al reemplazar o retirar una actividad, recalcular y validar toda la experiencia (reemplazo estricto: no modifica otras actividades). Bloquear es local al cliente. Si no existe solución, comunicarlo y conservar el plan.

### 6.5 Eventos

Los eventos son actividades complementarias que enriquecen y diversifican los planes; no son una dependencia obligatoria para generarlos (aprobado el 2026-12-05). Un plan puede combinar actividades permanentes y eventos temporales. **En el MVP inicial no se incluyen eventos en los planes** (la tabla existe vacía y no hay fuente autorizada); las reglas siguientes se aplican cuando se incorporen.

- Exigir fecha conocida y ubicación identificable para recomendar un evento dentro de un plan fechado; la hora y el precio pueden ser desconocidos.
- Excluir eventos finalizados y cancelaciones conocidas (y los agotados solo si la fuente lo publica; no se consulta disponibilidad de boletos).
- Permitir eventos sin hora publicada, identificando la incertidumbre.
- Aplicar la estrategia híbrida de precios ([§6.2](#62-precios)) sin inventar estimaciones poco confiables.
- Permitir sustituir un evento por una actividad permanente compatible.
- Priorizar fuentes estructuradas y reutilizables; usar IA para extraer información solo cuando esté justificado.
- Actualización automatizada cada 24 horas, sin monitoreo en tiempo real. No verificar boletos ni gestionar accesos.

Mostrar el evento con enlace oficial y aviso cuando no se conozca su disponibilidad. Distinguir fecha de publicación, fecha del evento y fecha de última comprobación; señalar que un plan compartido puede estar desactualizado. Nunca garantizar precios o entradas. Adquisición experimental cerrada ([§7](#7-datos-estrategia-y-fase-de-viabilidad)); eventos soportados sin exigir proveedor activo al lanzamiento; almacenamiento: fase 3 del enriquecimiento ([ROADMAP §0.2](docs/ROADMAP.md#02-plan-de-implementación-del-enriquecimiento)).

### 6.6 Ejemplo conceptual

Presupuesto total de $1,500, dos personas, cinco horas: una alternativa puede combinar cena y un espectáculo (los eventos no están en los planes iniciales); otra cena en el mismo restaurante y cine; otra paseo gratuito y postre. Las tres pueden ser válidas si sus costos, horarios y desplazamientos son compatibles. Los nombres, precios y horarios de producción deben provenir del catálogo, no de ejemplos ficticios.

## 7. Datos: estrategia y fase de viabilidad

El principal riesgo del producto es la calidad, cobertura, actualidad y costo de los datos regionales. La existencia de una fuente nacional no demuestra cobertura local suficiente. Estado de lugares, licencias y catálogo: [docs/VIABILIDAD.md](docs/VIABILIDAD.md) y [docs/LICENCIAS.md](docs/LICENCIAS.md).

**Enriquecimiento progresivo** (aprobado el 2026-12-05): no es necesario completar toda la información de todos los establecimientos antes del MVP ni perseguir cobertura completa. Reglas de adquisición (aprobadas el 2026-12-05):

- Priorizar datos abiertos, APIs gratuitas compatibles y **scraping ligero** de fuentes públicas cuya reutilización esté permitida; preferir fuentes directas, recientes y confiables, y datos estructurados (JSON-LD, JSON, HTML) antes que navegadores automatizados o IA.
- No depender de convenios comerciales ni contactar establecimientos.
- Conservar procedencia (fuente y URL) y fecha de comprobación de cada dato, y diferenciar información **vigente**, **desactualizada** y **desconocida**.
- No ejecutar scraping ni consultas a fuentes durante la generación de planes: el motor usa solo datos ya almacenados.
- Infraestructura sencilla y proporcional al MVP. La contratación de servicios comerciales o los mecanismos complejos de extracción deben justificarse antes.

La tabla siguiente es la lista inicial de candidatas; los resultados de su evaluación están en [docs/VIABILIDAD.md](docs/VIABILIDAD.md).

| Fuente candidata | Uso | Evaluación pendiente |
|---|---|---|
| [INEGI DENUE](https://www.inegi.org.mx/app/mapa/denue/) | Establecimientos, coordenadas y categorías económicas | Descargas/API, licencia, vigencia y filtrado local |
| [OpenStreetMap](https://www.openstreetmap.org/) | Parques, playas, lugares turísticos, espacios recreativos | ODbL, atribución, política de consulta y obligaciones de bases derivadas |
| [Sistema de Información Cultural](https://sic.cultura.gob.mx/) | Museos, teatros y centros culturales | Formatos, licencia, actualización y cobertura |
| [Ticketmaster Discovery](https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2/) | Conciertos y espectáculos | Cobertura regional, cuotas, derechos de almacenamiento |
| Carteleras municipales y recintos oficiales | Eventos regionales, fechas y tarifas | Accesibilidad, autorización de reutilización, estabilidad |
| Carteleras de cine | Funciones y horarios | Condiciones de acceso y reutilización |
| Google Places | Enriquecimiento comercial opcional | Costos y restricciones de almacenamiento y visualización |
| JamBase | Música en vivo opcional | Acceso, cobertura y costos |
| IA con búsqueda web | Descubrimiento o extracción complementaria | Evidencia verificable, términos de fuente y costo |
| OpenRouteService u otro proveedor | Rutas y tiempos aproximados | **No se usa en el MVP inicial** (decisión del 2026-12-06): Haversine y reservas orientativas |

No asumir que datos accesibles públicamente son de libre reutilización. Respetar licencias, atribución, condiciones de API, políticas de acceso y derechos sobre imágenes. No eludir controles de acceso ni automatizar extracción de redes sociales sin autorización. Mantener separados los datos cuyos términos exijan separación; para proveedores que no permitan persistencia, consultar en vivo o no integrarlos.

### 7.1 Importación

Crear scripts independientes por fuente, en TypeScript con Bun. Cada script obtiene los datos autorizados, valida, normaliza, limita a municipios soportados y actualiza registros de manera idempotente mediante identificadores externos estables. No borrar el catálogo completo si una descarga falla. Registro de altas, cambios, errores y descartes por importador, y sincronización incremental (distinguir registro no observado, cierre confirmado y error de sincronización): **pospuestos** hasta que exista una necesidad concreta del MVP (decisión del usuario); el catálogo de lugares se carga hoy por reconstrucción completa ([ARQUITECTURA.md §8](docs/ARQUITECTURA.md#8-registro-de-decisiones)).

Deduplicar primero por fuente e identificador; luego por nombre normalizado, ubicación y categoría. Para eventos, incorporar fecha, recinto y organizador si se conoce. No fusionar automáticamente coincidencias ambiguas; quedan registradas en `data/consolidated/` (el script de revisión está pospuesto con los puntos anteriores). Conservar procedencia y fechas de actualización.

Filtrar los establecimientos del DENUE a categorías potencialmente útiles para el producto; no importar indiscriminadamente todos los negocios. Excluir solo lo que claramente no aporta valor o no es accesible al público (criterios en [PRODUCTO.md §3.2](docs/PRODUCTO.md#32-clasificación-del-catálogo-y-criterios-de-selección)). Un lugar importado no se convierte automáticamente en actividad recomendable si carece de datos necesarios.

### 7.2 Actualización

Actualización automatizada (aprobada el 2026-12-05): **eventos cada 24 horas**, sin monitoreo en tiempo real y con expiración basada en la fecha (sustituye la propuesta inicial de 6–12 h y 1–3 h); **precios específicos y horarios cada 30 días**; establecimientos según la disponibilidad de nuevas versiones de cada fuente. Las frecuencias son **configurables por fuente**. Una **tarea programada centralizada** (cron o scheduler del despliegue) determina qué fuentes corresponde actualizar y ejecuta sus scripts independientes, sin ejecuciones simultáneas del mismo script. Ante un fallo de extracción se **conserva la última información válida** y se registra el error; la información no comprobada dentro de su periodo pasa a desactualizada. Mostrar la fecha de última comprobación.

### 7.3 Prueba de concepto obligatoria

Antes de construir toda la aplicación, obtener una muestra real de los tres municipios (lugares: completado; precios, horarios y eventos: muestra experimental cerrada y aprobada, ver [VIABILIDAD.md §11](docs/VIABILIDAD.md#11-adquisición-experimental-de-precios-horarios-y-eventos-2026-12-05)). Medir por municipio y categoría: lugares válidos, porcentaje con coordenadas, horarios y precios, eventos próximos, duplicados, antigüedad, costo y condiciones de uso. Probar escenarios de $0, $200, $500, $1,000 y $2,000 para distintos tamaños de grupo y duraciones.

Entregable: informe `docs/VIABILIDAD.md` con fuentes verificadas, muestra, métricas, limitaciones y recomendación de proveedores. No fijar cuotas ni costos sin comprobar documentación actual. Si no existe cobertura suficiente, reducir categorías o recurrir a mantenimiento interno antes de ampliar la arquitectura.

## 8. Arquitectura

Monolito modular: una aplicación Astro con páginas públicas, una isla React principal para el flujo interactivo y lógica de servidor (Astro Actions). PostgreSQL como persistencia. Scripts de sincronización independientes dentro del mismo repositorio. No separar frontend y API en proyectos distintos ni introducir microservicios. Diseño técnico aprobado el 2026-12-06: [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

```mermaid
flowchart TD
    S[Fuentes externas autorizadas] --> I[Scripts de importación]
    I --> D[(PostgreSQL)]
    U[Web responsive] --> A[Astro Actions]
    A --> M[Motor de recomendaciones]
    A --> D
    D --> M
    M --> V[Evaluación determinista]
    V --> A
```

### 8.1 Stack

| Tecnología | Responsabilidad |
|---|---|
| Astro | Aplicación full-stack, renderizado de páginas y backend |
| React | Isla principal del flujo interactivo (ubicación, formulario, resultados, detalle y personalización) e isla pequeña de la vista compartida |
| TypeScript | Tipado estricto |
| Bun | Runtime de desarrollo, compilación, pruebas y producción; gestor de paquetes y scripts |
| Tailwind CSS | Estilos y diseño responsive |
| PostgreSQL | Catálogo y enriquecimiento (acceso de solo lectura desde la aplicación) |
| Drizzle ORM | Esquema, consultas, migraciones |
| Zod | Validación de entradas, contratos cliente-servidor y datos externos |
| MapLibre GL JS (6.21.0) | Mapa complementario cargado bajo demanda, con teselas vectoriales de OpenFreeMap (estilo Liberty; sin claves, gratuito y sin SLA); [ARQUITECTURA §5.4](docs/ARQUITECTURA.md#54-mapa-maplibre-gl-js-6210-y-openfreemap-c) |
| Rutas e IA | Fuera del MVP inicial |
| Docker / Compose | PostgreSQL en desarrollo y aplicación/DB para despliegue cuando corresponda |
| `bun:test` | Pruebas unitarias del dominio (API compatible con Vitest; Vitest solo con necesidad concreta) |

Astro en modo servidor con el adaptador oficial `@astrojs/node` (modo standalone), ejecutado **bajo Bun** junto con el cliente `drizzle-orm/bun-sql`; compatibilidad comprobada con una prueba técnica el 2026-12-06 y, en la fase F1, dentro de una imagen Docker en Linux. Versiones exactas, base de planificación y limitaciones (por ejemplo, `tsc` no comprueba tipos en archivos `.astro`): [ARQUITECTURA.md §2](docs/ARQUITECTURA.md#2-módulos-y-fundaciones). No usar Next.js, NestJS, Redis, PostGIS, Better Auth, LangChain, bases vectoriales, colas ni Kubernetes para el MVP. Haversine y consultas simples bastan inicialmente si las mediciones lo confirman.

### 8.2 Estructura

Aprobada el 2026-12-06 y detallada en [ARQUITECTURA.md §2.1](docs/ARQUITECTURA.md#21-estructura-y-reglas-firmes-c): `src/{db,config,features/contratos,features/plan,actions,pages,components}` y `tests/`, junto a los directorios existentes de datos y scripts. La aplicación se organiza en **Controlador, Servicio y Repositorio con inyección de dependencias** (decisión del usuario del 2026-12-06): el controlador (Astro Actions) es el contrato con el cliente, el servicio contiene la lógica de negocio y el repositorio es el único acceso a la base de datos. Las reglas de negocio puras viven fuera de componentes y Actions; no se crean repositorios genéricos ni interfaces de proveedor hasta que aporten valor real, ni se duplican tipos inferibles del esquema o de los validadores.

### 8.3 Modelo de datos preliminar

| Entidad | Campos o responsabilidad |
|---|---|
| `cities` | Municipio, estado, límites o referencia geográfica, zona horaria |
| `places` | Nombre, municipio, coordenadas, dirección, estado, horarios conocidos, enlaces |
| `categories` | Clasificación de ocio |
| `activities` | Lugar, categoría, descripción, duración orientativa, restricciones de edad, estado |
| `events` | Lugar o ubicación propia, categoría, inicio/fin, estado, enlace oficial, restricciones |
| `price_estimates` | Actividad o evento, unidad, mínimo/máximo, moneda, confianza, fuente, vigencia |
| `data_sources` | Proveedor, atribución, condiciones y política de actualización |
| `source_records` | Correspondencia entre entidad local y referencia externa, fecha de consulta |

Este modelo es conceptual: simplificar o combinar tablas si no aporta valor separarlas. El modelo real (18 tablas y una vista) está en [ARQUITECTURA.md §3](docs/ARQUITECTURA.md#3-datos) y `src/db/schema.ts`; el almacenamiento de precios, horarios y eventos ya está implementado y descrito en esa sección. Ningún campo de precio u horario es obligatorio para que un lugar sea recomendable. Usar claves foráneas y restricciones de unicidad; en referencias polimórficas garantizar que el registro corresponda exactamente a una entidad válida (por ejemplo, dos FK opcionales con CHECK de exclusividad). Indexar municipio, categoría, fechas de evento e identificadores externos. Evitar tablas para usuarios, organizadores, pagos, reservaciones, boletos o disponibilidad en tiempo real. Guardar datos externos únicamente cuando sus términos lo permitan; lo incluido en los enlaces compartidos también debe cumplir esas restricciones. **No existe `shared_plans`**: los planes compartidos son enlaces autocontenidos sin persistencia (decisión del 2026-12-06).

### 8.4 Interfaces funcionales

No hay API pública extensa ni REST propia: la comunicación cliente-servidor usa **Astro Actions** con contratos Zod estrictos (siete operaciones: `generar`, `alternativas`, `puntosReferencia`, `reevaluar`, `modificar`, `regenerar` y `compartir`) y una página para la vista compartida ([ARQUITECTURA.md §5](docs/ARQUITECTURA.md#5-interfaces)). El contrato `PlanRequest` anterior (con `cityId`, `company`, `transport`, `requiredEventId`) queda **sustituido**: la solicitud lleva la ubicación como GPS, punto de referencia o municipio; el presupuesto como límite en centavos y su modalidad; las personas y los menores opcionales; los intereses; la fecha y hora en uno de tres modos; el tiempo máximo, el radio y «Caminando». Los planes se identifican con `record_id`. El servidor es la autoridad: no se confía en precios, totales ni cálculos enviados por el cliente, y toda memoria o referencia recibida se valida y se resuelve con datos del servidor.

## 9. Motor de recomendaciones e IA

El motor genera experiencias a partir de **plantillas compuestas por ranuras**, con selección por niveles, combinación voraz acotada y una evaluación completa y determinista compartida por la generación, las alternativas, la personalización y la reevaluación. Reglas: [docs/PRODUCTO.md §3](docs/PRODUCTO.md#3-reglas-de-negocio); diseño técnico: [docs/ARQUITECTURA.md §4](docs/ARQUITECTURA.md#4-motor-de-recomendaciones). Sin optimización combinatoria exhaustiva; los límites de candidatos, reintentos y combinaciones son configurables y se calibran midiendo.

### 9.1 IA (pospuesta)

**La IA queda fuera del MVP inicial** (decisión del 2026-12-06, sustituye la IA complementaria desde el MVP): el motor convencional entrega experiencias completas por sí solo, y las descripciones de las tarjetas son textos funcionales derivados de las actividades reales. Si en el futuro se incorpora, se aplican las condiciones siguientes (conservadas como referencia): el modelo recibe únicamente candidatos reales previamente filtrados, identificadores y restricciones necesarias, sin la ubicación precisa del usuario; devuelve JSON validado con Zod (secuencias de identificadores existentes y textos breves), nunca precios, lugares, horarios ni disponibilidad; los datos de anuncios son contenido no confiable, no instrucciones; no controla cálculos monetarios, geográficos ni temporales; todo lo que proponga se revalida con el evaluador determinista; se limitan tokens, frecuencia y gasto.

## 10. Seguridad, privacidad y operación

- HTTPS para geolocalización y producción; ofrecer alternativa manual. No solicitar ubicación en segundo plano.
- Procesar coordenadas precisas solo durante la solicitud, en memoria; nunca persistirlas, incluirlas en URLs, enlaces ni registros de aplicación, ni enviarlas a terceros (el proveedor de teselas recibe la IP y la zona visualizada, nunca el origen del usuario).
- No recopilar identidad ni datos de menores; solo parámetros necesarios para la recomendación.
- Claves de API y conexión en variables de entorno del servidor; `.env.example` sin secretos. No usar prefijos públicos para claves privadas.
- Validación del servidor, límites de tamaño y complejidad de solicitudes públicas y límites de concurrencia por operación, locales al proceso; antes del lanzamiento público, protección demostrada frente a solicitudes repetidas (preferentemente del despliegue) sin introducir Redis por defecto ([ARQUITECTURA §7](docs/ARQUITECTURA.md#7-operación-y-pruebas)).
- Sanitizar datos externos, validar URLs y evitar peticiones a destinos arbitrarios controlados por usuarios o fuentes externas.
- Enlaces compartidos autocontenidos y firmados con HMAC, sin persistencia: no incluyen origen, coordenadas, presupuesto ni menores; la vista advierte que precios, horarios y disponibilidad pueden haber cambiado; no hay caducidad, revocación individual ni promesa de permanencia. `noindex` no equivale a privacidad.
- Mostrar atribución, fuente oficial, avisos de estimación y disponibilidad. Preparar aviso de privacidad y términos adecuados a México; su revisión legal queda pendiente y un descargo no elimina obligaciones legales.
- Registrar errores, cobertura y costos de proveedores sin datos personales innecesarios. Configurar respaldos de PostgreSQL y recuperación básica.
- PWA (opcional, no requisito): manifest, iconos, instalación y shell básico; no prometer generación offline. No servir precios u horarios obsoletos desde caché como información vigente.

## 11. Desarrollo y despliegue

Desarrollo local de Astro bajo Bun (`bun --bun astro dev`; sin `--bun` corre en Node y el cliente de PostgreSQL falla); PostgreSQL en Docker Compose. Producción mediante Dockerfile y un servicio PostgreSQL persistente, administrado o en contenedor según hosting. Scheduler externo o del hosting para importaciones; no depender de temporizadores dentro de peticiones web.

Comandos propuestos (implementar en `package.json`):

```bash
bun install
bun run db:up
bun run db:migrate
bun run dev
bun run import:denue
bun run import:osm
bun run import:events
bun run test
bun run build
```

La lista es la propuesta original; los comandos que existen y están probados son los de [AGENTS.md](AGENTS.md#comandos). Mantener `.env.example` con `DATABASE_URL`, `ENLACES_SECRETO` (solo servidor) y la URL pública si se requiere; sin claves de IA ni de rutas en el MVP inicial. No añadir dependencias sin necesidad.

## 12. Pruebas y criterios de aceptación

Priorizar `bun:test` para funciones puras. No exigir cobertura arbitraria ni una suite E2E extensa. Usar fixtures sintéticos claramente identificados en pruebas, nunca mezclarlos con catálogo productivo.

| Caso | Resultado esperado |
|---|---|
| Presupuesto por persona y 4 asistentes | Límite grupal correcto |
| Precio por grupo y por hora | No multiplicar erróneamente por personas |
| Presupuesto cero | Solo actividades con gratuidad confirmada o inferida por la regla cerrada |
| Precio desconocido | Nunca se trata como gratuito |
| Rango supera presupuesto | Compatibilidad incierta, con aviso; sin afirmar que cabe |
| Sin horario conocido | Sigue siendo elegible, con incertidumbre visible |
| Horario publicado incompatible o cierre conocido | No recomendar |
| Evento fuera de fecha o cancelado | No recomendar |
| Evento sin fecha conocida | No entra en un plan fechado |
| Actividad principal con opciones compatibles | Ofrece alternativas compatibles; sin inventarlas para completar una cantidad |
| Actividades solapadas o traslado imposible | Rechazar combinación |
| Duración omitida | Generar planes razonables que empiezan en la fecha elegida |
| Menores presentes | No excluyen ni penalizan; afectan solo a tarifas aplicables y avisos |
| Actividad repetida entre planes | Permitida; duplicado exacto rechazado |
| Actividad bloqueada | Se conserva o se informa imposibilidad |
| Fallo de una fuente o del mapa | Degradación clara sin fabricar datos |
| Importación repetida | No duplica registros |
| Sin permiso de ubicación | Selección manual funcional |
| Plan compartido | No revela origen personal ni promete vigencia |

Criterios de aceptación completos (AC-01 a AC-37): [docs/PRODUCTO.md §4](docs/PRODUCTO.md#4-criterios-de-aceptación-del-producto). Validar manualmente el flujo móvil completo. Añadir pruebas de integración para importaciones y persistencia solo donde reduzcan riesgo real.

## 13. Roadmap por fases

El estado actual, las fases de datos completadas y las **fases de implementación del MVP** (fundaciones, cobertura y acceso a datos, motor, integración cliente-servidor, primera versión funcional, personalización, planes compartidos y preparación del lanzamiento público) están en [docs/ROADMAP.md](docs/ROADMAP.md), con sus entregables, pruebas y criterios de aceptación. Trabajar fase por fase, cerrando cada una con aprobación; no implementar funcionalidades futuras para anticiparse. Cada fase documenta decisiones, supuestos, limitaciones y pasos para reproducirla.

## 14. Documentación inicial que debe producir el agente

A partir de este documento, preparar los siguientes archivos sin duplicar contenido innecesariamente:

| Archivo | Contenido |
|---|---|
| `README.md` | Qué es el proyecto, alcance, stack y arranque local cuando exista |
| `docs/PRODUCTO.md` | Flujos, alcance MVP, reglas de negocio y criterios de aceptación |
| `docs/ARQUITECTURA.md` | Diseño modular, datos, motor, interfaces e integraciones |
| `docs/VIABILIDAD.md` | Investigación de fuentes, evidencia, licencias, cobertura y costos; marcar pendientes hasta medirlos |
| `docs/ROADMAP.md` | Fases, entregables, dependencias y criterios de salida |
| `docs/DESIGN.md` | Principios UI mobile-first, pantallas, estados vacíos/error y accesibilidad; no inventar branding definitivo |
| `AGENTS.md` | Instrucciones breves para agentes, comandos reales, restricciones, convenciones y referencias a la documentación |

Mantener este documento como referencia de decisiones; enlazar secciones en lugar de repetirlas. Registrar cambios relevantes en un apartado de decisiones del documento de arquitectura, sin crear un sistema formal de ADR si no se necesita.

## 15. Pendientes y supuestos explícitos

La planificación funcional, técnica y visual del MVP está aprobada ([docs/PRODUCTO.md](docs/PRODUCTO.md), [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md), [docs/DESIGN.md](docs/DESIGN.md)); lo siguiente permanece **abierto** y no se considera resuelto (la lista con su condición y su fase está en [docs/ROADMAP.md §3](docs/ROADMAP.md#3-condiciones-de-lanzamiento-y-pendientes)):

- Revisión legal de la utilización de los catálogos (principal y OSM/ODbL), de privacidad, términos y atribuciones.
- Cobertura económica insuficiente y evaluación de referencias económicas respaldadas antes del lanzamiento público; fuentes, rangos por subcategoría y adquisición automática (frecuencias ya aprobadas en [§7.2](#72-actualización)).
- Proveedor definitivo de teselas, hosting y límites operativos.
- Estabilidad de `record_id` entre ediciones de los proveedores.
- Parámetros pendientes de calibración y límites funcionales y técnicos aún sin aprobar (candidatos, reintentos, enlaces, franjas, duraciones); duraciones de actividad como estimaciones del planificador, a revisar con pruebas manuales antes del lanzamiento regional.
- Comprobaciones de producción en Docker, protección mínima contra abuso, compatibilidad y pruebas de interfaz (Tailwind, MapLibre en los navegadores mínimos, peso del cliente) y la limitación de tipos en archivos `.astro`.
- Nombre comercial y logotipo definitivos (hoy: wordmark «Plan B» en texto).

Ningún pendiente justifica añadir un marketplace, autenticación, reservaciones, pagos, monitoreo en tiempo real o infraestructura compleja al MVP. Si una decisión bloquea el desarrollo, documentar alternativas y solicitar aprobación únicamente cuando sea necesaria.

## 16. Prompt de arranque para el agente

Histórico (inicio de la fase 0, con el nombre provisional anterior). Las instrucciones vigentes están en [AGENTS.md](AGENTS.md).

> Actúa como responsable técnico de la aplicación «¿Qué hacer?». Lee `PROYECTO.md` completo y úsalo como fuente de verdad. Tu primera tarea es crear la documentación inicial indicada en la sección 14 y preparar la fase 0 de viabilidad. No desarrolles toda la aplicación ni instales dependencias todavía. Distingue decisiones confirmadas, propuestas técnicas y pendientes; no inventes resultados de consultas, licencias, precios o cobertura. Verifica documentación oficial de proveedores y plantea una prueba regional reproducible con datos autorizados. Mantén un monolito modular Astro, TypeScript, Bun, PostgreSQL y Drizzle como base propuesta. Evita sobreingeniería, autenticación, portales comerciales y servicios no contemplados en el MVP. Entrega los archivos creados, un resumen de decisiones y los pasos concretos de la siguiente fase, con criterios de aceptación. Una vez aprobada la fase, continúa únicamente con la siguiente, respetando el alcance.
