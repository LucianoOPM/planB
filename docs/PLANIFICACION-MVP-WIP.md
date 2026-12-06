# Planificación funcional del MVP — documento de traspaso (WIP)

> **Documento de trabajo temporal.** Permite continuar la planificación funcional en una sesión nueva sin depender del contexto de la anterior. **No es documentación definitiva ni fuente de verdad**: cuando se apruebe toda la planificación funcional, su contenido se integrará en la documentación definitiva (PROYECTO, PRODUCTO, DESIGN, ARQUITECTURA, ROADMAP, README, AGENTS) y este archivo se eliminará. Hasta entonces, **no se ha modificado ningún otro documento**, ni código, esquema, datos o configuración.
>
> Fecha: 2026-12-06. Sesión de planificación: se discutió y se aprobó punto por punto; lo no mencionado como aprobado **no lo está**.

Leyenda: **[A]** decisión aprobada expresamente por el usuario · **[P]** propuesta del agente, no aprobada · **[?]** pendiente de discusión · **[X]** pospuesto o fuera del alcance inicial.

## 1. Estado actual del proyecto

- **Plan B** (`hangout-app`): recomienda planes de ocio con alternativas para la zona metropolitana de Tampico, Ciudad Madero y Altamira. Definición oficial: [PROYECTO.md §2](../PROYECTO.md#2-definición-del-producto). Recomendaciones, no garantías; el catálogo es un recurso para generar planes, no el producto.
- **Hito vigente: `milestone/relational-data-ready`, commit `8227c21`** (rama `feat/enriquecimiento-datos`; sin push; tags previos `milestone/catalog-ready` y `milestone/data-ready` intactos).
- Hitos completados: adquisición, normalización, deduplicación y consolidación del catálogo; base de datos PostgreSQL con Drizzle; enriquecimiento inicial (horarios y precios importados en forma manual, fases 3–5 y 7; ver [ROADMAP §0.2](ROADMAP.md#02-plan-de-implementación-del-enriquecimiento)); **rediseño relacional** del modelo (18 tablas y una vista, 2 migraciones iniciales, importadores idempotentes, 190 pruebas oficiales, respaldos verificados). Evidencia en [rediseno-equivalencia.md](rediseno-equivalencia.md).
- **Aún no existe**: interfaz web, endpoints, motor de recomendaciones.
- **[A] El rediseño relacional está definitivamente cerrado.** La próxima sesión **no** debe auditar, rediseñar, reconstruir ni perfeccionar la base de datos sin una necesidad funcional concreta. Las limitaciones y tareas pospuestas se mantienen documentadas y **no se retoman automáticamente**.

## 2. Decisiones previas que siguen vigentes (documentos actuales)

Resumen; el detalle y la fuente están en los documentos enlazados.

- Cobertura: Tampico, Ciudad Madero y Altamira como una sola zona metropolitana. Web responsive mobile-first, sin cuentas ([PROYECTO §3](../PROYECTO.md#3-decisiones-consolidadas)).
- Presupuesto en MXN, total o por persona, admite $0; es un máximo, no una meta de consumo. Dinero en centavos enteros ([PROYECTO §6.2](../PROYECTO.md#62-precios)).
- Obligatorios para obtener resultados: ubicación, presupuesto y personas. Fecha: hoy por defecto. Zona horaria `America/Monterrey` ([PRODUCTO §2.1](PRODUCTO.md#21-generar-planes-flujo-principal-c)).
- Intereses: lista fija de diez, selección múltiple, «Sorpréndeme» por defecto; **priorizan, no restringen** ([PRODUCTO §2.4](PRODUCTO.md#24-intereses-del-usuario-c)).
- Planes: objetivo orientativo de 3–6, no cuota; actividades repetidas entre planes permitidas, duplicados exactos no; cada actividad principal con alternativas compatibles cuando existan opciones razonables, sin inventarlas ([PROYECTO §6.4](../PROYECTO.md#64-diversidad-cantidad-y-alternativas)).
- Horarios opcionales y nunca inventados; sin horario sigue siendo recomendable, con incertidumbre visible ([PROYECTO §6.3](../PROYECTO.md#63-tiempo-horarios-y-desplazamiento)).
- Estados de uso del catálogo: recomendable, contextual, pendiente, excluido; solo recomendables y contextuales entran en planes ([PRODUCTO §3.2](PRODUCTO.md#32-clasificación-del-catálogo-y-criterios-de-selección)).
- Alcance excluido: reservaciones, disponibilidad, boletos, pagos, tiempo real, cuentas, panel administrativo, cartelera independiente de eventos, etc. ([PROYECTO §4](../PROYECTO.md#4-alcance-del-mvp)).
- Técnicas: monolito Astro + React en islas, TypeScript estricto, Bun, Tailwind, PostgreSQL, Drizzle, Zod, Leaflet. Reglas de negocio como funciones puras sin Astro ni base de datos. Sin scraping durante la generación de planes. Las coordenadas del usuario nunca se persisten, registran ni incluyen en enlaces ([AGENTS.md](../AGENTS.md)).
- Catálogos separados por licencia: el principal (DENUE, Overture, SIC) y el de OSM (ODbL) no se cruzan ni se fusionan ([LICENCIAS.md](LICENCIAS.md)).

## 3. Decisiones aprobadas en esta planificación [A]

### 3.1 Estados económicos, presupuesto y precios

1. Un precio desconocido **nunca** se considera gratuito. No se inventan precios específicos de establecimientos.
2. Cuatro estados funcionales: **Publicado**; **Estimado** con evidencia o referencia validada; **Gratuito** con fundamento suficiente; **Desconocido**. Una estimación específica de un establecimiento pertenece a *Estimado*, salvo que exista una publicación válida. No se modifican los enums ni el esquema.
3. Dentro de la gratuidad se distingue **confirmada** (observación publicada) de **inferida**, y se contemplan las condiciones aplicables. Para la inferida se usa la expresión **«Sin costo previsto»**, con una aclaración breve cuando haga falta.
4. El presupuesto es principalmente un **criterio de compatibilidad y selección**, no un filtro estricto que descarte los establecimientos sin precio.
5. Un plan con información incompleta muestra su costo conocido o estimado e identifica las actividades de costo desconocido. **No se afirma que un plan se ajusta al presupuesto cuando no hay información suficiente para determinarlo.**
6. La disponibilidad de información económica es un factor de confianza y relevancia; **no** domina los intereses, preferencias y tipo de experiencia. Ejemplo del usuario: un restaurante no debe quedar tras un museo solo porque se conoce el precio del museo. Criterios y pesos: se definen al discutir el motor.
7. Tipos de costo: acceso, consumo y gastos adicionales. **El presupuesto considera todos los gastos obligatorios** necesarios para realizar las actividades propuestas (acceso, consumos, alquileres, servicios obligatorios). Los gastos opcionales no se suman automáticamente, pero pueden mencionarse cuando sean relevantes.

### 3.2 Presupuesto de $0

8. El $0 es una restricción más estricta. Se identifican las actividades compatibles mediante una **regla versionada y controlada**: lista cerrada de tipos de espacio y actividades (parques, plazas, malecones, playas y monumentos, cuando corresponda).
9. La clasificación considera: tipo de establecimiento, actividad propuesta, estado de recomendabilidad, señales de acceso restringido, clasificaciones dudosas, información explícita de precios o restricciones y evidencia disponible.
10. La ausencia de precio no implica gratuidad, y la ausencia de señales negativas tampoco basta por sí sola: debe existir un fundamento razonable asociado al tipo de espacio y la actividad.
11. **No se almacenan precios de $0 ficticios.**
12. La regla aplica a **ambos catálogos**, con criterios de elegibilidad y confianza propios de cada fuente. Un lugar de Overture es candidato cuando su clasificación es suficientemente confiable, su estado es recomendable y cumple las condiciones. **No** se exige coincidencia con OSM, y la presencia en ambas fuentes no garantiza gratuidad. No se crea un mecanismo de coincidencias entre catálogos; se mantiene la separación por licencia.

### 3.3 Plantillas y catálogos

13. El generador usa **plantillas de experiencias** para que la distribución desigual del catálogo no domine los resultados; el motor selecciona establecimientos para construir experiencias coherentes, no al azar, y considera ambos catálogos respetando su separación. *Cómo se definen, se seleccionan y cuánta flexibilidad tienen: pendiente (§7).*

### 3.4 Ubicación y cobertura

14. **Geolocalización del navegador como mecanismo principal**, sin selector de ciudades en el formulario. No se rastrea la posición.
15. **Permiso (opción B):** pantalla inicial **sencilla** (explicación breve y una acción para permitir la ubicación), **sin onboarding de varios pasos**. Permiso concedido: se obtiene la ubicación sin mostrar la bienvenida. Pendiente: se muestra la pantalla. Denegado: va directo a la búsqueda manual con una pista breve para reactivarlo. Error o API no disponible: búsqueda manual. Solo `getCurrentPosition` con precisión normal; **sin `watchPosition` ni elementos experimentales**.
16. **Privacidad:** coordenadas solo en memoria; sin `localStorage`; sin PostgreSQL; sin historial; sin seguimiento continuo; se envían al servidor solo cuando son necesarias; no se registran en logs sin necesidad. **El redondeo a 100 m no está aprobado**: se evaluará más adelante si aporta una ventaja de privacidad sin dañar la utilidad.
17. **Pantalla principal:** el campo de ubicación sale del formulario. Un **control discreto en la cabecera** muestra la ubicación detectada y permite cambiarla. Controles principales: presupuesto, personas, **intereses opcionales (visibles, ya no plegados)**, opciones avanzadas plegadas y la acción de generar planes.
18. **Búsqueda manual** de texto sobre municipios y puntos de referencia del catálogo, para: permiso rechazado, geolocalización no disponible, error, explorar otra ciudad o cambiar el punto de partida. Sin selector extenso de ciudades ni servicios externos.
19. **Tres tipos de origen**, siempre distinguidos: coordenadas obtenidas por geolocalización; punto de referencia elegido manualmente; municipio como **zona general**. Con solo el municipio: se generan recomendaciones dentro de la zona, **no** se calculan distancias del usuario a la primera actividad, sí entre actividades, se indica que el traslado inicial no está incluido, no se inventan coordenadas de origen y **no** se calcula un centro derivado de los establecimientos. **El radio se desactiva** cuando solo se conoce el municipio.
20. **Cobertura geográfica ≠ disponibilidad cercana.** La cobertura se determina con los **polígonos municipales del INEGI** ya usados en la normalización (`data/normalized/_intermedio/municipios_4326.ndjson`, ~102 KB; funciones `enPoligono`/`asignarMunicipio` en `scripts/normalizar/comun.ts`). Se usará una **copia pequeña, versionada y reproducible** cuando se implemente, y las funciones TypeScript existentes. **La comprobación se hace en el navegador y se repite en el servidor.** Sin PostGIS ni servicios externos de geolocalización. La **tolerancia costera de 300 m** se aplica solo en circunstancias costeras justificadas. La cercanía al catálogo sirve para saber si hay recomendaciones disponibles, no como único criterio de cobertura: un usuario cubierto con pocas opciones cerca recibe menos planes y una explicación.
21. **Fuera de cobertura:** se informa y se permite explorar manualmente una región compatible. **Nunca se cambia la ubicación en silencio**, no se usan coordenadas inventadas ni se asume otro municipio.

### 3.5 Alcance de las versiones

22. **Primera versión funcional (núcleo):** flujo de ubicación, formulario de preferencias, generador basado en plantillas, motor de recomendaciones, resultados, alternativas por actividad, detalle del plan, mapa, avisos y atribuciones, y «generar más planes».
23. **MVP público** (distinto de la primera versión funcional; se desarrolla **después** del núcleo): añade **bloquear** actividades, **reemplazar** actividades, **regenerar parcialmente** un plan y **compartir** planes mediante enlaces.
24. **`shared_plans` no está aprobada.** Su diseño depende de decisiones funcionales aún no tomadas sobre persistencia, contenido y privacidad de los planes compartidos.
25. **La IA queda fuera del MVP inicial.** El motor convencional debe funcionar de manera independiente.
26. **Distancias y rutas:** sin proveedores externos de rutas en el MVP; **Haversine** para evaluar proximidad; no presentar distancias en línea recta como distancias reales de desplazamiento ni dibujar conexiones como rutas navegables confirmadas; permitir abrir las ubicaciones en aplicaciones externas de mapas. *La estimación de tiempos de traslado queda pendiente.*
27. **Fuera del alcance inicial:** eventos, IA, proveedores externos de rutas y autenticación. La **PWA instalable es opcional**.

### 3.6 Enriquecimiento de datos

28. **No se retoma la adquisición ni el enriquecimiento de datos por ahora.** Primero se concluye la planificación funcional y se determina qué información adicional es realmente indispensable.

### 3.7 Precisiones aprobadas posteriormente

29. **Fecha y hora predeterminadas: «hoy, desde ahora».**
30. **La gratuidad condicionada no se extiende automáticamente a todo el grupo.** Un precio en cero con condición (por ejemplo, «gratis para menores de 3 años» en el Barco Museo del Niño) no vuelve gratuita la actividad para el grupo; complementa el punto 3 (condiciones aplicables).

## 4. Decisiones que sustituyen o contradicen los documentos actuales

Ningún documento se ha modificado. Al integrar la planificación habrá que corregir:

| Documento actual | Dice | Decisión nueva | Por qué |
|---|---|---|---|
| PROYECTO §3 y §9, PRODUCTO §3 (IA) [C], §9.1, AC-11 | IA complementaria **desde el MVP** | IA fuera del MVP inicial; motor independiente | Simplicidad; el algoritmo ya entrega planes completos |
| PROYECTO §6.3, ARQUITECTURA §6 | Servicio de rutas para candidatos relevantes | Sin proveedor externo; Haversine; sin tiempos presentados como rutas | Evitar costo, dependencia y falsa precisión |
| PROYECTO §4 (punto 2), §6.5, ROADMAP | Eventos como complemento dentro de los planes | Eventos fuera del alcance inicial | No hay eventos (0) ni fuente autorizada |
| PROYECTO §6.2 (precio desconocido, regla conservadora), PRODUCTO §3 | Jerarquía publicado > estimación específica > estimación por subcategoría > desconocido; «ajustado» si la suma de máximos ≤ presupuesto; $0 solo con «gratuidad respaldada» | Cuatro estados (publicado, estimado, gratuito, desconocido); presupuesto como criterio, no filtro; $0 admite gratuidad confirmada o inferida («Sin costo previsto») por regla cerrada | Con 7 precios, un filtro estricto no produciría planes |
| PRODUCTO §3 AC-03, AC-04, AC-20 | Casos de $0, rango y desconocido redactados con el criterio anterior | Reformular al integrar | Coherencia con los cuatro estados |
| PRODUCTO §2.1 y DESIGN §2 | Ubicación como paso del formulario (permiso o selector manual); intereses en «Opciones avanzadas» | Ubicación en la cabecera, con pantalla inicial de permiso; intereses visibles en el formulario | Evitar listas de ciudades; los intereses son la palanca contra el sesgo de comida |
| PROYECTO §4 (puntos 5 y 6), §5 paso 5 | Regenerar, bloquear, sustituir y compartir dentro del MVP | Se distinguen primera versión funcional y MVP público | Entregar valor antes; compartir exige decisiones de persistencia |
| PROYECTO §8.3 (`shared_plans` conceptual) | Tabla `shared_plans` en el modelo preliminar | No aprobada; depende de decisiones pendientes | Evitar esquema sin necesidad confirmada |
| PROYECTO §4 punto 7, ROADMAP fase 4 | PWA básica en el MVP | PWA opcional | Alcance proporcional |

## 5. Limitaciones reales de los datos relevantes para el MVP

Medidas el 2026-12-06 con consultas de solo lectura sobre la base `hangout`.

- **Catálogo recomendable: 7,231 lugares** (más **159** en la capa OSM, aparte). Por categoría: comida 5,921 (82 %), cafés y postres 707, vida nocturna 332, aire libre 125, compras 59, entretenimiento 41, cultura 37, patrimonio 9. Un muestreo aleatorio produciría planes casi siempre de comida.
- Por municipio (recomendables / contextuales / pendientes): Tampico 3,627 / 1,233 / 2,142; Ciudad Madero 2,017 / 655 / 1,369; Altamira 1,587 / 551 / 1,159.
- **OSM recomendable (159):** parque 124, área natural 13, playa 3, plaza 2, monumento 14, sitio histórico 2, zona arqueológica 1. (El archivo normalizado muestra 164 antes de las excepciones de calidad: 4 muelles industriales excluidos y 1 campo de iglesia pendiente.) Las 100 «playas» de Overture están pendientes por categoría ruidosa; las playas utilizables vienen de OSM.
- **Precios: 7 observaciones en 4 museos del SIC.** Dos son de $0: Museo de Geología («Entrada libre», sin condición) y Barco Museo del Niño (gratis para menores de 3 años, **con condición**; no hace gratuita la actividad para un grupo). **0 eventos. 0 referencias económicas gastronómicas** (solo existe la estructura de configuración). Prácticamente todo costo es *Desconocido*.
- **Horarios: 42 observaciones**, concentradas en cultura (24 de los 37 lugares recomendables) y 13 lugares de comida; casi nada en el resto.
- **Gratuidad de espacios públicos:** la base no guarda `fee` ni `access` de OSM; en el archivo normalizado solo 3 de 164 lugares recomendables tienen `access=yes` y ninguno `fee`. No hay evidencia individual de gratuidad en parques, plazas ni playas. Candidatos a «Sin costo previsto»: OSM 126 parques y plazas, 3 playas, 14 monumentos, 13 áreas naturales; Overture 104 parques recomendables.
- Contacto de lugares recomendables de comida: sitio web 514 de 5,921; teléfono 4,284. Todos los recomendables tienen coordenadas.
- `municipalities` solo guarda código y nombre; los polígonos están en el intermedio de normalización (no versionado) y su copia versionada está por crear.
- Limitaciones de calidad ya documentadas ([ROADMAP §0.3](ROADMAP.md#03-pendientes-del-enriquecimiento)); no se retoman salvo necesidad concreta.

## 6. Propuestas del agente aún no aprobadas [P]

- Si no hay ubicación al pulsar «Ver planes», se abre el control de la cabecera en lugar de mostrar un error.
- Un campo obligatorio mal llenado no bloquea el resto del formulario.
- Proveedor de teselas, textos de avisos y etiquetas de confianza exactos (los de [DESIGN §4](DESIGN.md#4-componentes-y-contenido) siguen en [P]).
- Textos de la pantalla de cobertura («Aún no cubrimos tu zona…») y de la hoja de ubicación.
- Límites de entrada (propuesta de PRODUCTO §3.1: 1–20 personas, ≤ $50,000, 60 días; sigue en [?]).
- La regla «plan ajustado si la suma de máximos ≤ presupuesto» de PROYECTO §6.2 [P] no se ha reevaluado frente al nuevo criterio de presupuesto.

## 7. Decisiones pendientes y temas por discutir [?]

**Siguiente tema: plantillas de experiencias y motor de recomendaciones.** Preguntas abiertas:

1. **Plantillas:** qué es una plantilla, cómo se define (categorías, intereses, actividades, orden, duración), cuántas y cuáles al inicio, cómo se eligen según la solicitud, qué grado de flexibilidad tienen y cómo conviven con «Sorpréndeme» y con presupuestos bajos o de $0.
2. **Motor:** criterios de selección de establecimientos, **criterios y pesos de puntuación** (intereses, afinidad, diversidad, cercanía, confianza de datos, información económica sin dominar), manejo de lo desconocido, diversidad y plantillas repetidas, ambos catálogos y su separación, límites de candidatos y combinaciones.
3. **Alternativas:** cantidad por actividad y mecanismo de sustitución (decisión heredada de PROYECTO §15).
4. **Horarios:** uso al sugerir horarios; duraciones por categoría; «hoy» y actividades ya iniciadas.
5. **Lista cerrada de espacios y actividades para «Sin costo previsto»** y criterios por fuente (incluido el filtro de clasificación confiable de Overture).
6. **Transporte:** su tratamiento en el presupuesto y la **estimación de tiempos de traslado** con Haversine (modo y velocidad supuestos, qué hacer con `transit`).
7. **Presentación de resultados** y detalle del plan; **mapa** (Leaflet, teselas, enlaces a aplicaciones externas); avisos y atribuciones.
8. **Arquitectura de la aplicación** (módulos, contratos Zod, Actions) y **diseño de interfaces**.
9. **Plan de implementación por etapas** (primera versión funcional → MVP público) y su relación con las fases de [ROADMAP](ROADMAP.md).
10. **Persistencia, contenido, privacidad y retención de planes compartidos** (condiciona `shared_plans`).
11. **Qué información adicional es realmente indispensable** antes de retomar el enriquecimiento (referencias gastronómicas, horarios, etc.).
12. Evaluar más adelante el redondeo de coordenadas, el umbral de «pocas actividades cerca» y qué lugares sirven como puntos de referencia en la búsqueda manual.

## 8. Funcionalidades pospuestas o fuera del alcance inicial [X]

- Eventos y cartelera independiente de eventos; IA; proveedores externos de rutas; autenticación y cuentas; PWA (opcional).
- Bloquear, reemplazar, regenerar parcialmente y compartir: **MVP público**, posterior al núcleo.
- Tarea programada (fase 6), referencias económicas validadas, ampliación de cobertura y correcciones de calidad ([ROADMAP §0.3](ROADMAP.md#03-pendientes-del-enriquecimiento)).
- Script de revisión de coincidencias, registro de cambios por importador y sincronización incremental (pospuestos por el usuario).

## 9. Restricciones de planificación e implementación

- **Planificación:** una discusión a la vez, con alternativas y recomendación cuando haya decisiones relevantes; **no tratar como aprobado** lo no discutido; no modificar documentos, código, datos, esquema ni configuración durante la planificación; no retomar el enriquecimiento; no abrir de nuevo decisiones aprobadas salvo contradicción relevante. Al terminar, elaborar el **documento de diseño funcional definitivo** para su aprobación.
- **Implementación (futura):** respetar [AGENTS.md](../AGENTS.md): simplicidad; verificar versiones y documentación oficial (Context7) antes de usar tecnología externa; no Python; prohibido Next.js, NestJS, Redis, PostGIS, Better Auth, LangChain, bases vectoriales, colas, Kubernetes y microservicios; sin abstracciones prematuras; dinero en centavos; coordenadas del usuario nunca persistidas ni registradas; reglas de negocio como funciones puras con `bun:test`; Conventional Commits; una etapa a la vez con aprobación; **no cambiar el esquema salvo necesidad funcional concreta aprobada**.
- Respuestas y documentación en español neutro (es-MX para formatos).

## 10. Cómo retomar

1. Leer [PROYECTO §2](../PROYECTO.md#2-definición-del-producto), este documento y, según el tema, [PRODUCTO](PRODUCTO.md), [DESIGN](DESIGN.md) y [ARQUITECTURA §3–§4](ARQUITECTURA.md#3-datos).
2. Empezar por el **tema 1 y 2 del §7**: plantillas de experiencias y motor de recomendaciones.
3. No tocar la base de datos ni el enriquecimiento, salvo que una decisión funcional concreta lo exija y el usuario lo apruebe.
