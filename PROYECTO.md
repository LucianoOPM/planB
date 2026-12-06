# Plan B — Documento maestro del proyecto

> Estado: preparación de datos y base de datos completadas; adquisición experimental de precios, horarios y eventos cerrada y aprobada; implementación del enriquecimiento en curso por fases (ver [docs/ROADMAP.md](docs/ROADMAP.md)) · Nombre técnico: `hangout-app` · Mercado inicial: Tampico, Ciudad Madero y Altamira, Tamaulipas, México.

## 1. Propósito del documento

Este documento es la fuente de verdad del proyecto. Su [§2](#2-definición-del-producto) es la **definición oficial del producto**; el resto consolida las decisiones funcionales, el alcance del MVP, la arquitectura propuesta y los criterios de aceptación. Las propuestas técnicas son revisables cuando la investigación aporte evidencia; no ampliar el alcance sin justificarlo.

## 2. Definición del producto

**Plan B** es una plataforma de descubrimiento, recomendación y planificación de actividades recreativas, gastronómicas, sociales, culturales y de entretenimiento (definición aprobada el 2026-12-05; sustituye el nombre provisional «¿Qué hacer?»). Responde a la pregunta:

> ¿Qué puedo hacer con mi tiempo libre, considerando mi presupuesto, ubicación, compañía y preferencias, y qué alternativas tengo si algo no sale como esperaba?

Genera planes personalizados a partir de: ubicación, presupuesto, tiempo disponible, cantidad de personas, tipo de compañía, preferencias e intereses, compatibilidad entre actividades, distancias y tiempos estimados de traslado, precios publicados o estimados, horarios publicados cuando existan y eventos temporalmente compatibles. Alcance geográfico inicial: Tampico, Ciudad Madero y Altamira.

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
| Plataforma | Web responsive, instalable como PWA |
| Fecha | Hoy por defecto; permitir fechas futuras |
| Ubicación | Geolocalización consentida o selección manual |
| Presupuesto | Total del grupo o por persona, en MXN; aceptar $0 |
| Compañía | Solo, pareja, amigos o familia; considerar presencia de menores |
| Duración | Opcional; determina cuántas actividades caben, no cuántos planes deben mostrarse |
| Preferencias | Intereses opcionales de selección múltiple que priorizan sin restringir; «Sorpréndeme» por defecto (ver [PRODUCTO.md §2.4](docs/PRODUCTO.md#24-intereses-del-usuario-c)) |
| Distancia | Radio máximo opcional; zona metropolitana como cobertura inicial |
| Transporte | Automóvil, a pie o transporte público como dato opcional; mostrar distancias y tiempos aproximados |
| Resultados | Actividades individuales y planes compuestos; cantidad dinámica, objetivo orientativo de 3–6 planes |
| Alternativas | Cada plan contempla actividades principales y alternativas compatibles ante imprevistos, según presupuesto, tiempo, ubicación y propósito; la incertidumbre se resuelve con alternativas, no con garantías de disponibilidad; cantidad y mecanismo de sustitución se definen en la etapa del generador ([§6.4](#64-diversidad-cantidad-y-alternativas)) |
| Diversidad | Permitir actividades repetidas entre planes, evitar planes equivalentes |
| Precios | Estrategia híbrida: publicado, estimación específica, estimación por subcategoría o desconocido, con unidad de cobro; desconocido nunca equivale a gratuito ([§6.2](#62-precios)) |
| Horarios | Opcionales; criterio de selección y priorización por compatibilidad; su ausencia no impide recomendar; nunca inventados ([§6.3](#63-tiempo-horarios-y-desplazamiento)) |
| Eventos | Actividades complementarias que enriquecen los planes; nunca una dependencia obligatoria para generarlos; requieren fecha conocida y ubicación identificable ([§6.5](#65-eventos)) |
| Agenda | Cartelera independiente de eventos **pospuesta** fuera del MVP (decisión del 2026-12-05) |
| Interacción | Regenerar, reemplazar, bloquear actividades y compartir mediante enlace; el detalle se define en la etapa del generador |
| IA | Complemento del algoritmo desde el MVP, no autoridad sobre hechos o cálculos; para extraer datos, solo cuando esté justificado |
| Datos | Datos abiertos, APIs gratuitas compatibles y scraping ligero de fuentes públicas con reutilización permitida; sin convenios comerciales ni contacto con establecimientos; enriquecimiento progresivo y actualización automatizada por fuente ([§7](#7-datos-estrategia-y-fase-de-viabilidad)) |
| Disponibilidad | Informativa; recomendaciones, no garantías; advertir cuando no esté verificada |
| Cuentas | Sin registro de visitantes ni autenticación en MVP |
| Negocio | Gratuito inicialmente; monetización futura posible |
| Servicios | Admitir servicios de pago cuando su valor y costo estén justificados |

**Decisión de alcance más reciente:** no habilitar publicaciones, registro de establecimientos, cuentas de organizadores ni participación comercial en el MVP. La posibilidad discutida anteriormente queda diferida. No crear tablas, permisos o endpoints para funcionalidades futuras.

## 4. Alcance del MVP

### Incluido

1. Formulario de planificación con ubicación, dinero, personas y opciones adicionales.
2. Catálogo regional de lugares y actividades permanentes, complementado con eventos temporales, alimentado por importaciones externas y enriquecido de forma progresiva.
3. Motor que construye, valida, ordena y presenta múltiples planes, con alternativas compatibles para sus actividades.
4. Detalle de planes con horarios sugeridos, costos desglosados (publicados, estimados o desconocidos), fuentes, distancia y traslado aproximados.
5. Regeneración, bloqueo y sustitución de actividades manteniendo las restricciones.
6. Compartir planes mediante enlaces públicos, sin incluir coordenadas personales de origen.
7. Scripts internos de importación, actualización y corrección de datos; instalación PWA básica.

### Excluido

Aplicaciones nativas, cuentas de usuarios, favoritos e historial persistente por usuario, portal comercial, organizadores, moderación pública, panel administrativo completo, publicidad, notificaciones, recomendaciones meteorológicas, navegación GPS, reseñas propias, expansión nacional, sistemas multiagente, infraestructura distribuida. Pospuesta: cartelera o agenda independiente de eventos.

Plan B **no es responsable** de: gestionar reservaciones; consultar disponibilidad de mesas, ocupación o aforo en tiempo real; verificar disponibilidad de boletos, vender entradas o gestionar accesos; procesar pagos de actividades o realizar intermediación comercial; garantizar precios, horarios o la realización de actividades; monitorear en tiempo real la ejecución de un itinerario; mantener una cobertura exhaustiva de información de todos los establecimientos. No desarrollar funcionalidades, integraciones, modelos de datos ni infraestructura destinados exclusivamente a resolver estos problemas.

## 5. Experiencia de usuario

### Flujo principal

1. Solicitar ubicación mediante permiso explícito. Si falla o se rechaza, permitir seleccionar municipio o punto de referencia manual.
2. Solicitar presupuesto, modalidad de presupuesto y cantidad de personas. Fecha por defecto: hoy.
3. Mostrar preferencias avanzadas opcionales: duración, hora de inicio o franja horaria, tipo de compañía, presencia de menores, intereses, radio y transporte.
4. Generar planes con alternativas para sus actividades y mostrar el costo total estimado, duración, actividades, incertidumbres y procedencia de datos.
5. Permitir abrir detalles, recurrir a las alternativas, regenerar resultados, sustituir actividades, conservar actividades favoritas dentro del plan y compartirlo.

No exigir todos los filtros antes de mostrar resultados. La interfaz debe explicar claramente el significado de presupuesto por persona y total. Usar diseño mobile-first, tipografía legible y evitar saturación de tarjetas.

### Agenda de eventos (pospuesta)

La cartelera independiente de eventos queda fuera del MVP (decisión del 2026-12-05). Los eventos se usan dentro de los planes ([§6.5](#65-eventos)). Si se retoma, partir de lo ya definido: explorar eventos sin presupuesto, mostrar fecha, recinto, precio si existe, enlace oficial y última actualización, y planear alrededor de un evento sin modificar el presupuesto en silencio.

## 6. Reglas de negocio

### 6.1 Parámetros

- Presupuesto no negativo, moneda MXN. Si el importe es por persona, multiplicarlo por el número de participantes para calcular el límite total.
- Número de participantes entero positivo. Validar límites técnicos de entrada; definir el máximo durante la implementación.
- Menores: utilizar restricciones de edad conocidas; evitar actividades exclusivamente para adultos cuando existan menores. Si no hay información de edad suficiente, señalar incertidumbre.
- Fecha y hora interpretadas en `America/Monterrey`; almacenar instantes temporales con zona horaria y preservar la fecha local para eventos de día completo.
- Si se selecciona hoy, no recomendar actividades cuyo inicio ya pasó, salvo que la fuente confirme que permiten acceso posterior.
- Duración omitida: no asumir tiempo ilimitado ni plan de varios días. Proponer duraciones razonables dentro de la fecha elegida y mostrarlas.
- Medio de transporte omitido: identificar el supuesto utilizado para estimar traslados; no presentar estimaciones como rutas confirmadas.

### 6.2 Precios

Estrategia **híbrida** (aprobada el 2026-12-05). Se admiten, en este orden de prioridad cuando resulten aplicables a la actividad recomendada:

1. Precios publicados por fuentes identificables.
2. Estimaciones específicas de un establecimiento cuando exista evidencia suficiente.
3. Estimaciones por subcategoría cuando sean razonablemente confiables.
4. Precio desconocido cuando no exista información suficiente.

Prioridad por tipo de actividad (aprobada el 2026-12-05): en **gastronomía**, referencias propias por subcategoría respaldadas por muestras locales de precios, expresadas como un consumo de referencia consistente (por ejemplo, plato principal y bebida, combo individual, bebida y postre o porción individual) y distinguiendo consumo presencial y delivery; no se busca el precio individual de cada establecimiento gastronómico. En **actividades recreativas y culturales**, precios específicos publicados del establecimiento o la actividad. Todo precio indica su **unidad de cobro** (persona, entrada, partida, mesa, hora, grupo u otra) y sus condiciones conocidas. No inventar precios cuando no exista evidencia suficiente: se conservan como desconocidos.

Distinguir siempre precio publicado, estimado y desconocido. Un precio desconocido **nunca** se interpreta como gratuito; la gratuidad debe estar respaldada por información razonablemente confiable. Usar rangos cuando sea posible en lugar de estimaciones con precisión artificial; no asignar precios específicos ficticios. Los precios sirven para evaluar la compatibilidad de actividades y alternativas con el presupuesto; no es necesario conocer el precio exacto de todo el catálogo. No implementar precios en tiempo real, monitoreo permanente de menús, procesamiento de pagos ni integraciones comerciales solo para mejorar la precisión.

Pendientes de aprobación tras la etapa de adquisición experimental: rangos por subcategoría, fuentes, mecanismos de adquisición y reglas de almacenamiento (frecuencias: [§7.2](#72-actualización)). Como punto de partida para esa investigación (no como decisión): modelar gratuito, por persona, por grupo, por hora, consumo estimado y rango, con unidad, moneda, mínimo, máximo, fuente, fecha de observación y confianza, y tarifas por edad cuando haya evidencia.

Trabajar con centavos enteros o decimal exacto; no usar aritmética monetaria de punto flotante. El costo grupal debe considerar cantidad, unidad y duración. Incluir cargos obligatorios conocidos. No incluir transporte en el presupuesto de actividades en el MVP; advertir expresamente esta exclusión y no describir un plan de $0 como salida totalmente gratuita si el traslado pudiera costar dinero.

Regla conservadora propuesta: un plan se considera ajustado cuando la suma de máximos estimados no supera el presupuesto. Si solo el mínimo cabe, mostrarlo aparte como alternativa con riesgo de exceder el presupuesto, no como plan validado. Un presupuesto de $0 solo admite actividades con gratuidad respaldada. El tratamiento de actividades con precio desconocido en planes con presupuesto (excluirlas, darles menor prioridad o mostrarlas con aviso) se decide en la etapa del generador; nunca cuentan como gratuitas.

### 6.3 Tiempo, horarios y desplazamiento

Los horarios de los establecimientos son **opcionales**: información complementaria y criterio de selección y priorización por compatibilidad horaria (aprobado el 2026-12-05). Distinguir tres conceptos:

- **Horario publicado** del establecimiento: dato de una fuente.
- **Duración estimada** de una actividad: sugerencia del planificador; puede estimarse con reglas generales por categoría.
- **Horario sugerido** dentro de un plan: resultado del planificador.

Con horario publicado: usarlo para priorizar actividades compatibles con el intervalo solicitado y evitar recomendaciones que contradigan horarios vigentes conocidos, sin presentarlo como garantía de apertura. Sin horario conocido: el establecimiento sigue siendo recomendable, se identifica la incertidumbre y puede recibir menor prioridad frente a opciones equivalentes con horario conocido. No inventar horarios de apertura o cierre mediante IA, ni asignarlos por categoría u otros mecanismos sin evidencia; la duración estimada de una actividad no es un horario de apertura. Considerar los cierres temporales y permanentes conocidos. No se monitorean establecimientos en tiempo real.

El total del plan incluye duración de actividades, traslados entre ellas y margen razonable cuando sea necesario. Cuando se conozca el origen y se utilice para planificar, incluir el traslado inicial en la duración estimada e indicar si el regreso está excluido. Respetar horarios publicados conocidos, fechas de eventos e intervalos sin solapamiento; no afirmar compatibilidad horaria verificada cuando falte el horario.

La distancia por coordenadas (Haversine) sirve para prefiltrar; no confundirla con distancia vial. Consultar un servicio de rutas únicamente para candidatos relevantes. Si no hay cobertura de transporte público, indicar que no se dispone de estimación fiable en lugar de presentar una ruta de automóvil como transporte público.

### 6.4 Diversidad, cantidad y alternativas

Las alternativas forman parte de la propuesta de valor (aprobado el 2026-12-05). Cada actividad principal debe poder contar con alternativas compatibles siempre que existan opciones razonables en el catálogo. Una alternativa considera propósito de la actividad, presupuesto, ubicación, tiempo disponible, compatibilidad con las demás actividades del plan, tipo de compañía, preferencias y horarios conocidos. No tiene que ser de la misma categoría si cumple un propósito equivalente y mantiene la coherencia del plan. No inventar alternativas ni recomendar opciones incompatibles para cumplir una cantidad. La cantidad definitiva y los mecanismos de sustitución interactiva se definen en la etapa del generador de planes.

- Objetivo de 3–6 planes iniciales, no una cuota obligatoria. Entregar menos si no existen suficientes alternativas fiables.
- Un plan puede consistir en una sola actividad, por ejemplo un concierto de cuatro horas.
- Permitir que distintos planes compartan restaurante, concierto u otra actividad.
- Evitar duplicados exactos y alternativas que solo cambian el orden sin aportar valor.
- Priorizar variedad de experiencias, rangos de gasto y categorías; penalizar repetición excesiva sin prohibirla.
- No rellenar el tiempo ni agotar el presupuesto artificialmente.
- «Generar más» debe intentar excluir combinaciones ya mostradas.
- Al reemplazar o bloquear una actividad, recalcular y validar todo el plan. Si no existe solución, comunicarlo.

### 6.5 Eventos

Los eventos son actividades complementarias que enriquecen y diversifican los planes; no son una dependencia obligatoria para generarlos (aprobado el 2026-12-05). Un plan puede combinar actividades permanentes y eventos temporales.

- Exigir fecha conocida y ubicación identificable para recomendar un evento dentro de un plan fechado; la hora y el precio pueden ser desconocidos.
- Excluir eventos finalizados y cancelaciones conocidas (y los agotados solo si la fuente lo publica; no se consulta disponibilidad de boletos).
- Permitir eventos sin hora publicada, identificando la incertidumbre.
- Aplicar la estrategia híbrida de precios ([§6.2](#62-precios)) sin inventar estimaciones poco confiables.
- Permitir sustituir un evento por una actividad permanente compatible.
- Priorizar fuentes estructuradas y reutilizables; usar IA para extraer información solo cuando esté justificado.
- Actualización automatizada cada 24 horas, sin monitoreo en tiempo real. No verificar boletos ni gestionar accesos.

Mostrar el evento con enlace oficial y aviso cuando no se conozca su disponibilidad. Distinguir fecha de publicación, fecha del evento y fecha de última comprobación; señalar que un plan compartido puede estar desactualizado. Nunca garantizar precios o entradas. Adquisición experimental cerrada ([§7](#7-datos-estrategia-y-fase-de-viabilidad)); eventos soportados sin exigir proveedor activo al lanzamiento; almacenamiento: fase 3 del enriquecimiento ([ROADMAP §0.2](docs/ROADMAP.md#02-plan-de-implementación-del-enriquecimiento)).

### 6.6 Ejemplo conceptual

Presupuesto total de $1,500, dos personas, cinco horas: una alternativa puede combinar cena y concierto; otra cena en el mismo restaurante y cine; otra paseo gratuito y postre. Las tres pueden ser válidas si sus costos, horarios y desplazamientos son compatibles. Los nombres, precios y horarios de producción deben provenir del catálogo, no de ejemplos ficticios.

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
| OpenRouteService u otro proveedor | Rutas y tiempos aproximados | Cobertura por modo, cuotas, términos y costos |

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

Monolito modular: una aplicación Astro con páginas públicas, componentes React cuando requieran interacción y lógica de servidor. PostgreSQL como persistencia. Scripts de sincronización independientes dentro del mismo repositorio. No separar frontend y API en proyectos distintos ni introducir microservicios.

```mermaid
flowchart TD
    S[Fuentes externas autorizadas] --> I[Scripts de importación]
    I --> D[(PostgreSQL)]
    U[Web responsive / PWA] --> A[Astro: Actions y endpoints]
    A --> M[Motor de recomendaciones]
    A --> D
    D --> M
    M --> R[Proveedor de rutas]
    M --> L[LLM opcional en ejecución]
    M --> V[Validación determinista]
    V --> A
```

### 8.1 Stack

| Tecnología | Responsabilidad |
|---|---|
| Astro | Aplicación full-stack, renderizado de páginas y backend |
| React | Islas interactivas: formulario, edición de planes, mapas cuando convenga |
| TypeScript | Tipado estricto |
| Bun | Gestor de paquetes y ejecución de scripts |
| Tailwind CSS | Estilos y diseño responsive |
| PostgreSQL | Catálogo y planes compartidos |
| Drizzle ORM | Esquema, consultas, migraciones |
| Zod | Validación de entradas, datos externos y salidas de IA |
| Leaflet | Visualización de ubicaciones; proveedor de teselas con términos compatibles |
| Servicio de rutas | Distancia y duración estimadas |
| API de LLM | Combinación y presentación complementaria; proveedor pendiente |
| Docker / Compose | PostgreSQL en desarrollo y aplicación/DB para despliegue cuando corresponda |
| `bun:test` | Pruebas unitarias del dominio (API compatible con Vitest; Vitest solo con necesidad concreta) |

Utilizar Astro en modo servidor con adaptador compatible con el runtime elegido; Bun como gestor y scripts no obliga a ejecutar Astro sobre Bun. Propuesta prudente: adaptador Node para producción, verificar compatibilidad de versiones antes de instalar. No fijar versiones no verificadas. No usar Next.js, NestJS, Redis, PostGIS, Better Auth, LangChain, bases vectoriales, colas ni Kubernetes para el MVP. Haversine y consultas simples bastan inicialmente si las mediciones lo confirman.

### 8.2 Estructura orientativa

```text
que-hacer/
├── docs/
├── public/
├── scripts/
│   ├── import/
│   └── maintenance/
├── src/
│   ├── pages/
│   ├── actions/
│   ├── components/
│   ├── layouts/
│   ├── features/
│   │   ├── catalog/
│   │   ├── events/
│   │   ├── plans/
│   │   └── sharing/
│   ├── integrations/
│   │   ├── routing/
│   │   └── ai/
│   ├── db/
│   │   └── schema/
│   └── lib/
├── drizzle/
├── tests/
├── .env.example
├── compose.yaml
├── Dockerfile
├── drizzle.config.ts
└── package.json
```

Estructura propuesta, no requisito rígido. Colocar reglas de negocio puras fuera de componentes y endpoints; usar funciones y módulos sencillos. No crear repositorios genéricos, capas abstractas o interfaces de proveedor hasta que aporten valor real. No duplicar tipos inferibles del esquema o validadores.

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
| `shared_plans` | Identificador público aleatorio, snapshot mínimo del plan, fecha de creación y expiración si aplica |

Este modelo es conceptual: simplificar o combinar tablas si no aporta valor separarlas. El modelo real del catálogo de lugares está en [ARQUITECTURA.md §8](docs/ARQUITECTURA.md#8-registro-de-decisiones) y `src/db/schema.ts`; el almacenamiento de precios, horarios y eventos se decide tras su investigación. Ningún campo de precio u horario es obligatorio para que un lugar sea recomendable. Usar claves foráneas y restricciones de unicidad; en referencias polimórficas garantizar que el registro corresponda exactamente a una entidad válida (por ejemplo, dos FK opcionales con CHECK de exclusividad). Indexar municipio, categoría, fechas de evento e identificadores externos. Evitar tablas para usuarios, organizadores, pagos, reservaciones, boletos o disponibilidad en tiempo real. Guardar datos externos únicamente cuando sus términos lo permitan; los snapshots compartidos también deben cumplir esas restricciones.

### 8.4 Interfaces funcionales

No diseñar una API pública extensa. Utilizar Astro Actions para generar, regenerar y modificar planes y endpoints/páginas para planes compartidos, según convenga (la agenda está pospuesta). Contrato orientativo:

```ts
type PlanRequest = {
  location: { cityId: string; latitude?: number; longitude?: number };
  budget: { amountMinor: number; mode: 'group' | 'person'; currency: 'MXN' };
  people: number;
  date: string; // YYYY-MM-DD local
  startTime?: string;
  durationMinutes?: number;
  company?: 'solo' | 'couple' | 'friends' | 'family';
  hasMinors?: boolean;
  interests?: string[]; // vacío = «Sorpréndeme»; priorizan, no filtran
  radiusKm?: number;
  transport?: 'car' | 'walk' | 'transit';
  requiredEventId?: string; // pendiente: dependía de la agenda pospuesta
};
```

La respuesta incluirá planes, actividades con identificadores del catálogo y sus alternativas compatibles, rangos de costo grupal, duración, traslados, supuestos, fuentes, advertencias y estado de validación. Usar esquemas Zod como fuente de verdad. Para regeneración o reemplazo, reenviar las restricciones y los identificadores bloqueados/previos; validar todos en servidor. No confiar en precios ni totales enviados por el cliente.

## 9. Motor de recomendaciones e IA

1. Validar y normalizar la solicitud.
2. Consultar candidatos geográficos, estado de uso, edad, fecha, costos y horarios (los intereses no filtran; puntúan en el paso 6).
3. Construir combinaciones acotadas mediante reglas sencillas; eventos de hora fija actúan como anclas temporales.
4. Obtener estimaciones de ruta necesarias y ordenar actividades cronológicamente.
5. Calcular montos y duración en código; descartar incompatibilidades.
6. Puntuar relevancia (incluida la afinidad con los intereses elegidos), diversidad, cercanía y confianza de datos; eliminar combinaciones equivalentes.
7. Seleccionar alternativas compatibles para cada actividad principal cuando existan ([§6.4](#64-diversidad-cantidad-y-alternativas)).
8. Usar IA como complemento para proponer combinaciones adicionales o redactar nombres y descripciones.
9. Validar nuevamente cualquier combinación sugerida por el modelo y devolver resultados.

No implementar optimización combinatoria exhaustiva: limitar candidatos y combinaciones con valores configurables, medir rendimiento y ajustar. Un algoritmo greedy con varias semillas o plantillas de experiencia es suficiente para comenzar.

### 9.1 Contrato de IA

El modelo recibe únicamente candidatos reales previamente filtrados, identificadores y restricciones necesarias. No necesita ubicación precisa del usuario. Debe devolver JSON estructurado validado con Zod: secuencias de identificadores existentes y textos breves; no puede crear precios, lugares, horarios ni afirmar disponibilidad. Los datos de anuncios son contenido no confiable, nunca instrucciones del sistema; aislarlos y no conceder herramientas o permisos innecesarios al modelo.

La IA no controla cálculos monetarios, geográficos ni temporales. Si falla, excede el tiempo límite, devuelve datos inválidos o no está configurada, entregar planes del algoritmo sin IA. Limitar tokens, frecuencia y gasto. La extracción de datos mediante IA es opcional y requiere conservar evidencia; no convertir inferencias en hechos. No se necesita agente autónomo ni búsquedas web por cada solicitud.

## 10. Seguridad, privacidad y operación

- HTTPS para geolocalización y producción; ofrecer alternativa manual. No solicitar ubicación en segundo plano.
- Procesar coordenadas precisas solo durante la solicitud; evitar persistirlas, enviarlas a IA o incluirlas en enlaces y registros de aplicación. Si el proveedor de rutas necesita coordenadas, informar del tratamiento correspondiente.
- No recopilar identidad ni datos de menores; solo parámetros necesarios para la recomendación.
- Claves de API y conexión en variables de entorno del servidor; `.env.example` sin secretos. No usar prefijos públicos para claves privadas.
- Validación del servidor, límites de tamaño, frecuencia y complejidad de solicitudes públicas para prevenir abuso y costos inesperados. Usar límites del proveedor, plataforma o mecanismo simple sin introducir Redis por defecto.
- Sanitizar datos externos, validar URLs y evitar peticiones a destinos arbitrarios controlados por usuarios o fuentes externas.
- Enlaces compartidos con identificadores no secuenciales; no incluir origen personal. Mostrar fecha de generación y advertir si los datos cambiaron. Definir retención y eliminación antes de publicar.
- Mostrar atribución, fuente oficial, avisos de estimación y disponibilidad. Preparar aviso de privacidad y términos adecuados a México; su revisión legal queda pendiente y un descargo no elimina obligaciones legales.
- Registrar errores, cobertura y costos de proveedores sin datos personales innecesarios. Configurar respaldos de PostgreSQL y recuperación básica.
- PWA: manifest, iconos, instalación y shell básico; no prometer generación offline. No servir eventos, precios u horarios obsoletos desde caché como información vigente.

## 11. Desarrollo y despliegue

Desarrollo local de Astro mediante Bun; PostgreSQL en Docker Compose. Producción mediante Dockerfile y un servicio PostgreSQL persistente, administrado o en contenedor según hosting. Scheduler externo o del hosting para importaciones; no depender de temporizadores dentro de peticiones web.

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

Los comandos son objetivos, no scripts existentes. Mantener `.env.example` con `DATABASE_URL`, claves opcionales de proveedores, configuración de presupuesto/timeout de IA y URL pública si se requiere. No añadir dependencias sin necesidad.

## 12. Pruebas y criterios de aceptación

Priorizar `bun:test` para funciones puras. No exigir cobertura arbitraria ni una suite E2E extensa. Usar fixtures sintéticos claramente identificados en pruebas, nunca mezclarlos con catálogo productivo.

| Caso | Resultado esperado |
|---|---|
| Presupuesto por persona y 4 asistentes | Límite grupal correcto |
| Precio por grupo y por hora | No multiplicar erróneamente por personas |
| Presupuesto cero | Solo actividades conocidas como gratuitas |
| Precio desconocido | Nunca se trata como gratuito |
| Rango supera presupuesto | No clasificar como plan ajustado |
| Sin horario conocido | Sigue siendo elegible, con incertidumbre visible |
| Horario publicado incompatible o cierre conocido | No recomendar |
| Evento fuera de fecha o cancelado | No recomendar |
| Evento sin fecha conocida | No entra en un plan fechado |
| Actividad principal con opciones compatibles | Ofrece alternativas compatibles; sin inventarlas para completar una cantidad |
| Actividades solapadas o traslado imposible | Rechazar combinación |
| Duración omitida | Generar planes razonables de un día |
| Menores presentes | Excluir restricciones incompatibles conocidas |
| Actividad repetida entre planes | Permitida; duplicado exacto rechazado |
| Evento bloqueado | Se conserva o se informa imposibilidad |
| Fallo de IA/rutas/fuente | Degradación clara sin fabricar datos |
| Importación repetida | No duplica registros |
| Sin permiso de ubicación | Selección manual funcional |
| Plan compartido | No revela origen personal ni promete vigencia |

Validar manualmente el flujo móvil completo. Añadir pruebas de integración para importaciones y persistencia solo donde reduzcan riesgo real.

## 13. Roadmap por fases

| Fase | Entregable y condición de salida |
|---|---|
| 0. Viabilidad | Muestra regional real, evaluación de licencias/costos/cobertura, informe y decisión de fuentes. Sin desarrollar toda la UI. |
| 1. Base técnica | Repositorio, documentación, Astro, Bun, DB, Drizzle, Docker y migraciones; arranque local reproducible. |
| 2. Catálogo | Importadores autorizados, normalización, deduplicación; precios, horarios y eventos según la investigación de fuentes; datos de prueba separados. |
| 3. Motor | Prototipo ejecutable por CLI o función; varios planes válidos con alternativas, diversidad y pruebas de dominio. Integración de IA y rutas con fallback. |
| 4. Web pública | Formulario mobile-first, resultados, mapas y PWA básica (agenda pospuesta). |
| 5. Interacción | Regeneración, bloqueo, reemplazo y compartir; validación completa y privacidad. |
| 6. Lanzamiento regional | Pruebas con usuarios, comprobación de costos, seguridad, avisos, backups y despliegue. |

Trabajar fase por fase; no implementar funcionalidades futuras para anticiparse. Cada fase debe documentar decisiones, supuestos, limitaciones y pasos para reproducirla.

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

- Fuentes, rangos por subcategoría y almacenamiento de precios, horarios y eventos (propuestas en [VIABILIDAD.md §11](docs/VIABILIDAD.md#11-adquisición-experimental-de-precios-horarios-y-eventos-2026-12-05), pendientes de aprobación; frecuencias ya aprobadas en [§7.2](#72-actualización)).
- Cantidad de alternativas por actividad, mecanismo de sustitución y tratamiento del precio desconocido en planes con presupuesto (etapa del generador).
- Proveedores definitivos de rutas, IA, mapas/teselas y hosting; límites operativos mensuales.
- Nombre comercial, identidad visual y política final de retención de planes compartidos.
- Límites exactos de entrada, cantidad de candidatos, franjas horarias y horizonte práctico de fechas.
- Rangos de precios y duraciones respaldados por datos locales; no usar valores ficticios en producción.
- Revisión legal de privacidad, términos, atribuciones y reutilización de datos.
- La regla conservadora de presupuesto, el adaptador de producción, estructura de carpetas y frecuencia de sincronización son propuestas técnicas de este documento; validar antes de consolidarlas.

Ningún pendiente justifica añadir un marketplace, autenticación, reservaciones, pagos, monitoreo en tiempo real o infraestructura compleja al MVP. Si una decisión bloquea el desarrollo, documentar alternativas y solicitar aprobación únicamente cuando sea necesaria.

## 16. Prompt de arranque para el agente

Histórico (inicio de la fase 0, con el nombre provisional anterior). Las instrucciones vigentes están en [AGENTS.md](AGENTS.md).

> Actúa como responsable técnico de la aplicación «¿Qué hacer?». Lee `PROYECTO.md` completo y úsalo como fuente de verdad. Tu primera tarea es crear la documentación inicial indicada en la sección 14 y preparar la fase 0 de viabilidad. No desarrolles toda la aplicación ni instales dependencias todavía. Distingue decisiones confirmadas, propuestas técnicas y pendientes; no inventes resultados de consultas, licencias, precios o cobertura. Verifica documentación oficial de proveedores y plantea una prueba regional reproducible con datos autorizados. Mantén un monolito modular Astro, TypeScript, Bun, PostgreSQL y Drizzle como base propuesta. Evita sobreingeniería, autenticación, portales comerciales y servicios no contemplados en el MVP. Entrega los archivos creados, un resumen de decisiones y los pasos concretos de la siguiente fase, con criterios de aceptación. Una vez aprobada la fase, continúa únicamente con la siguiente, respetando el alcance.
