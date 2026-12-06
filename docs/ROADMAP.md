# Roadmap

Base: [PROYECTO.md §13](../PROYECTO.md#13-roadmap-por-fases). Se trabaja una fase a la vez; cada fase termina con aprobación del usuario y documenta decisiones, supuestos, limitaciones y pasos para reproducirla. No se implementa nada de fases futuras para anticiparse. Las fases se evalúan por su aporte a la [definición del producto](../PROYECTO.md#2-definición-del-producto): planes útiles con alternativas, no catálogo exhaustivo.

## 0. Estado actual (2026-12-05)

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

Las fases del enriquecimiento ([§0.2](#02-plan-de-implementación-del-enriquecimiento)) están aprobadas como planificación y se ejecutan una a una, con aprobación entre fases. La base de datos queda lista para comenzar el desarrollo funcional (los pendientes de [§0.3](#03-pendientes-del-enriquecimiento) no lo bloquean). Criterios: [PROYECTO.md §6.2, §6.3, §6.5 y §7](../PROYECTO.md#62-precios); frecuencias: [PROYECTO.md §7.2](../PROYECTO.md#72-actualización).

### 0.1 Decisiones del cierre de la investigación [C]

Aprobadas por el usuario el 2026-12-05 (registro en [ARQUITECTURA.md §8](ARQUITECTURA.md#8-registro-de-decisiones)):

- Primeras fuentes productivas: **All The Places** (horarios de cadenas, CC0) y **SIC** (horarios y costos culturales).
- Sin nueva ronda de scraping masivo; el extractor gastronómico (menús) queda pospuesto.
- Gastronomía: referencias económicas propias por subcategoría, respaldadas por evidencia y mantenidas en configuración versionada. En producción solo se usan referencias validadas; las provisionales, solo en desarrollo y pruebas.
- Precios y horarios desconocidos permitidos: un lugar sin ellos sigue siendo recomendable, con la incertidumbre visible.
- Eventos soportados por el modelo de datos sin exigir un proveedor activo al lanzamiento.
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

Ninguno bloquea el desarrollo funcional de Plan B. El estado de cada uno, con su fase del [§0.2](#02-plan-de-implementación-del-enriquecimiento):

- **Eventos** (fases 3 y 4): incorporar una fuente autorizada y su importador (la tabla `events` existe vacía; el importador solo acepta la ausencia declarada). Cartelera independiente: pospuesta.
- **Referencias económicas** (fase 5): reunir evidencia suficiente para validar las de gastronomía (hoy sin entradas).
- **Cobertura de horarios y precios** (fase 4): hoy 22 recomendables con horario y 4 con precio ([VIABILIDAD.md §14.5](VIABILIDAD.md#145-cobertura-real-postgresql-bun-run-enriquecercobertura)); ampliarla requiere nuevas fuentes autorizadas o muestras.
- **Tarea programada** (fase 6): sigue **pendiente**; la actualización es manual (`enriquecer:obtenido`, `enriquecer:normalizar`, `enriquecer:importar`).
- **Calidad del catálogo**: los hallazgos identificados y no corregidos (p. ej. «mi casa», `osm:node/13821613714`, vivienda particular en el catálogo OSM; duplicados sin fusionar que dejan sucursales ambiguas) siguen pendientes de revisión.
- **Pospuestos antes de esta fase** (solo ante una necesidad concreta del MVP): script de revisión de coincidencias, registro de cambios por importador y sincronización incremental.

## 1. Fases

### Fase 0 — Viabilidad de datos

- **Pregunta:** ¿podemos construir y mantener un catálogo regional suficientemente confiable mediante procesos mayoritariamente automatizados?
- **Pasos** (se ejecutan uno a uno, con aprobación entre pasos): 1) revisión documental de fuentes gratuitas y de pago; 2) descarga de los datos base (DENUE, SIC, OSM) en `data/raw/`, verificada y documentada; 3) limpieza, normalización, recorte por municipio y deduplicación; 4) pruebas de Ticketmaster, OpenRouteService y Anthropic (extracción con IA); 5) escenarios de presupuesto, grupo y duración; 6) informe y decisión. La importación a PostgreSQL requiere la base técnica de la fase 1.
- **Entregable:** `docs/VIABILIDAD.md` completo; scripts de investigación pequeños en `research/`.
- **Criterios de salida:**
  - [x] Repositorio git inicializado.
  - [x] Paso 1: revisión documental (2026-12-03); ver [VIABILIDAD.md §3–§8](VIABILIDAD.md#3-resultados-del-paso-1-fichas-por-proveedor).
  - [ ] Ficha por proveedor evaluado (gratuito o de pago) con cobertura, datos, calidad, licencia y almacenamiento, límites, costos, autenticación, alternativas y utilidad para el MVP, citando URL + fecha. Lugares: hecho; precios, horarios y eventos: fuentes evaluadas en [VIABILIDAD.md §11.1](VIABILIDAD.md#111-fuentes-evaluadas).
  - [ ] Proyección de costos mensuales separando sincronización, búsqueda, IA y rutas. Referencia de investigación, no requisito del MVP (hallazgo B1, [§5](#5-auditoría-de-alcance-2026-12-05)).
  - [x] Muestra real de la zona metropolitana obtenida con comandos reproducibles (lugares: DENUE, SIC, OSM, Overture).
  - [ ] Métricas contrastadas con los objetivos orientativos de [VIABILIDAD.md](VIABILIDAD.md) (no son condiciones rígidas; sin datos inventados ni planes inválidos para cumplirlos). La calidad se juzga por los planes que permiten generar, no por el porcentaje de campos completos.
  - [ ] Escenarios evaluados: $0/$200/$500/$1,000/$2,000 × 1/2/4 personas × 2 h/5 h/sin límite. Requieren el motor: se verifican en la fase 3.
  - [ ] Usos de IA evaluados: combinación de planes (fase 3) y recopilación con búsqueda web solo si la investigación de fuentes la justifica.
  - [ ] Proporción de mantenimiento automatizado vs. manual estimada; lo manual solo como auxiliar.
  - [ ] Hipótesis confirmadas o descartadas con evidencia; decisión de proveedores aprobada por el usuario.
  - Sustituido: «sin código de aplicación, esquema de BD ni UI». El esquema y la importación del catálogo se aprobaron como etapa propia.

### Fase 1 — Base técnica

- **Depende de:** fase 0 viable o viable reducida.
- **Entregable:** Astro (modo servidor, adaptador verificado), React, Tailwind, TypeScript estricto, Drizzle + PostgreSQL en Docker Compose, `bun:test`, `.env.example`.
- **Estado (2026-12-05):** completada la parte de datos: PostgreSQL 19 en Docker Compose, Drizzle 1.0 RC, migraciones, `bun:test` y `tsc`. Pendiente: Astro, React, Tailwind, `dev` y `build`.
- **Criterios de salida:**
  - [ ] `bun install`, `bun run db:up`, `bun run db:migrate`, `bun run dev`, `bun run test` y `bun run build` funcionan desde un clon limpio siguiendo solo el README.
  - [x] Versiones de dependencias verificadas como compatibles entre sí y registradas en `package.json`.
  - [x] Una migración inicial mínima aplicada (solo lo que use la fase 2; nada especulativo).
  - [x] `.env.example` sin secretos; ninguna clave privada con prefijo público.
  - [ ] Página de inicio placeholder servida.
  - [x] Pruebas con `bun:test` pasando.
  - [ ] README y AGENTS.md actualizados con comandos reales.

### Fase 2 — Catálogo

- **Depende de:** fase 1; fuentes aprobadas en fase 0.
- **Entregable:** esquema de catálogo, importadores por fuente aprobada, normalización, deduplicación; precios, horarios y eventos según la investigación de fuentes; datos de prueba separados.
- **Estado (2026-12-05):** completados esquema, normalización, deduplicación, consolidación e importación del catálogo de lugares (14,342 principales + 357 OSM en PostgreSQL desde la fase 2 del enriquecimiento). Pendientes: precios, horarios y eventos, según el plan de [§0.2](#02-plan-de-implementación-del-enriquecimiento); el catálogo actual ya basta para lugares sin precio ni horario conocidos, que siguen siendo recomendables con incertidumbre. Pospuestos por decisión del usuario hasta que haya una necesidad concreta del MVP: script de revisión de coincidencias, registro de cambios por importador y sincronización incremental de proveedores. No se retoman solo para completar este roadmap.
- **Criterios de salida:**
  - [x] AC-12: ejecutar dos veces un importador no duplica registros ni borra el catálogo si la fuente falla.
  - Pospuesto: cada importador registra altas, cambios, errores y descartes.
  - [ ] Solo municipios soportados y categorías conservadas según [PRODUCTO.md §3.2](PRODUCTO.md#32-clasificación-del-catálogo-y-criterios-de-selección); categoría original, categoría normalizada, intereses y estado de uso en cada lugar; procedencia y fecha de comprobación en cada registro. Parcial: la base no guarda la categoría original (queda en `data/normalized/`) y la fecha de consulta es por fuente (`data_sources`); ver hallazgo F1 ([§5](#5-auditoría-de-alcance-2026-12-05)).
  - [x] Coincidencias ambiguas no se fusionan automáticamente (quedan en `data/consolidated/no_consolidadas.*`).
  - Pospuesto: script para revisar las coincidencias ambiguas.
  - [ ] Precios publicados, estimados o desconocidos claramente distinguidos, con fuente y fecha; desconocido nunca como gratuito; sin precios ficticios. Formato de almacenamiento: tras la investigación.
  - [ ] Horarios solo publicados por una fuente, nunca inventados; cierres conocidos representables.
  - [ ] Eventos con fecha conocida, ubicación identificable, estado (finalizado o cancelado) y fuente; actualización cada 24 h sin tiempo real.
  - [ ] Procedencia, fecha de comprobación y estado vigente/desactualizado/desconocido de precios, horarios y eventos; ante fallos se conserva la última información válida.
  - [x] Fixtures sintéticos solo en `tests/`, identificados como tales.
  - [x] Atribuciones requeridas registradas en `data_sources`.

### Fase 3 — Motor

- **Depende de:** fase 2.
- **Entregable:** motor ejecutable por función/CLI que genera planes con alternativas compatibles por actividad; integración de rutas e IA con fallback.
- **Decisiones de esta fase:** cantidad de alternativas, mecanismo de sustitución y tratamiento del precio desconocido en planes con presupuesto.
- **Criterios de salida:**
  - [ ] Pruebas unitarias para AC-01 a AC-11 y AC-15 a AC-24 pasando.
  - [ ] Para los escenarios de fase 0, el CLI produce planes válidos o explica por qué no hay.
  - [ ] Con IA y rutas desactivadas, el motor entrega resultados (AC-11).
  - [ ] Salida de IA validada con Zod; IDs inexistentes descartados; límites de tokens, tiempo y gasto configurados.
  - [ ] Tiempo de generación medido con el catálogo real y límites de candidatos documentados.
  - [ ] Límites de entrada definidos y validados en servidor.

### Fase 4 — Web pública

- **Depende de:** fase 3.
- **Entregable:** formulario mobile-first, resultados con alternativas, detalle, mapa, PWA básica. Agenda independiente: pospuesta.
- **Criterios de salida:**
  - [ ] Flujo completo validado manualmente en un móvil real con y sin permiso de ubicación (AC-13).
  - [ ] Estados vacío, error, cargando y sin resultados implementados según [DESIGN.md](DESIGN.md).
  - [ ] Avisos visibles: precio publicado/estimado/desconocido, horario no confirmado, transporte excluido, recomendación sin garantía de disponibilidad y atribución.
  - [ ] PWA instalable; el service worker no sirve precios, horarios ni eventos desde caché como vigentes.
  - [ ] Revisión de accesibilidad de [DESIGN.md §5](DESIGN.md#5-accesibilidad) superada.

### Fase 5 — Interacción

- **Depende de:** fase 4; política de retención de planes compartidos decidida.
- **Entregable:** regenerar, bloquear, reemplazar, compartir, según el mecanismo de sustitución definido en la fase 3.
- **Criterios de salida:**
  - [ ] AC-09, AC-10, AC-14 y AC-16 verificados extremo a extremo.
  - [ ] «Generar más» excluye combinaciones ya mostradas.
  - [ ] Enlaces con ID aleatorio no secuencial, sin origen, con fecha de generación y aviso de cambios.
  - [ ] Límites de frecuencia y tamaño en Actions públicas.

### Fase 6 — Lanzamiento regional

- **Depende de:** fase 5; revisión legal.
- **Criterios de salida:**
  - [ ] Pruebas con usuarios reales de la zona y hallazgos documentados.
  - [ ] Costo mensual de proveedores medido y dentro del presupuesto aprobado.
  - [ ] Aviso de privacidad y términos revisados legalmente; atribuciones visibles.
  - [ ] HTTPS, respaldos de PostgreSQL probados con una restauración, importaciones programadas sin solapamiento.
  - [ ] Registro de errores sin datos personales innecesarios.

## 2. Riesgos

| # | Riesgo | Impacto | Mitigación |
|---|---|---|---|
| R1 | No hay precios en fuentes abiertas (H1, H2) | Menos precisión al ajustar planes al presupuesto | Estrategia híbrida: publicados donde existan, rangos por establecimiento o categoría con evidencia, desconocido identificado (nunca gratuito); captura manual auxiliar |
| R2 | Eventos locales solo en redes sociales (H4) | Menos variedad en los planes (los eventos son complementarios, no obligatorios) | Fuentes estructuradas primero; scraping ligero de fuentes oficiales con reutilización permitida; captura manual sostenible vía scripts/CSV como auxiliar. Sin convenios comerciales ni contacto con recintos (decisión del 2026-12-05) |
| R3 | Dependencia de captura manual | Carga operativa alta; contradice el objetivo de operación automatizada | Priorizar datos abiertos, APIs, carteleras autorizadas e IA con extracción; archivos versionados solo como auxiliar |
| R11 | Extracción con IA imprecisa o con fuentes no verificables | Datos falsos en el catálogo | Exigir URL y fecha por dato; validar con Zod; descartar lo no verificable; medir precisión en fase 0 |
| R4 | Transporte público sin estimación (H5) | Opción `transit` casi siempre «sin estimación» | Mostrarlo honestamente; valorar ocultar la opción si no aporta |
| R5 | Términos que impiden persistir datos (p. ej. Google Places) | Choca con `shared_plans` como snapshot y con el catálogo | Integrar solo fuentes que permitan persistir; snapshot con IDs propios |
| R6 | Costo y abuso de IA y rutas en solicitudes públicas | Facturas inesperadas | Límites de frecuencia, tokens y gasto; IA opcional; caché de rutas entre puntos del catálogo si los términos lo permiten |
| R7 | Licencia ODbL de OSM sobre la base derivada | Obligaciones de compartir la base derivada | Usar OSM solo como capa horizontal (tipos de elemento que no vienen de otra fuente) y sin cruzarlo con DENUE; ver [VIABILIDAD.md §3.1](VIABILIDAD.md#openstreetmap) |
| R12 | Términos de Ticketmaster prohíben obtener ingresos del uso de la API | Conflicto con una monetización futura | Revisión legal antes de monetizar; aislar la fuente para poder retirarla |
| R13 | Google Places no permite almacenar contenido | Sin catálogo de horarios y precios desde Google; costo alto en vivo | No usarlo de inicio; priorizar fuentes estructuradas y sitios oficiales; IA de extracción solo si se justifica |
| R8 | Datos obsoletos (eventos reprogramados, cierres) | Recomendaciones erróneas | Recomendaciones sin garantía y alternativas compatibles; fecha de última comprobación visible; expiración por fecha. No justifica monitoreo en tiempo real |
| R14 | Sobreingeniería por perseguir precisión o cobertura completa | Esfuerzo en reservas, disponibilidad, precios en vivo o catálogo exhaustivo, fuera del alcance | Aplicar [PROYECTO.md §4](../PROYECTO.md#4-alcance-del-mvp) y el enriquecimiento progresivo; justificar cada integración por su aporte a los planes |
| R9 | Limitador de frecuencia en memoria | Inútil con varias instancias | Una instancia en el MVP o limitador de la plataforma |
| R10 | Privacidad de geolocalización | Incumplimiento legal | No persistir coordenadas; revisión legal antes de fase 6 |

## 3. Decisiones pendientes

| Decisión | Necesaria antes de | Quién |
|---|---|---|
| Qué claves de API obtener, si alguna | Pruebas con claves de esa investigación | Usuario, con la recomendación del agente |
| Presupuesto mensual máximo para servicios de pago | Antes de cualquier contratación | Usuario |
| Quién hace la captura manual de referencia, si se necesita | Investigación de precios y horarios | Usuario |
| Diseño del almacenamiento de precios, horarios y eventos (fuentes y frecuencias ya aprobadas, [§0.1](#01-decisiones-del-cierre-de-la-investigación-c)) | Fases 2–3 del enriquecimiento | Propuesta del agente, aprobación del usuario |
| Rangos concretos de las referencias gastronómicas y su validación | Fase 5 del enriquecimiento | Propuesta del agente con evidencia, aprobación del usuario |
| Cantidad de alternativas, mecanismo de sustitución y precio desconocido en planes con presupuesto | Fase 3 | Propuesta del agente, aprobación del usuario |
| Proveedor de rutas, teselas e IA | Final de fase 0 | Propuesta del agente, aprobación del usuario |
| Hosting y PostgreSQL de producción | Fase 6 (preferible antes de fase 3 por costos) | Usuario |
| Límites de entrada y horizonte de fechas | Fase 3 | Agente propone |
| Retención y eliminación de planes compartidos | Fase 5 | Usuario |
| Identidad visual (nombre del producto: «Plan B»; técnico: `hangout-app`) | Fase 4 | Usuario |
| Revisión legal de privacidad, términos y atribuciones | Fase 6 | Usuario |

## 4. Inconsistencias detectadas en PROYECTO.md

| # | Punto | Resolución |
|---|---|---|
| I1 | «Conservar actividades favoritas» vs «favoritos» excluido | **Resuelta:** «bloquear actividad» |
| I2 | IA desde el MVP vs «planes sin IA si no está configurada» | **Resuelta:** IA desde el MVP como complemento; el fallback sin IA se mantiene como degradación ante fallos |
| I3 | Eventos locales desde el MVP vs prohibición de extraer redes sociales | **Resuelta (2026-12-05):** los eventos son complementarios, no obligatorios; su cobertura se investiga en la siguiente etapa (R2) |
| I4 | Mantenimiento interno sin panel administrativo | **Resuelta:** archivos versionados como auxiliar; operación principal automatizada |
| I5 | Eventos cada 1–3 h | **Resuelta:** una vez al día inicialmente |
| I6 | Verificar documentación de proveedores en la primera tarea | **Resuelta:** es el paso 1 de la fase 0 |
| I7 | `cities` con zona horaria | **Resuelta:** constante `America/Monterrey` |
| I8 | Nombres `hangout-app` / «¿Qué hacer?» / `que-hacer/` | **Resuelta:** técnico `hangout-app`; producto «Plan B» desde el 2026-12-05 (antes, provisional «¿Qué hacer?») |
| I9 | Precio sin estimación «excluido del generador y visible en agenda» vs. estrategia híbrida y agenda pospuesta | **Resuelta (2026-12-05):** desconocido identificado y nunca gratuito; su tratamiento en planes con presupuesto se decide en la fase 3 |
| I10 | Vitest en PROYECTO.md, README y fase 1 vs. `bun:test` aprobado | **Resuelta (2026-12-05):** `bun:test`; Vitest solo con necesidad concreta |

## 5. Auditoría de alcance (2026-12-05)

Revisión del código y la configuración frente a la [definición de Plan B](../PROYECTO.md#2-definición-del-producto). No se encontró código de reservaciones, pagos, boletos, disponibilidad, tiempo real ni cuentas. Hallazgos y decisiones del usuario:

| # | Tipo | Hallazgo | Acción |
|---|---|---|---|
| B1 | Útil pero prematuro (documental) | Proyección de costos hasta 50,000 generaciones/mes y uso de IA con búsqueda web como hipótesis central de automatización ([VIABILIDAD.md §5–§6](VIABILIDAD.md#5-proyección-de-costos-mensuales-usd)) | **Decidido:** se conservan como referencias de investigación, no como requisitos obligatorios del MVP |
| F1 | PostgreSQL | El esquema no guarda horario publicado (`horario_fuente`), estado operativo de Overture (`operating_status`, base para cierres conocidos), `fee`/`charge` de OSM ni la categoría original; están en `data/normalized/` pero la consolidación no los conserva. Impacto actual bajo: 2 lugares OSM con `opening_hours`, ninguno con `fee`/`charge`, 16 de Overture con `operating_status = open` y ninguno cerrado | **Pospuesto:** se evalúa en la fase 3 del enriquecimiento ([§0.2](#02-plan-de-implementación-del-enriquecimiento)); entonces evaluar estos campos junto con las nuevas necesidades de almacenamiento (conservarlos en la consolidación, migración nueva y reconstrucción con `db:import -- --reconstruir`, previa autorización) |
| D1 | Comentario desfasado | `scripts/normalizar/catalogo.ts:223` dice que los eventos del SIC «alimentan la agenda» (pospuesta) | **Decidido:** no se modifica; inocuo |
