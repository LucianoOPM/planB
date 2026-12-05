# Roadmap

Base: [PROYECTO.md §13](../PROYECTO.md#13-roadmap-por-fases). Se trabaja una fase a la vez; cada fase termina con aprobación del usuario y documenta decisiones, supuestos, limitaciones y pasos para reproducirla. No se implementa nada de fases futuras para anticiparse.

## 1. Fases

### Fase 0 — Viabilidad de datos

- **Pregunta:** ¿podemos construir y mantener un catálogo regional suficientemente confiable mediante procesos mayoritariamente automatizados?
- **Pasos** (se ejecutan uno a uno, con aprobación entre pasos): 1) revisión documental de fuentes gratuitas y de pago; 2) descarga de los datos base (DENUE, SIC, OSM) en `data/raw/`, verificada y documentada; 3) limpieza, normalización, recorte por municipio y deduplicación; 4) pruebas de Ticketmaster, OpenRouteService y Anthropic (extracción con IA); 5) escenarios de presupuesto, grupo y duración; 6) informe y decisión. La importación a PostgreSQL requiere la base técnica de la fase 1.
- **Entregable:** `docs/VIABILIDAD.md` completo; scripts de investigación pequeños en `research/`.
- **Criterios de salida:**
  - [x] Repositorio git inicializado.
  - [x] Paso 1: revisión documental (2026-12-03); ver [VIABILIDAD.md §3–§8](VIABILIDAD.md#3-resultados-del-paso-1-fichas-por-proveedor).
  - [ ] Ficha por proveedor evaluado (gratuito o de pago) con cobertura, datos, calidad, licencia y almacenamiento, límites, costos, autenticación, alternativas y utilidad para el MVP, citando URL + fecha.
  - [ ] Proyección de costos mensuales para 100 / 1,000 / 5,000 / 10,000 / 50,000 generaciones, separando sincronización, búsqueda, IA y rutas.
  - [ ] Muestra real de la zona metropolitana obtenida con comandos reproducibles.
  - [ ] Métricas contrastadas con los objetivos orientativos de [VIABILIDAD.md](VIABILIDAD.md) (no son condiciones rígidas; sin datos inventados ni planes inválidos para cumplirlos).
  - [ ] Escenarios evaluados: $0/$200/$500/$1,000/$2,000 × 1/2/4 personas × 2 h/5 h/sin límite.
  - [ ] Ambos usos de IA evaluados (recopilación con búsqueda web y combinación de planes) con costo y calidad medidos.
  - [ ] Proporción de mantenimiento automatizado vs. manual estimada; lo manual solo como auxiliar.
  - [ ] Hipótesis confirmadas o descartadas con evidencia; decisión de proveedores aprobada por el usuario.
  - [ ] Sin código de aplicación, esquema de BD ni UI.

### Fase 1 — Base técnica

- **Depende de:** fase 0 viable o viable reducida.
- **Entregable:** Astro (modo servidor, adaptador verificado), React, Tailwind, TypeScript estricto, Drizzle + PostgreSQL en Docker Compose, Vitest, `.env.example`.
- **Estado (2026-12-05):** completada la parte de datos: PostgreSQL 19 en Docker Compose, Drizzle 1.0 RC, migraciones, `bun:test` y `tsc`. Pendiente: Astro, React, Tailwind, `dev` y `build`.
- **Criterios de salida:**
  - [ ] `bun install`, `bun run db:up`, `bun run db:migrate`, `bun run dev`, `bun run test` y `bun run build` funcionan desde un clon limpio siguiendo solo el README.
  - [x] Versiones de dependencias verificadas como compatibles entre sí y registradas en `package.json`.
  - [x] Una migración inicial mínima aplicada (solo lo que use la fase 2; nada especulativo).
  - [x] `.env.example` sin secretos; ninguna clave privada con prefijo público.
  - [ ] Página de inicio placeholder servida; prueba Vitest de ejemplo pasando.
  - [ ] README y AGENTS.md actualizados con comandos reales.

### Fase 2 — Catálogo

- **Depende de:** fase 1; fuentes aprobadas en fase 0.
- **Entregable:** esquema de catálogo, importadores por fuente aprobada, normalización, deduplicación, precios y eventos; datos de prueba separados.
- **Estado (2026-12-05):** completados esquema, normalización, deduplicación, consolidación e importación del catálogo de lugares (14,405 principales + 361 OSM). Pendientes: precios, horarios y eventos (estrategia por definir). Pospuestos por decisión del usuario hasta que haya una necesidad concreta del MVP: script de revisión de coincidencias, registro de cambios por importador y sincronización incremental de proveedores.
- **Criterios de salida:**
  - [x] AC-12: ejecutar dos veces un importador no duplica registros ni borra el catálogo si la fuente falla.
  - [ ] Cada importador registra altas, cambios, errores y descartes.
  - [ ] Solo municipios soportados y categorías conservadas según [PRODUCTO.md §3.2](PRODUCTO.md#32-clasificación-del-catálogo-y-criterios-de-selección); categoría original, categoría normalizada, intereses y estado de uso en cada lugar; procedencia y fecha de comprobación en cada registro.
  - [ ] Coincidencias ambiguas no se fusionan automáticamente; existe un script para revisarlas.
  - [ ] Precios con unidad, mínimo/máximo, fuente, fecha y confianza; sin precios ficticios en el catálogo productivo.
  - [x] Fixtures sintéticos solo en `tests/`, identificados como tales.
  - [x] Atribuciones requeridas registradas en `data_sources`.

### Fase 3 — Motor

- **Depende de:** fase 2.
- **Entregable:** motor ejecutable por función/CLI; integración de rutas e IA con fallback.
- **Criterios de salida:**
  - [ ] Pruebas unitarias para AC-01 a AC-11 y AC-15 a AC-19 pasando.
  - [ ] Para los escenarios de fase 0, el CLI produce planes válidos o explica por qué no hay.
  - [ ] Con IA y rutas desactivadas, el motor entrega resultados (AC-11).
  - [ ] Salida de IA validada con Zod; IDs inexistentes descartados; límites de tokens, tiempo y gasto configurados.
  - [ ] Tiempo de generación medido con el catálogo real y límites de candidatos documentados.
  - [ ] Límites de entrada definidos y validados en servidor.

### Fase 4 — Web pública

- **Depende de:** fase 3.
- **Entregable:** formulario mobile-first, resultados, detalle, agenda, mapa, PWA básica.
- **Criterios de salida:**
  - [ ] Flujo completo validado manualmente en un móvil real con y sin permiso de ubicación (AC-13).
  - [ ] Agenda filtrable y «planear alrededor de este evento» operativo.
  - [ ] Estados vacío, error, cargando y sin resultados implementados según [DESIGN.md](DESIGN.md).
  - [ ] Avisos de estimación, transporte excluido, disponibilidad y atribución visibles.
  - [ ] PWA instalable; el service worker no sirve precios, horarios ni eventos desde caché como vigentes.
  - [ ] Revisión de accesibilidad de [DESIGN.md §5](DESIGN.md#5-accesibilidad) superada.

### Fase 5 — Interacción

- **Depende de:** fase 4; política de retención de planes compartidos decidida.
- **Entregable:** regenerar, bloquear, reemplazar, compartir.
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
| R1 | No hay precios en fuentes abiertas (H1, H2) | El generador presupuestado, núcleo del producto, queda sin datos | Medir en fase 0; captura manual con evidencia; reducir categorías |
| R2 | Eventos locales solo en redes sociales (H4) | Agenda pobre; la promesa «eventos desde el MVP» no se cumple | Captura manual sostenible vía scripts/CSV; acuerdos con recintos |
| R3 | Dependencia de captura manual | Carga operativa alta; contradice el objetivo de operación automatizada | Priorizar datos abiertos, APIs, carteleras autorizadas e IA con extracción; archivos versionados solo como auxiliar |
| R11 | Extracción con IA imprecisa o con fuentes no verificables | Datos falsos en el catálogo | Exigir URL y fecha por dato; validar con Zod; descartar lo no verificable; medir precisión en fase 0 |
| R4 | Transporte público sin estimación (H5) | Opción `transit` casi siempre «sin estimación» | Mostrarlo honestamente; valorar ocultar la opción si no aporta |
| R5 | Términos que impiden persistir datos (p. ej. Google Places) | Choca con `shared_plans` como snapshot y con el catálogo | Integrar solo fuentes que permitan persistir; snapshot con IDs propios |
| R6 | Costo y abuso de IA y rutas en solicitudes públicas | Facturas inesperadas | Límites de frecuencia, tokens y gasto; IA opcional; caché de rutas entre puntos del catálogo si los términos lo permiten |
| R7 | Licencia ODbL de OSM sobre la base derivada | Obligaciones de compartir la base derivada | Usar OSM solo como capa horizontal (tipos de elemento que no vienen de otra fuente) y sin cruzarlo con DENUE; ver [VIABILIDAD.md §3.1](VIABILIDAD.md#openstreetmap) |
| R12 | Términos de Ticketmaster prohíben obtener ingresos del uso de la API | Conflicto con una monetización futura | Revisión legal antes de monetizar; aislar la fuente para poder retirarla |
| R13 | Google Places no permite almacenar contenido | Sin catálogo de horarios y precios desde Google; costo alto en vivo | No usarlo de inicio; priorizar extracción con IA en sitios oficiales |
| R8 | Datos obsoletos (eventos reprogramados, cierres) | Recomendaciones erróneas | Fecha de última comprobación visible; expiración por fecha |
| R9 | Limitador de frecuencia en memoria | Inútil con varias instancias | Una instancia en el MVP o limitador de la plataforma |
| R10 | Privacidad de geolocalización | Incumplimiento legal | No persistir coordenadas; revisión legal antes de fase 6 |

## 3. Decisiones pendientes

| Decisión | Necesaria antes de | Quién |
|---|---|---|
| Qué claves de API obtener (tras el paso 1) | Paso 2 de fase 0 | Usuario, con la recomendación del paso 1 |
| Presupuesto mensual máximo para servicios de pago | Paso 2 de fase 0 | Usuario |
| Quién hace la captura manual de referencia de fase 0 | Paso 3 de fase 0 | Usuario |
| Proveedor de rutas, teselas e IA | Final de fase 0 | Propuesta del agente, aprobación del usuario |
| Hosting y PostgreSQL de producción | Fase 6 (preferible antes de fase 3 por costos) | Usuario |
| Límites de entrada y horizonte de agenda | Fase 3 | Agente propone |
| Retención y eliminación de planes compartidos | Fase 5 | Usuario |
| Nombre comercial definitivo e identidad visual (técnico: `hangout-app`; provisional: «¿Qué hacer?») | Fase 4 | Usuario |
| Revisión legal de privacidad, términos y atribuciones | Fase 6 | Usuario |

## 4. Inconsistencias detectadas en PROYECTO.md

| # | Punto | Resolución |
|---|---|---|
| I1 | «Conservar actividades favoritas» vs «favoritos» excluido | **Resuelta:** «bloquear actividad» |
| I2 | IA desde el MVP vs «planes sin IA si no está configurada» | **Resuelta:** IA desde el MVP como complemento; el fallback sin IA se mantiene como degradación ante fallos |
| I3 | Eventos locales desde el MVP vs prohibición de extraer redes sociales | Abierta: medir en fase 0 (R2) |
| I4 | Mantenimiento interno sin panel administrativo | **Resuelta:** archivos versionados como auxiliar; operación principal automatizada |
| I5 | Eventos cada 1–3 h | **Resuelta:** una vez al día inicialmente |
| I6 | Verificar documentación de proveedores en la primera tarea | **Resuelta:** es el paso 1 de la fase 0 |
| I7 | `cities` con zona horaria | **Resuelta:** constante `America/Monterrey` |
| I8 | Nombres `hangout-app` / «¿Qué hacer?» / `que-hacer/` | **Resuelta:** técnico `hangout-app`, producto provisional «¿Qué hacer?» |
