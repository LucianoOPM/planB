# Roadmap

Base: [PROYECTO.md §13](../PROYECTO.md#13-roadmap-por-fases). Se trabaja una fase a la vez; cada fase termina con aprobación del usuario y documenta decisiones, supuestos, limitaciones y pasos para reproducirla. No se implementa nada de fases futuras para anticiparse. Las fases se evalúan por su aporte a la [definición del producto](../PROYECTO.md#2-definición-del-producto): planes útiles con alternativas, no catálogo exhaustivo.

Este documento es la fuente de verdad del **estado**, las **fases de implementación**, las **condiciones de lanzamiento** y los **pendientes**. Las reglas funcionales están en [PRODUCTO.md](PRODUCTO.md), el diseño técnico y el registro de decisiones en [ARQUITECTURA.md](ARQUITECTURA.md) y la dirección visual en [DESIGN.md](DESIGN.md).

## 0. Estado actual (2026-12-06)

| Etapa | Estado |
|---|---|
| Preparación de datos de lugares: adquisición, normalización, deduplicación y consolidación | **Cerrada y aprobada** |
| Base de datos: PostgreSQL, Drizzle, esquema, migraciones con datos de referencia, importación y validación | **Cerrada y aprobada** |
| Rediseño relacional del modelo de datos (18 tablas y una vista, 2 migraciones iniciales, importadores adaptados, equivalencia semántica demostrada y bases reconstruidas) | **Concluido** (2026-12-06, hito `milestone/relational-data-ready`). Ver [ARQUITECTURA.md §3](ARQUITECTURA.md#3-datos) y [rediseno-equivalencia.md](rediseno-equivalencia.md). Las tareas pospuestas siguen pendientes |
| Alineación del alcance con la definición de Plan B y auditoría | **Cerrada y aprobada** ([§5](#5-auditoría-de-alcance-2026-12-05)) |
| Adquisición y enriquecimiento experimental de precios, horarios y eventos | **Cerrada y aprobada** (2026-12-05). Resultados en [VIABILIDAD.md §11](VIABILIDAD.md#11-adquisición-experimental-de-precios-horarios-y-eventos-2026-12-05); decisiones en [§0.1](#01-decisiones-del-cierre-de-la-investigación-c) |
| Implementación del enriquecimiento, fase 1: calidad del catálogo | **Cerrada y aprobada** (2026-12-05). Ver [§0.2](#02-plan-de-implementación-del-enriquecimiento) y [VIABILIDAD.md §12](VIABILIDAD.md#12-fase-1-calidad-del-catálogo-2026-12-05) |
| Implementación del enriquecimiento, fase 2: protección de identificadores y asociaciones | **Cerrada y aprobada** (2026-12-05). Catálogo corregido de la fase 1 importado en la base de desarrollo |
| Implementación del enriquecimiento, fases 3 a 5 y 7: almacenamiento, normalización e importación manual de horarios y precios | **Cerradas técnicamente** (2026-12-05); sin cobertura ampliada, sin eventos, sin referencias económicas validadas y sin tarea programada. Resultados en [VIABILIDAD.md §14](VIABILIDAD.md#14-fases-3-a-5-almacenamiento-normalización-e-importación-del-enriquecimiento-2026-12-05); pendientes en [§0.3](#03-pendientes-del-enriquecimiento) |
| Planificación funcional, técnica y visual del MVP | **Aprobada y consolidada en la documentación** (2026-12-06): [PROYECTO.md](../PROYECTO.md), [PRODUCTO.md](PRODUCTO.md), [ARQUITECTURA.md](ARQUITECTURA.md) y [DESIGN.md](DESIGN.md). La parte de la prueba técnica de compatibilidad (desechable, ya eliminada) está registrada en [ARQUITECTURA §2.2](ARQUITECTURA.md#22-runtime-dependencias-y-despliegue-c) |
| Implementación del MVP | **En curso.** [F1](#f1-fundaciones-de-la-aplicación), [F2](#f2-cobertura-geográfica-y-acceso-a-datos) y [F3](#f3-motor-evaluación) implementadas y verificadas (2026-12-06). [F4](#f4-motor-generación) implementada: genera tandas, «Generar más» con memoria y alternativas por parada, con la [calibración](CALIBRACION-F4.md) medida y los topes aprobados. [F5](#f5-integración-cliente-servidor) implementada y comprobada (2026-12-07), pendiente de las comprobaciones manuales y de la aprobación de su cierre. [F6](#f6-primera-versión-funcional): diseño visual y F6.1 (contratos) aprobados; F6.2 (fundamentos visuales), F6.3 (ubicación y formulario), F6.4 (resultados y estados generales) y F6.5 (detalle, alternativas y «Acerca de los datos») aprobadas (2026-12-07). **F6 no está cerrada:** F6.6 (mapas: F6.6.1 y F6.6.2) está aprobada (2026-12-09); falta F6.7 (validación integral). El mapa del planificador (F6.6.2) está implementado y aprobado |

Las fases del enriquecimiento ([§0.2](#02-plan-de-implementación-del-enriquecimiento)) están aprobadas como planificación y se ejecutan una a una, con aprobación entre fases; **no se retoman** mientras no exista una necesidad concreta del MVP. La base de datos queda lista para comenzar el desarrollo funcional (los pendientes de [§0.3](#03-pendientes-del-enriquecimiento) no lo bloquean). Criterios: [PROYECTO.md §6.2, §6.3, §6.5 y §7](../PROYECTO.md#62-precios); frecuencias: [PROYECTO.md §7.2](../PROYECTO.md#72-actualización).

### 0.1 Decisiones del cierre de la investigación [C]

Aprobadas por el usuario el 2026-12-05 (registro en [ARQUITECTURA.md §8](ARQUITECTURA.md#8-registro-de-decisiones)):

- Primeras fuentes productivas: **All The Places** (horarios de cadenas, CC0) y **SIC** (horarios y costos culturales).
- Sin nueva ronda de scraping masivo; el extractor gastronómico (menús) queda pospuesto.
- Gastronomía: referencias económicas propias por subcategoría, respaldadas por evidencia y mantenidas en configuración versionada. En producción solo se usan referencias validadas; las provisionales, solo en desarrollo y pruebas.
- Precios y horarios desconocidos permitidos: un lugar sin ellos sigue siendo recomendable, con la incertidumbre visible.
- Eventos soportados por el modelo de datos sin exigir un proveedor activo al lanzamiento (fuera de los planes del MVP inicial, [PRODUCTO §1](PRODUCTO.md#1-alcance-del-mvp)).
- No se incorporan automáticamente datos cuyo permiso de reutilización no esté confirmado.
- Cada dato conserva procedencia y fecha real de comprobación; reutilizar un dato antiguo nunca renueva su fecha.
- Evitar sobreingeniería: lo mínimo que cada fase necesita.

### 0.2 Plan de implementación del enriquecimiento

| Fase | Objetivo | Estado |
|---|---|---|
| 1. Calidad del catálogo | Corregir clasificaciones claramente erróneas, excluir lugares inadecuados, resolver duplicados confirmados y URLs evidentemente erróneas, priorizando entretenimiento, cultura, patrimonio, atracciones y espacios públicos; casos ambiguos a revisión posterior; correcciones reproducibles (reglas de normalización o excepciones versionadas) | **Cerrada y aprobada** ([VIABILIDAD.md §12](VIABILIDAD.md#12-fase-1-calidad-del-catálogo-2026-12-05)) |
| 2. Protección de identificadores y del enriquecimiento | Resolver D2 y D3 ([VIABILIDAD.md §11.8](VIABILIDAD.md#118-desviaciones-de-implementación-reporte-sin-corregir-el-código)): que el enriquecimiento sobreviva a una reconstrucción del catálogo y a un cambio de ancla del `lugar-` | **Cerrada y aprobada** ([ARQUITECTURA §3](ARQUITECTURA.md#identificadores-y-asociaciones-con-el-catálogo-c), [VIABILIDAD.md §13](VIABILIDAD.md#13-fase-2-protección-de-identificadores-y-asociaciones-2026-12-05)) |
| 3. Almacenamiento | Resolver D1, D4 y D5: guardar horarios, precios (tipo, unidad de cobro, condición), eventos, procedencia, fecha de comprobación y frecuencia por fuente. Migraciones autorizadas en esta fase | **Cerrada** (2026-12-05): tablas `opening_hours`, `prices` y `events`, fuentes y frecuencias; 5 migraciones ([ARQUITECTURA §3](ARQUITECTURA.md#enriquecimiento-horarios-precios-y-eventos-c)) |
| 4. Integraciones ATP y SIC | Adquisición productiva de horarios y precios desde All The Places y SIC, con procedencia, fecha real y coincidencia con el catálogo | **Cerrada en su forma manual** (2026-12-05): normalización e importación de las cachés de la investigación (`enriquecer:*`); 42 horarios y 7 precios en la base de desarrollo. La adquisición automática depende de la fase 6 y sigue pendiente |
| 5. Referencias económicas | Configuración versionada por subcategoría: rango, moneda, unidad de cobro, concepto de consumo, evidencia, fecha de revisión y estado de validación; provisionales solo en desarrollo y pruebas | **Parcial**: estructura y validación implementadas (`src/config/referencias-economicas.ts`); **sin entradas** por falta de evidencia suficiente |
| 6. Tarea programada centralizada | Frecuencia configurable por fuente (30 días horarios y precios; 24 h eventos futuros); conserva la última información válida; idempotente; con bloqueo contra ejecuciones simultáneas; registro básico de ejecuciones | **Pendiente.** Solo existen las frecuencias por fuente (`data_sources.enrichment_refresh_days`) y comandos manuales independientes |
| 7. Pruebas de validación | Pruebas de las reglas críticas del enriquecimiento (procedencia, fechas, desconocido ≠ gratuito, conservación ante fallos, referencias no validadas fuera de producción) | **Cerrada para lo implementado** (2026-12-05): esquema, normalización e importador; las de la tarea programada quedan con la fase 6 |

### 0.3 Pendientes del enriquecimiento

Ninguno bloquea el desarrollo funcional de Plan B, y **no se retoman salvo necesidad concreta del MVP** (decisión del usuario del 2026-12-06). El estado de cada uno, con su fase del [§0.2](#02-plan-de-implementación-del-enriquecimiento):

- **Eventos** (fases 3 y 4): incorporar una fuente autorizada y su importador (la tabla `events` existe vacía; el importador solo acepta la ausencia declarada). Cartelera independiente: pospuesta.
- **Referencias económicas** (fase 5): sin entradas. La [exploración del 2026-12-07](PROPUESTA-ECONOMIA.md) no halló evidencia suficiente y **está cerrada** [C]: no se activa ninguna, no se retoma el scraping ni se amplía la adquisición. Se revisa en [F9](#f9-preparación-del-lanzamiento-público).
- **Cobertura de horarios y precios** (fase 4): hoy 22 recomendables con horario y 4 con precio ([VIABILIDAD.md §14.5](VIABILIDAD.md#145-cobertura-real-postgresql-bun-run-enriquecercobertura)); ampliarla requiere nuevas fuentes autorizadas o muestras.
- **Tarea programada** (fase 6): sigue **pendiente**; la actualización es manual (`enriquecer:obtenido`, `enriquecer:normalizar`, `enriquecer:importar`).
- **Calidad del catálogo**: los hallazgos identificados y no corregidos (p. ej. «mi casa», `osm:node/13821613714`, vivienda particular en el catálogo OSM; duplicados sin fusionar que dejan sucursales ambiguas) siguen pendientes de revisión. **Clasificaciones por verificar**, vistas en planes de F4 (Tampico; evidencia de DENUE 11/2026 y Overture; nada comprobado en el lugar y sin cambios en el catálogo):
  - «BIOMAU SSAN» (`denue:10020480`): recomendable como `cafeteria_neveria`. Solo DENUE (registro de 2024-11), SCIAN 722515 «Cafeterías, fuentes de sodas, neverías, refresquerías y similares», razón social «NANONATURALIA», en Plaza Laguna. El nombre no sugiere una cafetería.
  - «JUEGA MONEY» (`denue:8877624`): `arcade` contextual. Solo DENUE (registro de 2019-11), SCIAN 713120 «Casas de juegos electrónicos». El nombre podría indicar apuestas, excluidas del catálogo; la clase de la fuente no lo dice.
  - «Restaurante de Mariscos La Marinera» (`denue:4102099`): recomendable como `antro`. Las fuentes se contradicen: DENUE (registro de 2010-07) dice SCIAN 722411 «Centros nocturnos, discotecas y similares»; Overture (`overture:965f421a-512c-457a-8d92-4841cfa8b652`, actualizado en 2026-11), `seafood_restaurant`.
- **Hallazgos del diseño de F6 (2026-12-07)**, consultados en la base de desarrollo; sin fusiones ni cambios:
  - Posibles duplicados: «Parque Metropolitano» (Tampico) en cuatro registros (`overture:17d35a66-8255-4876-b685-2aadfd6bad50`, `overture:8cc61eb5-346f-418e-a1a2-9ecfbe61fe8c`, `overture:053c6ced-0059-4e63-9469-4ac6c59c471c`, `osm:way/377742398`); «Parroquia del Sagrario Catedral de Tampico» en varios registros del catálogo principal (Emilio Carranza 101 y 105); «Plaza de Armas» como parque (`osm:way/184317239`) y como monumento (`overture:adc9c991-3704-4f99-9f66-970f3e50b79e`).
  - Direcciones con marcadores inútiles («NINGUNO», «EDIFICIO SIN NOMBRE», «Sin nombre», valores como «.»): se ocultan al responder, sin tocar los datos ([PROPUESTA-CONTRATOS-F6 §3](PROPUESTA-CONTRATOS-F6.md#3-direcciones-con-marcadores-inútiles)).
- **Pospuestos antes de esta fase** (solo ante una necesidad concreta del MVP): script de revisión de coincidencias, registro de cambios por importador y sincronización incremental.

### 0.4 Fases anteriores del roadmap (históricas)

El roadmap anterior a la planificación del MVP tenía tres fases de preparación; su estado se conserva aquí y sus criterios no cumplidos se reclasifican:

| Fase anterior | Estado y destino de lo pendiente |
|---|---|
| 0. Viabilidad de datos | **Cerrada en lo necesario** (muestra real de la zona, catálogo y enriquecimiento; registro en [VIABILIDAD.md](VIABILIDAD.md)). Sustituido: «sin código de aplicación, esquema de BD ni UI» (el esquema y la importación fueron etapa propia). **No aplican** al MVP inicial: las pruebas de OpenRouteService y de extracción con IA (rutas e IA fuera de alcance) ni la proyección de costos, que queda como referencia de investigación (hallazgo B1, [§5](#5-auditoría-de-alcance-2026-12-05)). Los **escenarios** de presupuesto, grupo y duración ($0, $200, $500, $1,000 y $2,000; 1, 2 y 4 personas; 2 h, 5 h y sin límite) se evalúan con el motor en la fase F4 |
| 1. Base técnica | **Parte de datos completada** (PostgreSQL 19 en Docker Compose, Drizzle 1.0 RC, migraciones, `bun:test`, `tsc`). Astro, React, Tailwind, `dev`, `build`, página placeholder y comandos documentados pasan a la fase F1 |
| 2. Catálogo | **Completada** (14,342 lugares principales y 357 de OSM importados; AC-12 verificado; fixtures sintéticos solo en `tests/`; atribuciones en `data_sources`). Lo pospuesto o pendiente: [§0.3](#03-pendientes-del-enriquecimiento); la categoría original y la fecha de consulta por registro, en el hallazgo F1 ([§5](#5-auditoría-de-alcance-2026-12-05)) |

### 0.5 Mediciones del catálogo relevantes para el MVP (2026-12-06)

Medidas con consultas de solo lectura sobre la base `hangout`; sirven para dimensionar el diseño, no son requisitos ni aserciones de pruebas, y se reevalúan cuando cambien los datos.

- **Catálogo recomendable: 7,231 lugares** (más **159** en la capa OSM, aparte). Por categoría: comida 5,921 (82 %), cafés y postres 707, vida nocturna 332, aire libre 125, compras 59, entretenimiento 41, cultura 37, patrimonio 9. Un muestreo aleatorio produciría planes casi siempre de comida (de ahí las plantillas, [PRODUCTO §3.3](PRODUCTO.md#33-plantillas-y-ranuras-c)).
- Por municipio (recomendables / contextuales / pendientes): Tampico 3,627 / 1,233 / 2,142; Ciudad Madero 2,017 / 655 / 1,369; Altamira 1,587 / 551 / 1,159.
- **OSM recomendable (159):** parque 124, área natural 13, playa 3, plaza 2, monumento 14, sitio histórico 2, zona arqueológica 1. El archivo normalizado muestra 164 antes de las excepciones de calidad (4 muelles industriales excluidos y 1 campo de iglesia pendiente). Las 100 «playas» de Overture están pendientes por categoría ruidosa; las playas utilizables vienen de OSM.
- **Precios: 7 observaciones en 4 museos del SIC.** Dos son de $0: Museo de Geología («Entrada libre», sin condición) y Barco Museo del Niño (gratis para menores de 3 años, **con condición**: no hace gratuita la actividad para un grupo). **0 eventos y 0 referencias económicas gastronómicas** (solo existe la estructura de configuración). Prácticamente todo costo es *Desconocido*.
- **Horarios: 42 observaciones**, concentradas en cultura (24 de los 37 lugares recomendables de esa categoría) y 13 lugares de comida; casi nada en el resto.
- **Gratuidad de espacios públicos:** la base no guarda `fee` ni `access` de OSM; en el archivo normalizado solo 3 de 164 lugares recomendables tienen `access=yes` y ninguno `fee`. No hay evidencia individual de gratuidad en parques, plazas ni playas. Candidatos a «Sin costo previsto» según el tipo de espacio: en OSM, 126 parques y plazas, 3 playas, 14 monumentos y 13 áreas naturales; en Overture, 104 parques recomendables.
- Contacto de los lugares recomendables de comida: sitio web 514 de 5,921; teléfono 4,284. Todos los recomendables tienen coordenadas.
- `municipalities` solo guarda código y nombre; los polígonos están en el intermedio de normalización (`data/normalized/_intermedio/municipios_4326.ndjson`, no versionado) y su copia versionada, creada en F2, en `src/features/plan/dominio/municipios.json`.

## 1. Fases de implementación del MVP

Principios que aplican a todas las fases:

- **Una fase a la vez**, con aprobación del usuario entre fases; no se empieza la siguiente sin ella ni se implementa por adelantado. Cada fase termina en algo verificable y se informa según [AGENTS.md](../AGENTS.md#verificación-e-informe).
- **Hitos:** la **primera versión funcional** termina con la fase F6; el **MVP público** (personalización y planes compartidos) con la F8; el **lanzamiento público** exige además la F9 y las [condiciones de lanzamiento](#3-condiciones-de-lanzamiento-y-pendientes). La primera versión funcional **no es** un lanzamiento.
- **El orden puede cambiar solo por una dependencia técnica concreta**, justificada y registrada en [ARQUITECTURA.md §8](ARQUITECTURA.md#8-registro-de-decisiones). Dependencias reales: las reglas puras de F3 (evaluación) pueden desarrollarse con fixtures sintéticos sin completar F2, pero **F4 depende funcionalmente de F3**: la generación reutiliza el evaluador (no hay un segundo evaluador) y no se cierra sin él; F4 también necesita el acceso a datos de F2 para cerrarse con el catálogo real. F7 y F8 solo dependen de la F6 y son independientes entre sí.
- Antes de usar una tecnología externa: confirmar versiones y consultar su documentación oficial (Context7), según [AGENTS.md](../AGENTS.md#requisitos-obligatorios-de-desarrollo). Las versiones de [ARQUITECTURA §2.2](ARQUITECTURA.md#22-runtime-dependencias-y-despliegue-c) son una base comprobada que se confirma al empezar.
- **No se cambia el esquema** ni se añaden tablas salvo una necesidad funcional concreta aprobada; la lógica de cada fase se prueba con fixtures sintéticos y, aparte, con mediciones de solo lectura del catálogo real.
- Los parámetros de calibración ([PRODUCTO §5](PRODUCTO.md#5-parámetros-provisionales-y-pendientes)) se mantienen como hipótesis hasta medirlos; **no se inventan mediciones**. Los criterios de aceptación AC-xx están en [PRODUCTO §4](PRODUCTO.md#4-criterios-de-aceptación-del-producto).

| Fase | Resultado | Hito |
|---|---|---|
| F1. Fundaciones de la aplicación | Aplicación Astro mínima que compila y corre bajo Bun, también en Docker | — |
| F2. Cobertura geográfica y acceso a datos | La aplicación lee el catálogo por lotes y decide si una ubicación está cubierta | — |
| F3. Motor: evaluación | Una experiencia dada se evalúa con las reglas económicas, temporales y de distancia | — |
| F4. Motor: generación | Se generan tandas reproducibles de experiencias, con alternativas y memoria | — |
| F5. Integración cliente-servidor | El motor es alcanzable desde el navegador mediante Actions con contratos estrictos | — |
| F6. Primera versión funcional | El usuario planifica desde su teléfono: ubicación, formulario, resultados, detalle y mapa | **Primera versión funcional** |
| F7. Personalización | Bloquear, reemplazar, retirar, regenerar parcialmente y restaurar | — |
| F8. Planes compartidos | Enlaces autocontenidos firmados y vista de solo lectura | **MVP público** (funcional) |
| F9. Preparación del lanzamiento público | Cumplir las condiciones de [§3](#3-condiciones-de-lanzamiento-y-pendientes) | **Lanzamiento** |

### F1. Fundaciones de la aplicación

- **Objetivo:** una aplicación Astro mínima, sin funcionalidad de producto, con la estructura, la configuración y el despliegue aprobados, comprobada de verdad (no solo en desarrollo).
- **Depende de:** nada (la base de datos ya existe).
- **Alcance:** confirmar las versiones y registrar las exactas; instalar Astro, `@astrojs/node`, React, Zod y Tailwind (la biblioteca de mapas se instala en la fase del mapa); configuración de Astro (`output: 'server'`, adaptador standalone, `session: false`, límite bajo de cuerpo provisional); scripts `dev`, `build` y `start` bajo Bun; estructura de [ARQUITECTURA §2.1](ARQUITECTURA.md#21-estructura-y-reglas-firmes-c); módulo de entorno exclusivo de servidor que falla con claridad **en ejecución** (no en compilación); `.env.example`; archivo global de estilos con los tokens de la dirección visual de entonces (sustituida el 2026-12-07, [DESIGN.md](DESIGN.md)); página inicial provisional; `Dockerfile` multietapa y servicio de aplicación en `compose.yaml`.
- **Entregables:** aplicación mínima; `Dockerfile` y `compose.yaml` actualizados; README y AGENTS con los comandos realmente probados (incluida la regla de independencia del dominio).
- **Pruebas:** `bun run test` y `bun run typecheck` siguen pasando; construcción y arranque del artefacto de producción; arranque **real dentro de una imagen Docker** (Linux) con servicio de aplicación y PostgreSQL separados, sin instalación automática de dependencias en el arranque; con una variable necesaria ausente el proceso falla con un mensaje claro y la compilación no la exige; el paquete cliente no contiene módulos ni valores de servidor; se comprueba que `session: false` no crea almacenamiento de sesiones.
- **Criterios de aceptación:**
  - [x] `bun install`, `bun run db:up`, `bun run db:migrate`, `bun run dev`, `bun run test` y `bun run build` funcionan desde un clon limpio siguiendo solo el README.
  - [x] El artefacto compilado y la imagen de Docker sirven la página provisional; Tailwind genera los estilos con los tokens definidos.
  - [x] Versiones exactas, `bun.lock` versionado, imágenes de Docker con versión explícita; ninguna dependencia ajena a la tarea actualizada.
  - [x] Los archivos `.astro` no contienen lógica de negocio.
- **Verificación (2026-12-06):** en una copia limpia de los archivos versionados (otro proyecto de Compose, contraseña con caracteres especiales); imagen Linux en Docker Desktop sobre Windows, con usuario no privilegiado. Los límites de cuerpo quedan configurados **sin probar** hasta que existan Actions (F5). Una auditoría posterior contra la documentación oficial corrigió `typecheck`, el modo de producción de `start`, el alcance de Tailwind y la composición de la conexión ([ARQUITECTURA §8](ARQUITECTURA.md#8-registro-de-decisiones)); lo detectado para otras fases está anotado en F2, F6 y F9.
- **No implementar todavía:** dominio, contratos o Actions del producto, la biblioteca de mapas, endpoint de salud (solo si resulta necesario), rol de solo lectura, cuentas, hosting definitivo.

### F2. Cobertura geográfica y acceso a datos

- **Objetivo:** que la aplicación pueda leer el catálogo de forma acotada y de solo lectura, y saber si una ubicación está cubierta.
- **Depende de:** F1.
- **Alcance:** copia **pequeña, versionada y reproducible** de los polígonos municipales del INEGI con una comprobación derivada de `enPoligono` y `asignarMunicipio` ([ARQUITECTURA §3](ARQUITECTURA.md#3-datos)), con la tolerancia costera de 300 m solo en casos justificados, utilizable en el navegador y en el servidor; repositorio (`repositorio.ts`) con `cargarCandidatos(filtro)` y `cargarPorRef(refs[])`, horarios y precios por lotes, resolución de `record_id` a la identidad vigente y configuración de catálogos habilitados (principal y OSM separados); lista acotada de puntos de referencia; ajuste del pool, de los tiempos máximos de consulta y del acceso de solo lectura; **definición de qué lugares sirven como puntos de referencia** (para aprobación).
- **Entregables:** módulo de cobertura y su copia de datos versionada; repositorio y servicio del catálogo ([ARQUITECTURA §2.1](ARQUITECTURA.md#21-estructura-y-reglas-firmes-c)); script de medición de solo lectura con el catálogo real (aparte de las pruebas).
- **Pruebas:** puras de cobertura (dentro, fuera, borde costero, límite entre municipios, los tres municipios, ubicaciones distintas de los centroides del catálogo); de integración en `hangout_test` con fixtures pequeños: filtros por estado y catálogo, referencias distintas del mismo establecimiento resueltas al mismo lugar, consultas por lotes (sin N+1; se comprueba el número de consultas por operación), solo lectura; medición real aparte, sin cantidades fijas como aserciones.
- **Criterios de aceptación:**
  - [x] AC-35 (parte pura): una ubicación fuera de cobertura se identifica sin cambiarla.
  - [x] Los dos catálogos permanecen separados; ninguna consulta los cruza.
  - [x] Ninguna operación de la aplicación escribe en PostgreSQL.
  - [x] Los tiempos y conteos de las consultas se **miden** con el catálogo real y se registran como medición, no como requisito.
- **Pendiente detectado en F1, resuelto en F2:** el arranque solo exigía que la conexión estuviera configurada; ahora ejecuta `select 1` y no arranca si falla ([ARQUITECTURA §2.2](ARQUITECTURA.md#22-runtime-dependencias-y-despliegue-c)).
- **Puntos de referencia [C]:** definidos en [PRODUCTO §2.1](PRODUCTO.md#21-generar-planes-flujo-principal-c).
- **Verificación (2026-12-06):** `bun run typecheck`, `bun run test` (228 pruebas), `bunx drizzle-kit generate` sin cambios, `bun run build` e imagen de Docker. El arranque falla, sin mostrar la contraseña, con contraseña incorrecta, base inexistente, servidor inaccesible o URL mal formada. La asignación de municipio de la normalización, recalculada sobre 17,418 registros con las funciones movidas, no cambia, y `data/MANIFIESTO.sha256` sigue coincidiendo.
- **Medición (2026-12-06, `bun scripts/medir/medir.ts`; PostgreSQL en Docker sobre el equipo de desarrollo, 5 repeticiones; no es un requisito):**

  | Operación | Resultados | Consultas | Total (mediana / máx.) | Consulta más lenta |
  |---|---|---|---|---|
  | Candidatos de todas las ranuras | 7,431 | 6 | 167 / 207 ms | 43 ms |
  | Candidatos de un municipio (009) | 2,052 | 6 | 50 / 65 ms | 13 ms |
  | Candidatos en una caja de ≈ 6 km | 2,551 | 6 | 64 / 70 ms | 15 ms |
  | 30 referencias | 30 | 3 | 6 / 26 ms | 1 ms |
  | Puntos de referencia | 417 (de 423 elegibles) | 2 | 11 / 13 ms | 4 ms |

  Con 1, 5, 10 y 20 cargas completas a la vez: 113, 273, 424 y 867 ms, sin fallos. La cobertura calculada con la copia versionada coincide con el municipio guardado en los 14,340 lugares con municipio del catálogo principal y los 357 de OSM (3 por tolerancia costera), a 6–11 µs por comprobación.
- **Para fases posteriores:** F5 debe comprobar que una referencia recibida como punto de referencia sea elegible (`cargarPorRef` devuelve cualquier estado) y decidir si hace falta un plazo total de carga (el límite actual es por consulta). El módulo de cobertura no se ha ejecutado en el navegador (F6); en F5 se comprobó a través de las Actions, en el servidor.
- **No implementar todavía:** PostGIS, cachés, catálogo permanente en memoria, servicios externos de geolocalización, cambios del esquema, creación del rol de solo lectura (F9), Actions.

### F3. Motor: evaluación

- **Objetivo:** determinar con funciones puras si una experiencia concreta es válida y por qué, sin generar nada.
- **Depende de:** F1. Las reglas son puras y se prueban con fixtures sintéticos, de modo que pueden desarrollarse sin completar F2; se ordena tras F2 para poder comprobarlas con datos reales. Su salida (`evaluar` y los predicados del evaluador) es la base que reutilizan F4, F7 y F8.
- **Alcance:** contexto de la solicitud (límite grupal en centavos, hora del servidor en `America/Monterrey`, los tres tipos de origen); economía ([PRODUCTO §3.5](PRODUCTO.md#35-economía)): estados, unidades de cobro, compatibilidad, $0 estricto, transporte excluido, menores; tiempo, horarios y desplazamientos ([PRODUCTO §3.6](PRODUCTO.md#36-tiempo-horarios-y-desplazamiento)): duraciones, horarios en tres estados, esperas, reservas de traslado, Haversine, radio y «Caminando»; elegibilidad por ranura y estado de uso; `evaluar(experiencia, contexto)` con hallazgos con gravedad; parámetros iniciales y tabla de duraciones en configuración TypeScript (hipótesis); **lista cerrada de «Sin costo previsto» y su criterio por fuente** (para aprobación). Los tipos de experiencia y ranura se definen con lo mínimo necesario.
- **Entregables:** módulos del dominio y su configuración; fixtures sintéticos.
- **Pruebas:** puras con `bun:test` para AC-01 a AC-04, AC-06 a AC-08, AC-15, AC-16 (el evaluador calcula sin datos del cliente), AC-20 a AC-22, AC-26 y AC-27 (la parte de cálculo); casos límite de centavos, medianoche, fechas futuras y observaciones contradictorias.
- **Criterios de aceptación:**
  - [x] Los criterios anteriores pasan; ninguna regla depende de Astro, React ni PostgreSQL.
  - [x] Un costo desconocido nunca se trata como gratuito ni como excluido; la gratuidad condicionada no se extiende al grupo.
  - [x] Los hallazgos no se reducen a una puntuación; sus gravedades están definidas.
  - [x] La lista cerrada de «Sin costo previsto» está aprobada por el usuario.
- **Alcance de AC-16:** `evaluar` no recibe precios, costos ni totales, solo lugares cargados por el servidor; el rechazo de datos del cliente se comprueba con el contrato (F5).
- **Verificación (2026-12-06):** pruebas puras con fixtures sintéticos (`tests/{contexto,economia,horario,evaluar}.test.ts`). Los horarios contradictorios solo se probaron así: el catálogo real no tiene ninguno.
- **Medición (2026-12-06, `bun scripts/medir/medir.ts`; no es un requisito):** cada uno de los 7,431 candidatos como plan de una actividad, a las 12:00 y para dos personas: 13 µs por plan. Costos: 7,288 desconocidos, 139 «Sin costo previsto», 3 publicados y 1 gratuito confirmado. Con $0 resultan válidos 140; con $1,000, todos.
- **No implementar todavía:** selección, combinación, admisión, memoria, alternativas, IA, proveedores de rutas, eventos, cambios del esquema.

### F4. Motor: generación

- **Objetivo:** generar tandas de experiencias reproducibles a partir de una solicitud y el catálogo, con alternativas y memoria, sin interfaz.
- **Depende de:** **F3** (dependencia funcional: la combinación, la validación final, las alternativas y la reevaluación llaman al evaluador de F3; ninguna regla económica, temporal o de distancia se reimplementa en la generación) y **F2** (cargadores del repositorio y mediciones con el catálogo real; la lógica pura puede desarrollarse antes con fixtures, pero la fase no se cierra sin F2).
- **Alcance:** las nueve plantillas y sus ranuras en configuración validada contra los vocabularios reales ([PRODUCTO §3.3](PRODUCTO.md#33-plantillas-y-ranuras-c)); selección y orden de candidatos con desempate FNV-1a y semilla; combinación voraz con reintentos y presupuesto de trabajo determinista; complementos opcionales; admisión (diversidad, afinidad, cobertura, novedad con la escalera de cinco niveles, repetición); memoria de generación y sus límites; alternativas bajo demanda; estados de respuesta diferenciados ([ARQUITECTURA §4](ARQUITECTURA.md#4-motor-de-recomendaciones)); script de **medición** con el catálogo real y los escenarios de la [fase 0 anterior](#04-fases-anteriores-del-roadmap-históricas).
- **Entregables:** dominio del plan completo; script de medición; propuesta de calibración de parámetros y de topes de candidatos, reintentos y combinaciones (para aprobación).
- **Pruebas:** puras para AC-09, AC-11 (el motor funciona sin IA, rutas ni mapa), AC-17 a AC-19, AC-24, AC-25, AC-28 y AC-29; colisiones de desempate; reproducibilidad sin depender del orden de iteración; agotamiento frente a presupuesto de trabajo; validación final tras una comprobación parcial; integración con `hangout_test`; medición real con el catálogo (tiempos, candidatos y concentración gastronómica), sin cifras asumidas.
- **Criterios de aceptación:**
  - [x] Los criterios anteriores pasan.
  - [x] La generación **reutiliza el evaluador de F3**: toda experiencia generada, reemplazada o alternativa se valida con `evaluar`, sin reglas duplicadas; las pruebas comprueban que una experiencia inválida según F3 nunca se admite.
  - [x] Los escenarios producen experiencias válidas o explican, con causas fundamentadas, por qué no.
  - [x] Los topes y el tiempo de generación están **medidos y documentados** y aprobados por el usuario.
  - [x] Una solicitud normal no produce planes casi siempre de comida con intereses variados ni con «Sorpréndeme» (comprobado con el catálogo real; la proporción se mide como indicador, sin cuota).
- **No implementar todavía:** persistencia de cualquier tipo, Actions, interfaz, reemplazo y regeneración (F7), IA, rutas, eventos, workers o colas.
- **Entrega:** dos PR, revisados y fusionados por el usuario.
- **Avance (2026-12-06):** `PlanServicio.generar` devuelve tandas de hasta tres planes con las nueve plantillas: opcionales, orden por afinidad, proximidad, compacidad, certeza, franja preferente y semilla, topes y los motivos `agotado` y `limite_de_busqueda`. Entonces faltaban memoria, «Generar más», alternativas, la admisión por novedad, la cobertura de intereses entre planes y la calibración.
  - Medido en el equipo de desarrollo con el catálogo real (Tampico, mediana de 7, carga incluida): máximo de 30 min, 86 ms y 15 evaluaciones (en el hito 1, solo Visita cultural: 989 ms y sin plan); salida a las 23:30, 117 ms y 420; a las 03:00, 367 ms, 2,000 y `limite_de_busqueda`.
  - Orden entre planes ([PRODUCTO §3.4](PRODUCTO.md#34-selección-y-orden-de-candidatos)): intereses, un plan de cada familia antes de repetir, compacidad (banda del tramo más largo), certeza (proporción de costos y horarios desconocidos), franja preferente (actividades fuera de ella) y sorteo. La franja va al final por ser un «criterio tardío» ([§3.6](PRODUCTO.md#36-tiempo-horarios-y-desplazamiento)). Después, en salidas de 19:00 a 06:00, la tanda ya elegida pasa al final los planes a deshora y sin horario publicado.
- **Avance (2026-12-06), memoria y «Generar más»:** `generar` recibe y devuelve la memoria; una combinación ya mostrada no vuelve (por conjunto de lugares canónicos), se aplica la escalera de novedad y la cobertura de intereses entra en el orden: afinidad, intereses sin representar, peldaño, veces de la familia, compacidad, certeza, franja y sorteo. Nuevo motivo `limite_de_memoria`.
  - Medido (Tampico, municipio, 12:00, $1,000, 2 personas): 20 tandas seguidas, 60 experiencias sin repetidas y `limite_de_memoria` al final; mediana de 100 ms por tanda y máximo de 149 ms.
  - **Pendiente de calibración, sesgo con intereses activos:** con tres intereses amplios (comer, arte y cultura, compras), en 20 tandas no salieron Paseo al aire libre, Salida de diversión ni Noche fuera: las plantillas con una obligatoria afín no se agotan.
  - **Pendiente de calibración, clasificaciones dudosas** vistas en las tandas de Tampico (solo por el nombre; sin verificar y sin cambios en el catálogo): «Mariscos Gereva» como `bar` (`overture:59c84bb2-307e-44c1-91a7-74b8ce1a7432`), «Carniceria La Arrachera» como `restaurante` (`overture:45860670-1ad7-4547-a430-704fc4cccc00`) y «Rancho El Cenizo» como `area_natural` (`overture:22a9b561-5135-442a-bfaf-e3a482a135ae`). También en las alternativas: «Mami Chula» y «Norday Shop Tampico» como `centro_comercial`, «Casa de la Cultura» como `monumento` y «ALBERCA CASA ANTONIA COMERCIALIZADORA Y DE SERVICIOS» como `parque_diversiones`.
- **Avance (2026-12-06), alternativas por parada:** `PlanServicio.alternativas` devuelve hasta tres reemplazos válidos de una parada, cada uno con el itinerario completo reevaluado a la hora del plan, sin acortar las paradas que se conservan, sin memoria ni escalera de novedad.
  - Calibración medida en [CALIBRACION-F4](CALIBRACION-F4.md): reglas de opcionales y de orden nocturno aprobadas e implementadas y topes aprobados; las demás propuestas, **[P]**.
  - Medido (Tampico, municipio, 12:00): 10 paradas de seis planes, máximo de 92 ms por consulta; todas llenaron las tres con la misma actividad. En Altamira, con un solo cine, se ofrecieron billar y parques de diversiones como otra actividad.
- **Cotejo de criterios (2026-12-06), evidencia:**
  - AC-28: dos referencias con una colisión FNV-1a real se desempatan por `ref`, en cualquier orden de llegada (`tests/generar.test.ts`).
  - AC-11: un fallo de cualquiera de las tres consultas de `generar` se propaga como error; una consulta sin candidatos devuelve una tanda vacía (`tests/plan-servicio.test.ts`). El fallo del mapa corresponde a F6.
  - Candidatos cargados y elegibles por ranura, medidos en [CALIBRACION-F4 §7](CALIBRACION-F4.md#7-candidatos).
  - Reutilización del evaluador: toda experiencia generada o alternativa se valida con `evaluar` (el reemplazo es de F7). El filtro previo se conserva y comparte con él las reglas de ubicación, datos del lugar y gratuidad; presupuesto con dinero y tiempo máximo son cotas de un solo lugar frente a totales del itinerario ([ARQUITECTURA §4](ARQUITECTURA.md#4-motor-de-recomendaciones)). 20 pruebas de frontera; sin cambios de resultado ni de costo medible ([CALIBRACION-F4 §7](CALIBRACION-F4.md#7-candidatos)).
- **Reglas aprobadas para los siguientes pasos [C]:**
  - Con varias opcionales se prueba cada omisión individual antes de quitarlas todas.
  - Una tanda incompleta en la que algún tope dejó combinaciones pendientes devuelve `limite_de_busqueda`, no agotamiento.
- **Valores iniciales, por validar con el catálogo [P]:**

  | Plantilla | Itinerario (`?` = opcional) | Familia | Hora para fecha sin hora |
  |---|---|---|---|
  | Paseo al aire libre | pasear | aire libre | 17:00 |
  | Salir a comer | comer | comida | 14:00 |
  | Café y algo dulce | café | comida | 17:00 |
  | Visita cultural | exposición → café? | cultura | 11:00 |
  | Salida de diversión | divertirse → comer? | diversión | 17:00 |
  | Salida de compras | recorrer → comer o café? | compras | 12:00 |
  | Noche fuera | comer? → bar o antro | noche | 20:00 |
  | Paseo y algo de comer | pasear → comer → café? | aire libre | 12:30 |
  | Recorrido por la ciudad | patrimonio → pasear? → comer? | cultura | 10:00 |

  Subcategorías: *pasear*, las seis de `aire_libre`; *comer*, `restaurante`, `mariscos`, `tacos_antojitos` y `comida_rapida`; *bar o antro*, `bar` y `antro`.
- **Topes aprobados [C]:** 3 planes por tanda, 3 alternativas por parada, 20 candidatos en la segunda y tercera ranura, 5 reintentos de una opcional, 2,000 evaluaciones por generación, 200 seguidas por plantilla antes de pasar a la siguiente y memoria de 60 experiencias o 20 generaciones.
- **Opcionales, valores iniciales:** 500 m y 50 %.

### F5. Integración cliente-servidor

- **Objetivo:** que el navegador alcance el motor mediante Actions con contratos estrictos, y que el estado del cliente exista y esté probado, sin la interfaz definitiva.
- **Depende de:** F4.
- **Alcance:** contratos Zod independientes de Astro ([ARQUITECTURA §5](ARQUITECTURA.md#5-interfaces)); Actions `generar`, `alternativas` y `puntosReferencia`; límites de entrada (personas, presupuesto, horizonte de fechas, tamaño de memoria, cuerpo, arreglos) con valores medidos y aprobados; límites de concurrencia por Action, plazo de carga y tiempo máximo de consulta; manejo de errores sin registrar cargas; reducer de la búsqueda y hook de historial como `.ts` puros; una página mínima sin diseño final que permita comprobar el flujo en el navegador (se sustituye en la F6).
- **Entregables:** `src/features/contratos/`, `src/actions/`, reducer y hook, página de comprobación.
- **Pruebas:** contratos con entradas válidas e inválidas (incluida memoria excesiva o inconsistente); AC-16 y AC-34 en las Actions; respuestas fuera de orden y operaciones concurrentes sobre la memoria en el reducer; Actions contra `hangout_test`; revisión de que ningún registro contiene coordenadas ni *payloads*.
- **Criterios de aceptación:**
  - [x] El servidor rechaza precios, totales y cálculos enviados por el cliente y revalida todo (`tests/contrato-*.test.ts`, `tests/acciones.test.ts`).
  - [x] Los errores técnicos se distinguen de los resultados funcionales (no encontrar experiencias no es un error); los mensajes para el usuario son de F6.
  - [x] Los límites están documentados con su medición, hecha en el equipo de desarrollo, no en el hardware de producción.
  - [x] La URL, `history.state` y los registros no contienen coordenadas ni solicitudes (pruebas, navegador integrado y registro del contenedor). La comprobación manual de AC-34 sigue pendiente.
- **Avance (2026-12-06), Action `generar`:** contrato, DTO y controlador, probados sobre el servidor compilado.
  - Límites de entrada aprobados **[C]** ([PRODUCTO §5](PRODUCTO.md#5-parámetros-provisionales-y-pendientes), en `src/config/entrada.ts`); técnicos: semilla de 64 caracteres, referencia de 100 y cuerpo de 65,536 bytes (64 KiB), definitivo para el MVP.
  - Medido en el equipo de desarrollo con el catálogo real (Tampico, municipio, 12:00, $1,000, 2 personas): 20 tandas seguidas sin repetidas y `limite_de_memoria` en la solicitud 21; máximo de 234 ms por solicitud (la primera), 10.5 KB enviados y 11.4 KB recibidos. La solicitud válida más grande cabe en los 65,536 bytes. Peor caso medido con todos los límites al máximo (radio de 50 km, 7,429 candidatos, 03:00): 1.4 s y 2,000 evaluaciones en una solicitud.
  - Pendiente de calibración **[?]**: el margen de traslado se queda en 30 min a partir de 5 km, también con radios de 10 a 50 km; las reglas de F3 y F4 no se modifican por ahora.
- **Avance (2026-12-06), Action `alternativas`:** contrato, DTO, vigencia y controlador, probados sobre el servidor compilado.
  - Medido en el equipo de desarrollo con el catálogo real: 175 consultas de planes generados, mediana de 19 ms y máximo de 265 ms; hasta 574 B enviados y 6 KB recibidos; la solicitud válida más grande, 968 B. Peor caso (radio de 50 km, 03:00): 2,000 evaluaciones, hasta 6,627 candidatos y menos de 300 ms; el de `generar` sigue siendo el mayor.
- **Avance (2026-12-06), Action `puntosReferencia`:** contrato, DTO, orden, cobertura y controlador, probados sobre el servidor compilado.
  - Medido en el equipo de desarrollo con el catálogo real: 417 puntos; 50 KB transferidos, porque el servidor no comprime (con gzip serían unos 16 KB, estimado); mediana de 12 ms, p95 de 16 ms y 122 ms la primera solicitud. `generar` acepta los 417 como origen.
- **Avance (2026-12-07), control de carga:** cupos de 4 `generar` y 8 `alternativas`, y plazo de 10 s ([ARQUITECTURA §7](ARQUITECTURA.md#7-operación-y-pruebas)), probados sobre el servidor compilado. Medido con `scripts/medir/medir-carga.ts` en el equipo de desarrollo (12 CPU), en Windows y en el contenedor Linux (Docker Desktop):

    | Escenario | Windows | Docker |
    |---|---|---|
    | 32 del peor `generar` a la vez: 4 atendidas (máximo) / 28 rechazadas (máximo) | 4.4 s / 63 ms | 4.3 s / 71 ms |
    | 32 de las alternativas más pesadas: 8 atendidas / 24 rechazadas (máximo) | 625 / 41 ms | 619 / 60 ms |
    | 16 clientes repitiendo el peor `generar` 15 s: `generar` / `alternativas` en serie / puntos (máximo) | 6.3 / 3.2 / 2.1 s | 7.4 / 4.5 / 2.2 s |
    | 4 clientes del peor `generar` y 20 de puntos: `generar` (máximo) | 6.3 s | 8.3 s |
    | Event loop sin atender (máximo) | 2.3 s | 2.2 s |
    | Memoria máxima del proceso | 217 MiB | 229 MiB (pico del contenedor 192 MiB) |

  - Ninguna solicitud agotó el plazo de 10 s; tras retirar la carga las respuestas vuelven a su tiempo habitual. Sin límites (medido antes de implantarlos), 32 del peor caso llegaban a 30.9 s y 507 MiB.
  - El pool es de 5 conexiones; alguna muestra contó 6 en `pg_stat_activity`. Podría corresponder a la comprobación de salud de PostgreSQL (`pg_isready`), que también abre conexiones sin la aplicación, pero **su origen no se confirmó**.
  - `puntosReferencia` sin cupo, con 3 clientes de `generar` y 3 de `alternativas` (medianas, Windows): 139 y 80 ms sin ella; 238 y 261 ms con 5 clientes continuos de puntos; 846 y 1,326 ms con 50.
  - Con una sonda de `alternativas` cada 100 ms y 4 del peor `generar` en curso se rechazan 37 de 48 en Windows y 30 de 42 en Docker.
  - Riesgo aceptado provisionalmente **[C]**: el motor es síncrono y, mientras corre, las solicitudes ligeras esperan y las de `alternativas` pueden llenar su cupo y rechazarse. Se revisa con datos de uso; sin workers, colas ni cambios en el pool o el motor.
- **Avance (2026-12-07), estado del cliente:** reducer, peticiones, historial y hooks ([ARQUITECTURA §5.2](ARQUITECTURA.md#52-cliente)), con pruebas de `bun:test` sobre Actions, temporizadores e historial falsos. Ninguna página los usa todavía.
- **Avance (2026-12-07), página de comprobación y cierre:** `/` usa los hooks con las Actions reales ([ARQUITECTURA §5.2](ARQUITECTURA.md#52-cliente)).
  - Navegador contra desarrollo: sin errores ni avisos de hidratación; al desmontar se retiran el escucha de `popstate` y el temporizador, y una respuesta posterior no tiene efecto.
  - Navegador contra el contenedor, con respuestas reales: las tres Actions, generación inicial y adicional, memoria conservada y reiniciada, alternativas, duplicados, motivos de validación y de dominio, saturación (503), servidor detenido, Atrás y Adelante, recarga, y ausencia de datos en URL, `history.state`, cookies y almacenamiento. Con demoras o fallos **simulados** desde la consola: respuestas obsoletas, plazo de 20 s, excepción de red y los casos de la regla de navegación que exigen una respuesta lenta.
  - Imagen: arranca con Compose y no arranca sin base; con PostgreSQL detenido responde un error genérico; la hora del plan es la de Monterrey y la lista de puntos es idéntica a la de Windows.
  - **Alcance de lo comprobado en navegador:** ejecución real en el navegador integrado de la herramienta de desarrollo (basado en Chromium), en el equipo de desarrollo. **Pendiente (F6 y F9):** navegadores y dispositivos de usuarios finales, móviles incluidos.
  - **Docker:** es una validación de desarrollo (Docker Desktop en el equipo de desarrollo, con la base local), **no** de infraestructura de producción: hosting, TLS, red, hardware y registros del proxy corresponden a F9.
  - **Pendiente del usuario:** comprobación manual del flujo y de AC-34.
- **No implementar todavía:** `modificar`, `regenerar`, `reevaluar`, `compartir`; interfaz definitiva; limitador de frecuencia (F9); cualquier persistencia en cliente o servidor.

### F6. Primera versión funcional

- **Objetivo:** que una persona abra Plan B en su teléfono, indique ubicación, presupuesto y personas, y obtenga planes con alternativas, detalle y mapa.
- **Depende de:** F5.
- **Alcance:** [DESIGN.md](DESIGN.md) completo para la primera versión: cabecera de ubicación, pantalla inicial de permiso, búsqueda manual y puntos de referencia, formulario, resultados con «Generar más», detalle con itinerario y consulta de alternativas, mapa bajo demanda (MapLibre GL JS 6.21.0 con teselas de OpenFreeMap, aprobado en F6.6.1; comprobar Tailwind y el mapa con la combinación real), enlaces a mapas externos, avisos y atribuciones, tema claro, oscuro y sistema, estados de carga, error, vacío y fuera de cobertura, Atrás y Adelante; **se fijan** la redacción de las etiquetas de confianza y el formato del enlace a mapas externos (fijado en F6.3, [PRODUCTO §2.7](PRODUCTO.md#27-mapa-complementario-c)).
- **Entregables:** interfaz de la primera versión; medición del peso del paquete cliente.
- **Pruebas:** pruebas puras de los `.ts` del cliente (formatos es-MX, reducer); **comprobación manual** en un móvil real y en escritorio: AC-13, AC-27, AC-35, AC-36 y AC-37, geolocalización concedida, denegada y con error, red caída, Atrás y Adelante; accesibilidad representativa (teclado, lector de pantalla, zoom a 200 %, reflujo a 320 px, contraste real, objetivos táctiles, movimiento reducido).
- **Criterios de aceptación:**
  - [ ] El flujo completo funciona sin permiso de ubicación (AC-13).
  - [ ] Se distinguen visualmente precio publicado, estimado, gratuito y desconocido, y horario solicitado, publicado, sugerido y desconocido; la fecha de consulta no se presenta como confirmación de apertura.
  - [ ] Sin el mapa (fallo de las teselas o de MapLibre) el itinerario sigue completo (comprobado en F6.6.2 con fallos reales y simulados; se cierra en F6.7).
  - [ ] Las atribuciones de todas las fuentes del catálogo están visibles ([LICENCIAS](LICENCIAS.md#pendientes-antes-de-publicar-)); sin ellas no se publica.
  - [ ] Al cambiar las condiciones originales de la búsqueda se descarta su memoria.
  - [ ] La búsqueda de puntos de referencia no distingue acentos ni mayúsculas, permite filtrar por municipio y conserva la lista en memoria.
  - [ ] Resuelto cómo identificar los puntos de referencia que hoy no se distinguen, sin inventar datos. Limitación temporal de F5, medida sobre 417: 37 comparten nombre, tipo y municipio con otro (ninguno tiene colonia); al menos 6 tienen un nombre que no identifica («Plaza», «Area Verde», «zona de juegos»); 7 empiezan con guion o comillas y encabezan la lista; 5 de OSM repiten uno del catálogo principal a 100 m o menos.
  - [ ] Ningún hallazgo de accesibilidad grave abierto; se informa qué se comprobó y qué no (sin afirmar cumplimiento integral de WCAG 2.2 AA).
  - [x] Retirada la página temporal de comprobación de F5 (`/comprobacion`), en F6.5.
- **Pendientes heredados de F5:** calibración del margen de traslado con radios amplios ([F5](#f5-integración-cliente-servidor)) **[?]**. Los mensajes de error, `scrollRestoration` y el foco se resolvieron en F6.4; en F6.5, las alternativas ya cargadas quedan en memoria y abrir de nuevo no vuelve a consultar.
- **Pendiente detectado en F1:** la página 404 es la de Astro por omisión, en inglés.
- **Aprobado (2026-12-07):** las pantallas de Penpot ([DESIGN §13](DESIGN.md#13-decisiones-consolidadas-de-las-exploraciones-2026-12-07)), la [estructura de contratos](PROPUESTA-CONTRATOS-F6.md), el mapa de desambiguación como excepción a [PRODUCTO §2.7](PRODUCTO.md#27-mapa-complementario-c) y «+18» como pendiente.
- **Subfases [C]** (una a la vez, con revisión entre ellas; división y ajustes aprobados el 2026-12-07):

  | Subfase | Contenido | Estado |
  |---|---|---|
  | F6.1 Contratos y preparación | Campos de salida, fichas de los lugares devueltos, referencia económica usada | **Aprobada** (2026-12-07) |
  | F6.2 Fundamentos visuales | Tokens, tema, tipografía local, layout, cabecera compartida y componentes mínimos | **Aprobada** (2026-12-07), con los ajustes de colores, iconos y paneles |
  | F6.3 Ubicación y formulario | Permiso, selector de puntos con «Ver en otro mapa», formulario y su integración con F5 | **Aprobada** (2026-12-07), con sus ajustes |
  | F6.4 Resultados y estados generales | Resultados, «Dame más ideas», estados, navegación y presentación económica compartida con F6.5 | **Aprobada** (2026-12-07), con sus ajustes |
  | F6.5 Detalle y alternativas | Detalle, información del lugar, alternativas de consulta, «Acerca de los datos» y retirada de `/comprobacion` | **Aprobada** (2026-12-07) |
  | F6.6 Mapas y desambiguación | **F6.6.1** evaluó MapLibre GL JS + OpenFreeMap ([informe](EVALUACION-MAPAS-F6.6.1.md), aprobado el 2026-12-09). **F6.6.2** sustituye a Leaflet: mapa del plan en el detalle y mapa de desambiguación en el selector, bajo demanda ([ARQUITECTURA §5.4](ARQUITECTURA.md#54-mapa-maplibre-gl-js-6210-y-openfreemap-c)) | **Aprobada** (2026-12-09): F6.6.1 y F6.6.2; falta la validación de F6.7 |
  | F6.7 Validación integral y cierre | Accesibilidad, móvil real, peso del paquete cliente; página 404 en español; [lista consolidada](#pendientes-f6-7) | Sin empezar |

- <a id="pendientes-f6-7"></a>**Lista consolidada de F6.7** (2026-12-09; sin implementar; el detalle está en las listas de cada subfase de abajo):
  - Navegadores y versiones mínimas (Chrome y Edge 111, Safari e iOS 16.4, Firefox 128): ejecutar Safari y Firefox; hasta entonces la compatibilidad del mapa es documentada e inferida, no comprobada ([ARQUITECTURA §5.4](ARQUITECTURA.md#54-mapa-maplibre-gl-js-6210-y-openfreemap-c)).
  - Dispositivos Android e iOS reales (incluidos `tel:`, enlaces a mapas externos, permiso de ubicación y gesto «atrás»).
  - Lectores de pantalla; navegación con teclado y gestión del foco.
  - Ampliación real del texto (hoy solo se simuló cambiando la raíz); adaptación de la isla contextual con texto ampliado; reducción de indentaciones cuando haga falta.
  - Espaciado de la isla en el detalle móvil con el mapa abierto (la isla queda cerca del panel del marcador y del final del contenido).
  - GPU limitada y ausencia de WebGL 2 (solo simuladas); conexiones lentas.
  - Comunicación de la vigencia temporal de las tandas; visibilidad de los estados de carga desde cualquier posición de desplazamiento.
  - Validación integral de la navegación y de la privacidad.
  - Página 404 en español; retirada definitiva de `/muestra`.
- **Pendientes que deja F6.2:** la muestra `/muestra` (`src/muestra/`, solo en desarrollo, con los estados de resultados, detalle y alternativas) se conserva hasta F6.7; en F6.7, teclado virtual, áreas seguras, movimiento reducido y texto ampliado en dispositivos reales.
- **Pendientes que deja F6.4**, todos para F6.7 (registrados el 2026-12-07; no se pide caducidad ni regeneración automática):
  - Comunicar la vigencia temporal de las distintas tandas: hoy los resultados de «Hoy, desde ahora» no indican cuándo se calcularon ([PRODUCTO §2.5](PRODUCTO.md#25-resultados-y-detalle-c)) **[?]**.
  - Que la carga de más ideas se vea desde cualquier posición de desplazamiento.
  - Comprobaciones de accesibilidad, navegadores y dispositivos reales: Safari, Firefox, lector de pantalla, móvil, y desplazamiento y foco con el gesto «atrás».
- **Pendientes que deja F6.5:**
  - Resuelto en F6.6.2: «Ver mapa» en el detalle (la isla tiene «Volver» y «Ver mapa»).
  - F6.7: el detalle y «Acerca de los datos» en Safari, Firefox, lector de pantalla y móvil real; los enlaces `tel:` y de mapas en Android e iOS; el texto ampliado desde el ajuste del navegador (solo se simuló cambiando el tamaño de la raíz).
  - F9: los puntos «Pendiente de confirmar» de «Acerca de los datos» forman parte de la revisión legal ([LICENCIAS](LICENCIAS.md#pendientes-antes-de-publicar-)).
  - F6.7, ajustes registrados al aprobar F6.5 (2026-12-07): accesibilidad; la indentación del itinerario y sus desplegables, que en pantallas estrechas o con texto ampliado resta ancho; y la isla contextual, que con texto ampliado ocupa buena parte de la pantalla y tapa contenido al desplazarse.
  - Sin fase **[?]**: el punto de partida puede coincidir con una actividad (visto con el catálogo real: «Sales de Plaza de Armas» y Plaza de Armas como segunda parada). El generador no se modificó; falta decidir si debe excluirlo.
- **Pendientes que deja F6.6** (registrados el 2026-12-09):
  - F6.7: el mapa en los navegadores mínimos, en móvil real, con lector de pantalla, con una GPU limitada y con conexiones lentas; «Sin WebGL 2» solo se simuló; la compatibilidad es documentada e inferida, no ejecutada; la muestra `/muestra` se conserva hasta F6.7.
  - F9: revisión legal definitiva de OpenFreeMap y sus atribuciones; condiciones de uso y continuidad del proveedor; compresión HTTP de los recursos cartográficos (≈ 1.7 MB sin comprimir bajo demanda; el servidor de Node no comprime); política de seguridad de contenido (`connect-src https://tiles.openfreemap.org` y workers `blob:`); política global de `Referer`; configuración definitiva de producción.
  - F9: política global de `Referer`; hoy solo se omite en las solicitudes cartográficas (no se implementó una global).
- **Pendientes que deja F6.3:**
  - Resuelto en F6.6.2: mapa de desambiguación en el selector (de 2 a 8 resultados); con más resultados se pide afinar y «Ver en otro mapa» sigue disponible.
  - F6.7: el permiso de ubicación (pedirlo, concederlo y la carga con él ya concedido) y el gesto «atrás» en un teléfono real; Safari, Firefox y lector de pantalla; el enlace a mapas en Android e iOS.
  - Sin fase: nombres del catálogo con comillas o guiones sobrantes, que se muestran tal cual.
- **No implementar todavía:** bloquear, reemplazar, retirar, regenerar, compartir, PWA, eventos, agenda, IA, rutas, fotografías.

### F7. Personalización

- **Objetivo:** modificar una experiencia sin rehacer la búsqueda, respetando lo bloqueado.
- **Depende de:** F6.
- **Alcance:** Actions `modificar` (reemplazo o retirada, de forma explícita), `regenerar` y `reevaluar`; bloqueo y desbloqueo como estado local; restaurar el original con revalidación; avisos al perder experiencias modificadas o bloqueadas; ampliación del reducer y de la interfaz ([PRODUCTO §2.6](PRODUCTO.md#26-personalización-mvp-público-c)).
- **Entregables:** Actions, reglas de operación sobre el dominio y la interfaz de personalización.
- **Pruebas:** puras para AC-10, AC-30 y AC-31; operaciones que incumplen bloqueos, retirada de obligatorias, complementos retirados que no reaparecen, regeneración que conserva lo bloqueado, restauración fallida, respuestas fuera de orden; manual en móvil.
- **Criterios de aceptación:**
  - [ ] Las modificaciones explícitas no pasan por la admisión; toda combinación resultante se evalúa por completo en el servidor.
  - [ ] Una restauración fallida conserva íntegro el estado actual.
  - [ ] Consultar alternativas no consume novedad.
- **No implementar todavía:** compartir, persistencia de personalizaciones, favoritos, cuentas.

### F8. Planes compartidos

- **Objetivo:** compartir una experiencia mediante un enlace autocontenido y firmado, y abrirla en solo lectura.
- **Depende de:** F6 (puede ir antes o después de la F7).
- **Alcance:** formato versionado `/p/<carga>.<firma>` con HMAC-SHA256 nativa y `ENLACES_SECRETO` ([ARQUITECTURA §5.3](ARQUITECTURA.md#53-enlaces-compartidos-mvp-público)); Action `compartir` que valida antes de firmar; página `/p/[codigo]` con el detalle reutilizado, DTO públicos, evaluación informativa, `noindex` y avisos; registros que no guardan la carga; medición de la longitud real de los enlaces (la cifra de 1,024 es una hipótesis); medición de la estabilidad de `record_id` con los datos disponibles y documentación de la garantía real.
- **Entregables:** módulo de enlaces, Action, página compartida.
- **Pruebas:** puras para AC-14, AC-32 y AC-33; enlaces manipulados, de versión desconocida, demasiado grandes o con establecimientos ya inexistentes; interpretación informativa de incompatibilidades actuales; manual en móvil.
- **Criterios de aceptación:**
  - [ ] El enlace no revela origen, coordenadas, presupuesto, menores, intereses, bloqueos ni historial.
  - [ ] Un enlace inválido o manipulado se rechaza antes de consultar el catálogo.
  - [ ] La interfaz no promete permanencia, revocación ni privacidad.
  - [ ] La estabilidad de `record_id` entre ediciones de los proveedores está **evaluada con lo medido y el usuario acepta explícitamente el riesgo residual antes de publicar la función de compartir**; no se exige garantizar identificadores externos permanentes ni se añade persistencia.
- **No implementar todavía:** tabla `shared_plans` ni persistencia, caducidad, revocación individual, cifrado, JWT, cuentas.

### F9. Preparación del lanzamiento público

- **Objetivo:** cerrar las [condiciones de lanzamiento](#3-condiciones-de-lanzamiento-y-pendientes); no añade funcionalidades.
- **Depende de:** F6 como mínimo; para el MVP público completo, F7 y F8.
- **Alcance:** revisión legal de los catálogos, de la privacidad, de los términos y de las atribuciones (incluidos los de OpenFreeMap, sin SLA); plan de contingencia si el servicio de teselas se retira; compresión HTTP de los recursos cartográficos; política de seguridad de contenido (`connect-src` y workers); política global de `Referer`; configuración definitiva de producción; protección mínima contra abuso; rol de PostgreSQL de solo lectura con credenciales separadas; comprobaciones de producción (hosting, TLS, Linux, registros del servidor y del proxy, respaldos con una restauración probada, endpoint de salud si hace falta); pruebas de interfaz en dispositivos y navegadores reales; calibración suficiente de los parámetros esenciales y definición y validación de los límites funcionales y técnicos necesarios (no se exige una calibración perfecta ni una optimización exhaustiva); pruebas con usuarios reales de la zona; revisión económica previa al lanzamiento y decisión sobre la cobertura económica.
- **Revisión económica previa al lanzamiento [C]** (2026-12-07): evaluar cómo afecta la cobertura económica real a la propuesta de valor y a la comunicación del presupuesto. No reabre el scraping ni fija objetivos de cobertura. Punto de partida: [PROPUESTA-ECONOMIA](PROPUESTA-ECONOMIA.md).
- **Entregables:** informe de cada condición con su evidencia; ajustes de configuración derivados.
- **Pruebas:** las de cada condición de [§3](#3-condiciones-de-lanzamiento-y-pendientes), incluida la revisión de AC-34 sobre registros reales.
- **Pendientes heredados de F5:** volumen de registros bajo saturación (una línea por solicitud rechazada); el servidor no comprime las respuestas (`puntosReferencia`, 82 KB desde F6.1; 50 KB en F5); revisar cupos y plazos con el hardware y el uso reales.
- **Criterios de aceptación:**
  - [ ] Cada condición obligatoria de [§3.1](#31-condiciones-de-lanzamiento-público-y-pendientes-conservados) está cumplida con evidencia; la cobertura económica requiere una **decisión expresa** del usuario (lanzar con la cobertura real, con la limitación comunicada, o ampliarla), y de ella depende la necesidad de referencias económicas respaldadas.
  - [ ] Hecha la revisión económica previa al lanzamiento, con su efecto sobre la propuesta de valor y la comunicación del presupuesto.
  - [ ] Aviso de privacidad, términos y atribuciones visibles y revisados legalmente.
  - [ ] Costo mensual de hosting dentro del presupuesto aprobado por el usuario.
- **Pendientes detectados en F1:** la aplicación no define cabeceras de seguridad, política de reinicio ni healthcheck; `/_image` queda activo sin usarse; en Compose se conecta con el usuario administrador de PostgreSQL (lo resuelve el rol de solo lectura); el adaptador no atiende `SIGTERM` (fuera de Compose hace falta `docker run --init`); y detrás de un proxy hay que revisar `security.allowedDomains`.
- **No implementar todavía:** eventos, IA, rutas externas, PWA, autenticación, panel administrativo ni ninguna funcionalidad nueva.

## 2. Riesgos

| # | Riesgo | Impacto | Mitigación |
|---|---|---|---|
| R1 | No hay precios en fuentes abiertas (H1, H2) | Menos precisión al ajustar planes al presupuesto | Estados económicos explícitos: publicado, estimado con respaldo, gratuito (confirmado o «Sin costo previsto») y desconocido (nunca gratuito); el presupuesto es un criterio, no un filtro; captura manual auxiliar solo si el usuario la autoriza |
| R2 | Eventos locales solo en redes sociales (H4) | Menos variedad (los eventos son complementarios) | Eventos fuera del MVP inicial; si se retoman: fuentes estructuradas, scraping ligero de fuentes oficiales con reutilización permitida y sin convenios (decisión del 2026-12-05) |
| R3 | Dependencia de captura manual | Carga operativa alta | Priorizar datos abiertos y APIs; archivos versionados solo como auxiliar |
| R4 | Transporte sin estimación | Una opción de transporte sin respaldo | **Resuelto en el diseño:** el transporte se excluye del presupuesto y se comunica; no hay modo de traslado ni proveedor de rutas; solo reservas orientativas de tiempo ([PRODUCTO §3.6](PRODUCTO.md#36-tiempo-horarios-y-desplazamiento)) |
| R5 | Términos que impiden persistir datos (p. ej. Google Places) | Choca con el catálogo | Integrar solo fuentes que permitan persistir; los planes compartidos no se guardan (enlaces autocontenidos con referencias propias, sin tablas) |
| R6 | Abuso y carga computacional de las solicitudes públicas (la IA y las rutas externas quedaron fuera del MVP inicial) | Un solo hilo bloqueado y consumo de recursos | Validaciones estrictas, límites de cuerpo, arreglos, trabajo y concurrencia, tiempo máximo de consulta; protección contra abuso antes del lanzamiento ([§3](#3-condiciones-de-lanzamiento-y-pendientes)) |
| R7 | Licencia ODbL de OSM sobre la base derivada | Obligaciones de compartir la base derivada | Mantener OSM separado y sin cruzarlo con el catálogo principal; configuración que lo habilita; revisión legal antes del lanzamiento; ver [VIABILIDAD.md §3.1](VIABILIDAD.md#openstreetmap) |
| R8 | Datos obsoletos (eventos reprogramados, cierres) | Recomendaciones erróneas | Recomendaciones sin garantía y alternativas compatibles; «publicado» no es «verificado»; fecha de consulta visible. No justifica monitoreo en tiempo real |
| R9 | Limitador de frecuencia en memoria | Inútil con varias instancias | Preferir la protección del despliegue; una sola instancia en el MVP si se usa uno propio |
| R10 | Privacidad de geolocalización | Incumplimiento legal | Coordenadas solo en el cuerpo de las solicitudes que las necesitan, sin persistir ni registrar; revisión de registros y revisión legal antes del lanzamiento |
| R11 | Extracción con IA imprecisa o con fuentes no verificables | Datos falsos en el catálogo | **No aplica al MVP inicial** (IA fuera de alcance); si se retoma: exigir URL y fecha por dato y validar con Zod |
| R12 | Términos de Ticketmaster prohíben obtener ingresos del uso de la API | Conflicto con una monetización futura | Eventos fuera del MVP inicial; revisión legal antes de monetizar; aislar la fuente |
| R13 | Google Places no permite almacenar contenido | Sin catálogo de horarios y precios desde Google | No usarlo (nunca para alimentar el catálogo) |
| R14 | Sobreingeniería por perseguir precisión o cobertura completa | Esfuerzo en reservas, disponibilidad, precios en vivo o catálogo exhaustivo, fuera del alcance | Aplicar [PROYECTO.md §4](../PROYECTO.md#4-alcance-del-mvp) y el enriquecimiento progresivo; justificar cada integración por su aporte a los planes |
| R15 | Rendimiento del motor no medido; Bun ejecuta en un solo hilo | Una generación larga puede bloquear otras solicitudes | Presupuesto de trabajo determinista; medir en F4 antes de fijar límites; sin workers ni colas |
| R16 | Concentración del catálogo en comida (82 % de los recomendables) | Planes casi siempre gastronómicos | Plantillas, intereses y diversidad ([PRODUCTO §3.3](PRODUCTO.md#33-plantillas-y-ranuras-c)); sin cuotas; la proporción se mide como indicador en F4 |
| R17 | Inestabilidad de `record_id` entre ediciones de los proveedores | Referencias antiguas (enlaces compartidos, memoria) que ya no resuelven | Se informa sin sustituir; se evalúa en F8 y el usuario acepta el riesgo antes de publicar compartir; sin promesa de permanencia |
| R18 | Cobertura económica insuficiente | Muchos costos desconocidos en los planes | Presentarlo con honestidad; la decisión de lanzar con la cobertura real es del usuario ([§3](#3-condiciones-de-lanzamiento-y-pendientes)) |
| R19 | Interfaz sin comprobar en dispositivos reales ni con herramientas de accesibilidad | Barreras de uso | Comprobaciones representativas en F6 y F9; no afirmar cumplimiento integral sin ellas |

## 3. Condiciones de lanzamiento y pendientes

Clasificación de lo que no es una decisión cerrada. Las **decisiones aprobadas** están en [PROYECTO.md](../PROYECTO.md), [PRODUCTO.md](PRODUCTO.md) y [ARQUITECTURA.md §8](ARQUITECTURA.md#8-registro-de-decisiones); los **parámetros provisionales**, en [PRODUCTO §5](PRODUCTO.md#5-parámetros-provisionales-y-pendientes); las **tareas de implementación**, en las [fases](#1-fases-de-implementación-del-mvp). Ningún elemento de esta sección está resuelto salvo que se indique.

### 3.1 Condiciones de lanzamiento público y pendientes conservados

«Bloquea» indica qué impide: *lanzamiento* (deben quedar resueltos antes de abrir al público), *publicar compartir* (antes de publicar esa funcionalidad), *depende* (según otra decisión) o *nada* (pendiente no bloqueante, se atiende cuando corresponda). Ninguno impide empezar la implementación. Esta sección solo clasifica: **no se resuelven aquí mediante implementación, adquisición ni enriquecimiento de datos**.

| Pendiente | Situación | Bloquea | Fase |
|---|---|---|---|
| Revisión legal de la utilización de los catálogos (principal y OSM/ODbL), del aviso de privacidad, los términos y las atribuciones | Sin realizar; mientras tanto los catálogos permanecen separados y no se cruzan | Lanzamiento | F9 (usuario) |
| Cobertura económica insuficiente (7 precios en 4 museos, 0 referencias gastronómicas) | Casi todo costo es *Desconocido* y se presenta como tal | Lanzamiento: requiere la revisión económica de F9 y una **decisión expresa** del usuario antes de abrir al público | F9; el enriquecimiento no se retoma sin una necesidad concreta |
| Evaluación de referencias económicas respaldadas (gastronomía) | Estructura sin entradas; la [exploración del 2026-12-07](PROPUESTA-ECONOMIA.md#6-resultados-por-subcategoría) no halló evidencia suficiente | Depende de la decisión sobre la cobertura económica: solo se reúne evidencia si esa decisión lo exige | F9 (decisión); posterior, solo con necesidad concreta |
| Términos, atribución y continuidad del proveedor de teselas (OpenFreeMap: sin SLA, privacidad, uso comercial) | OpenFreeMap con MapLibre implementado en F6.6.2; sin garantía de continuidad; términos pendientes de revisión legal | Lanzamiento | F9 |
| Compresión HTTP de los recursos cartográficos, política de seguridad de contenido (`connect-src`, workers) y política global de `Referer` | El servidor de Node no comprime (≈ 1.7 MB sin comprimir al abrir un mapa); sin CSP; `Referer` omitido solo en las solicitudes cartográficas | Lanzamiento | F9 |
| Estabilidad de `record_id` entre ediciones de los proveedores (Overture y DENUE sin medir) | Sin garantía; afecta a enlaces y memoria antiguos. Se exige evaluar el riesgo y que el usuario lo acepte de forma explícita, no garantizar identificadores permanentes ni nueva persistencia | **Publicar compartir** (F8) | F8 (evaluar y documentar), aceptación del usuario antes de publicar |
| Parámetros de calibración ([PRODUCTO §5](PRODUCTO.md#5-parámetros-provisionales-y-pendientes)) | Topes de generación medidos y aprobados en F4; el resto, hipótesis. Se exige una calibración suficiente de los parámetros esenciales, no perfecta ni una optimización exhaustiva | Lanzamiento | Se calibran en F4; confirmación en F9 |
| Límites funcionales y técnicos (personas, presupuesto, tiempo, horizonte, candidatos, reintentos, combinaciones, generaciones, memoria, cuerpo de solicitud, longitud del enlace) | Aprobados los topes de generación y memoria (F4) y los de entrada de `generar` (F5: personas, presupuesto, tiempo, horizonte y radios); pendientes la longitud del enlace y la validación con tráfico real | Lanzamiento: límites necesarios definidos y validados | F4 y F5 con mediciones; validación en F9 |
| Comprobaciones de producción: imagen de Docker real y Linux, hosting, TLS (la geolocalización exige HTTPS), endpoint de salud, rol de PostgreSQL de solo lectura, revisión de registros del servidor y del proxy, que no se creen sesiones, respaldos con una restauración probada | Imagen Linux comprobada en F1 con Docker Desktop (sin sesiones); falta todo lo del entorno de producción | Lanzamiento | F9 |
| Compatibilidad y pruebas pendientes de interfaz: navegadores y dispositivos de usuarios finales, WCAG 2.2 AA, Tailwind y MapLibre con la combinación elegida, peso del paquete cliente | Tailwind comprobado en F1; MapLibre solo en Chromium (F6.6.2); lo demás sin comprobar | Lanzamiento | F6 y F9 |
| Protección mínima contra abuso (límite de frecuencia; el límite de concurrencia no la sustituye) | Sin definir; preferible la del despliegue | Lanzamiento | F9 |
| Limitación de tipos en archivos `.astro` (`tsc` no los comprueba; `astro check` es incompatible con TypeScript 7.0.2) | Registrada en [ARQUITECTURA §2.3](ARQUITECTURA.md#23-limitación-conocida-tipos-en-archivos-astro-c); se reevalúa cuando existan herramientas estables compatibles | Nada (pendiente **no bloqueante**) | Todas (los `.astro` se mantienen delgados) |
| Pruebas con usuarios reales de la zona (criterio heredado del roadmap anterior) | Sin realizar | Lanzamiento | F9 |
| Costo mensual de hosting dentro del presupuesto aprobado (criterio heredado del roadmap anterior) | Sin presupuesto definido | Lanzamiento | F9 (usuario) |
| Tarea programada y actualización de datos (fase 6 del enriquecimiento) | Pendiente; la actualización es manual. Si se programa, debe evitar ejecuciones simultáneas | Nada | Se evalúa en F9 si hace falta |

### 3.2 Definiciones por cerrar durante la implementación

No bloquean el inicio; se proponen en la fase indicada y requieren aprobación del usuario.

| Definición | Fase |
|---|---|
| ~~Qué lugares sirven como puntos de referencia en la búsqueda manual~~ Resuelta en F2 ([PRODUCTO §2.1](PRODUCTO.md#21-generar-planes-flujo-principal-c)) | F2 |
| ~~Lista cerrada de «Sin costo previsto» y su criterio por fuente~~ Resuelta en F3: solo OSM ([PRODUCTO §3.5](PRODUCTO.md#35-economía)) | F3 |
| ~~Fórmula de certeza~~ Resuelta en F4: proporción de costos y horarios desconocidos ([PRODUCTO §3.4](PRODUCTO.md#34-selección-y-orden-de-candidatos)); sustituye al conteo definido en F3 | F3 y F4 |
| ~~Cobertura de intereses entre planes~~ Resuelta en F4: entra en el orden de la tanda ([PRODUCTO §3.4](PRODUCTO.md#34-selección-y-orden-de-candidatos)) | F4 |
| Tarifas por edad y composición con datos reales (reglas implementadas; 7 observaciones no permiten calibrarlas) | F9 |
| Duplicados físicos entre catálogos (no se crea un mecanismo de coincidencias; se mantiene la separación por licencia) | F4 |
| Calibrar duraciones, franjas y límite de espera (provisionales desde F3); decidir si hace falta un límite de madrugada. El caso del parque que encabezaba a las 23:30 quedó resuelto con el orden nocturno ([CALIBRACION-F4 §6](CALIBRACION-F4.md#6-orden-nocturno-c)). Topes de búsqueda medidos y aprobados ([§2](CALIBRACION-F4.md#2-matriz-y-topes)) | F4 |
| ~~Omitir opcionales ante `tiempo_excedido` o actividades acortadas por el tiempo máximo~~ Resuelta en F4: se omiten antes de acortar | F4 |
| ~~Cuándo incluir una opcional~~ Resuelta en F4: interés nuevo, o cercanía y sorteo ([PRODUCTO §3.7](PRODUCTO.md#37-combinación-diversidad-memoria-y-alternativas), [CALIBRACION-F4 §4](CALIBRACION-F4.md#4-opcionales-c)) | F4 |
| Si una tanda puede mostrar planes de ambos catálogos, sin mezclarlos dentro de un plan ([PRODUCTO §3.4](PRODUCTO.md#34-selección-y-orden-de-candidatos)); la revisión legal sigue pendiente. **Provisional:** puede. Ejemplo real (Tampico, 12:00; ocurre con 14 de 20 semillas): «Ancla → Plaza Hijas de Tampico» (OSM), compras en Plaza San Pedro (principal) y Cinépolis Altama (principal) | F4 |
| Redondeo de coordenadas (**no aprobado**) y umbral de «pocas actividades cerca» | F5 y F9 |
| Redacción de las etiquetas de confianza | F6 |
| Tratamiento visual de experiencias que pierden vigencia y de la restauración | F6 y F7 |
| Zona metropolitana completa (más allá de los tres municipios) | Posterior |

### 3.3 Decisiones que corresponden al usuario

| Decisión | Necesaria antes de |
|---|---|
| Presupuesto mensual máximo para servicios de pago | Cualquier contratación |
| Hosting y PostgreSQL de producción | F9 (preferible conocerlos antes para la F1) |
| Decisión expresa sobre la cobertura económica (lanzar con la real o ampliarla) | F9 |
| Aceptación explícita del riesgo de estabilidad de `record_id` | Publicar la función de compartir (F8) |
| Revisión legal de privacidad, términos, atribuciones y catálogos | F9 |
| Claves de API del proveedor de teselas: no hacen falta con OpenFreeMap; solo si se cambiara a uno que las exija | F9 |
| Captura manual de referencias económicas, si se retoma el enriquecimiento | Solo si se retoma |
| Decisión de lanzar con la cobertura económica real | F9 |

Resueltas en la planificación del 2026-12-06 y retiradas de la lista anterior: proveedor de rutas e IA (**fuera del MVP inicial**); retención y eliminación de planes compartidos (**no se almacenan**, enlaces autocontenidos); identidad visual (**dirección aprobada**, [DESIGN.md](DESIGN.md)); cantidad de alternativas, mecanismo de sustitución y precio desconocido con presupuesto ([PRODUCTO §3](PRODUCTO.md#3-reglas-de-negocio)); diseño del almacenamiento de precios, horarios y eventos (fases 3 a 5 del enriquecimiento).

### 3.4 Funcionalidades pospuestas o fuera del alcance inicial [X]

Eventos y cartelera independiente; IA; proveedores externos de rutas; autenticación y cuentas; PWA (opcional); agenda; tabla `shared_plans` y cualquier persistencia de planes; ampliación de cobertura y correcciones de calidad ([§0.3](#03-pendientes-del-enriquecimiento)); script de revisión de coincidencias, registro de cambios por importador y sincronización incremental. No se retoman solo para completar el roadmap.

## 4. Inconsistencias detectadas en PROYECTO.md

| # | Punto | Resolución |
|---|---|---|
| I1 | «Conservar actividades favoritas» vs «favoritos» excluido | **Resuelta:** «bloquear actividad» |
| I2 | IA desde el MVP vs «planes sin IA si no está configurada» | **Sustituida (2026-12-06):** la IA queda fuera del MVP inicial; el motor funciona de forma independiente |
| I3 | Eventos locales desde el MVP vs prohibición de extraer redes sociales | **Sustituida (2026-12-06):** los eventos quedan fuera del MVP inicial (0 eventos y sin fuente autorizada); se mantienen como complemento si se retoman (R2) |
| I4 | Mantenimiento interno sin panel administrativo | **Resuelta:** archivos versionados como auxiliar; operación principal automatizada |
| I5 | Eventos cada 1–3 h | **Resuelta:** una vez al día inicialmente |
| I6 | Verificar documentación de proveedores en la primera tarea | **Resuelta:** fue el paso 1 de la fase 0 anterior |
| I7 | `cities` con zona horaria | **Resuelta:** constante `America/Monterrey` |
| I8 | Nombres `hangout-app` / «¿Qué hacer?» / `que-hacer/` | **Resuelta:** técnico `hangout-app`; producto «Plan B» desde el 2026-12-05 (antes, provisional «¿Qué hacer?») |
| I9 | Precio sin estimación «excluido del generador y visible en agenda» vs. estrategia híbrida y agenda pospuesta | **Resuelta (2026-12-05) y actualizada (2026-12-06):** desconocido identificado y nunca gratuito; con presupuesto positivo la compatibilidad es *incierta* con aviso ([PRODUCTO §3.5](PRODUCTO.md#35-economía)) |
| I10 | Vitest en PROYECTO.md, README y fase 1 vs. `bun:test` aprobado | **Resuelta (2026-12-05):** `bun:test`; Vitest solo con necesidad concreta |
| I11 | Regenerar, bloquear, sustituir y compartir «dentro del MVP» vs. entrega por etapas | **Resuelta (2026-12-06):** primera versión funcional (F6) y MVP público (F7 y F8) |
| I12 | `shared_plans` como snapshot en el modelo preliminar | **Sustituida (2026-12-06):** enlaces autocontenidos y firmados, sin persistencia ni tablas ([ARQUITECTURA §5.3](ARQUITECTURA.md#53-enlaces-compartidos-mvp-público)) |
| I13 | Servicio de rutas para candidatos relevantes y modo de traslado supuesto | **Sustituida (2026-12-06):** Haversine y reservas orientativas de traslado; sin proveedor de rutas |
| I14 | PWA básica dentro del MVP | **Sustituida (2026-12-06):** PWA opcional y pospuesta |

## 5. Auditoría de alcance (2026-12-05)

Revisión del código y la configuración frente a la [definición de Plan B](../PROYECTO.md#2-definición-del-producto). No se encontró código de reservaciones, pagos, boletos, disponibilidad, tiempo real ni cuentas. Hallazgos y decisiones del usuario:

| # | Tipo | Hallazgo | Acción |
|---|---|---|---|
| B1 | Útil pero prematuro (documental) | Proyección de costos hasta 50,000 generaciones/mes y uso de IA con búsqueda web como hipótesis central de automatización ([VIABILIDAD.md §5–§6](VIABILIDAD.md#5-proyección-de-costos-mensuales-usd)) | **Decidido:** se conservan como referencias de investigación, no como requisitos obligatorios del MVP |
| F1 | PostgreSQL | El esquema no guarda horario publicado (`horario_fuente`), estado operativo de Overture (`operating_status`, base para cierres conocidos), `fee`/`charge` de OSM ni la categoría original; están en `data/normalized/` pero la consolidación no los conserva. Impacto actual bajo: 2 lugares OSM con `opening_hours`, ninguno con `fee`/`charge`, 16 de Overture con `operating_status = open` y ninguno cerrado | **Pospuesto:** se evalúa en la fase 3 del enriquecimiento ([§0.2](#02-plan-de-implementación-del-enriquecimiento)); entonces evaluar estos campos junto con las nuevas necesidades de almacenamiento (conservarlos en la consolidación, migración nueva y reconstrucción con `db:import -- --reconstruir`, previa autorización) |
| D1 | Comentario desfasado | `scripts/normalizar/catalogo.ts:223` dice que los eventos del SIC «alimentan la agenda» (pospuesta) | **Decidido:** no se modifica; inocuo |
