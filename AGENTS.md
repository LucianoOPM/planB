# Instrucciones para agentes

## Fuentes de verdad

1. [PROYECTO.md](PROYECTO.md): decisiones, alcance y restricciones. Manda sobre todo lo demás. Su [§2](PROYECTO.md#2-definición-del-producto) es la **definición oficial del producto**: leerla antes de cualquier tarea.
2. [docs/PRODUCTO.md](docs/PRODUCTO.md): reglas de negocio y criterios de aceptación (AC-xx).
3. [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md): diseño y registro de decisiones.
4. [docs/ROADMAP.md](docs/ROADMAP.md): estado actual, fases de implementación del MVP, condiciones de lanzamiento, pendientes, riesgos y auditoría de alcance.
5. [docs/DESIGN.md](docs/DESIGN.md) (dirección visual y accesibilidad), [docs/LICENCIAS.md](docs/LICENCIAS.md) y [docs/VIABILIDAD.md](docs/VIABILIDAD.md) (registro histórico de la investigación de fuentes de datos).

## Estado actual

Etapas completadas y aprobadas: preparación de datos (adquisición, normalización, deduplicación y consolidación) y base de datos (PostgreSQL, Drizzle ORM y Kit, esquema relacional de 18 tablas y una vista, 2 migraciones iniciales con datos de referencia, importación del catálogo y validación). **Rediseño relacional del modelo de datos concluido (2026-12-06, hito `milestone/relational-data-ready`)**: el esquema vigente y sus decisiones están en [ARQUITECTURA §3](docs/ARQUITECTURA.md#3-datos). No modificar el esquema ni los scripts existentes salvo necesidad real de una etapa posterior. **La planificación funcional, técnica y visual del MVP está aprobada y consolidada en la documentación (2026-12-06). Las fases F1 (fundaciones), F2 (cobertura geográfica y acceso a datos), F3 (evaluador de planes) y F4 (generación: tandas con las nueve plantillas, memoria, «Generar más», alternativas por parada y [calibración](docs/CALIBRACION-F4.md); topes aprobados) están implementadas.** F5 del [ROADMAP §1](docs/ROADMAP.md#1-fases-de-implementación-del-mvp) está implementada y pendiente de su cierre: Actions `generar`, `alternativas` y `puntosReferencia`, estado del cliente (reducer, historial y hooks). De la F6, el diseño visual, la **F6.1 (contratos de salida), la F6.2 (fundamentos visuales), la F6.3 (ubicación y formulario, en `/`), la F6.4 (resultados y estados generales) y la F6.5 (detalle, alternativas y «Acerca de los datos») están aprobados**; la F6.6 (mapas) (evaluación F6.6.1 e implementación F6.6.2, con MapLibre GL JS y OpenFreeMap en lugar de Leaflet) está aprobada (2026-12-09); la F6.7 no ha comenzado y F6 no está cerrada ([ROADMAP F6](docs/ROADMAP.md#f6-primera-versión-funcional)): una fase a la vez y con aprobación del usuario entre fases. Investigación de precios, horarios y eventos cerrada y aprobada, con sus decisiones en [ROADMAP §0.1](docs/ROADMAP.md#01-decisiones-del-cierre-de-la-investigación-c). Implementación del enriquecimiento en 7 fases aprobadas como planificación ([ROADMAP §0.2](docs/ROADMAP.md#02-plan-de-implementación-del-enriquecimiento)), ejecutadas una a una con aprobación entre fases; fase 1 (calidad del catálogo) cerrada y aprobada; fase 2 (protección de identificadores y asociaciones) cerrada y aprobada; fases 3 (almacenamiento), 4 (integraciones de All The Places y SIC, en forma manual), 5 (solo la estructura de referencias económicas, sin entradas) y 7 cerradas técnicamente, con 42 horarios y 7 precios importados en la base de desarrollo ([VIABILIDAD §14](docs/VIABILIDAD.md#14-fases-3-a-5-almacenamiento-normalización-e-importación-del-enriquecimiento-2026-12-05)). La **fase 6 (tarea programada) sigue pendiente**, y también los eventos, las referencias económicas validadas, la ampliación de cobertura y las correcciones de calidad ([ROADMAP §0.3](docs/ROADMAP.md#03-pendientes-del-enriquecimiento)). Toda tabla que se asocie a un lugar referencia `place_sources.record_id` u `osm_places.record_id`, nunca el id de lugar. Las dos migraciones iniciales ya contienen el enriquecimiento; la tercera, `*_integrity-checks`, solo añade seis `CHECK` de integridad aprobados en la auditoría de la base ([AUDITORIA-BD](docs/AUDITORIA-BD.md), cerrada); no añadir otras sin justificación y aprobación. El esquema se construye solo con migraciones, nunca con `drizzle-kit push`. El importador del enriquecimiento no escribe eventos hasta que exista una fuente autorizada; sus fuentes autorizadas son una constante (`FUENTES_AUTORIZADAS`). Las correcciones de calidad del catálogo van en `scripts/consolidar/excepciones.ts` (por ID de registro, con evidencia), no en `data/`. Los scripts de `research/` deben ser pequeños, independientes y justificados; descargas y resultados experimentales en `research/samples/` (no versionado).

Pospuestos por decisión del usuario (no retomarlos solo para completar el roadmap; solo ante una necesidad concreta del MVP): script de revisión de coincidencias, registro de cambios por importador y sincronización incremental. Cartelera independiente de eventos: pospuesta.

Nombre del producto: **Plan B**. Nombre técnico: `hangout-app`.

No registrar cuentas, generar claves ni activar servicios de pago sin autorización expresa del usuario.

## Alcance del producto

Resumen operativo de [PROYECTO.md §2, §4 y §6](PROYECTO.md#2-definición-del-producto); ante duda, manda `PROYECTO.md`.

- Plan B recomienda planes con alternativas; **no garantiza** apertura, cupo, precio ni disponibilidad. La incertidumbre sobre un lugar no se resuelve con nuevas integraciones o infraestructura.
- No implementar nada de lo excluido en [PROYECTO.md §4](PROYECTO.md#4-alcance-del-mvp): reservaciones, disponibilidad de mesas, aforo o boletos, venta de entradas, accesos, pagos, intermediación comercial, monitoreo en tiempo real, cobertura exhaustiva del catálogo. Ni funcionalidades, ni integraciones, ni tablas, ni infraestructura para ello.
- El catálogo es un recurso para generar planes. No exigir información completa de los lugares: sin precio u horario conocido un lugar sigue siendo recomendable, con la incertidumbre visible. Enriquecimiento progresivo y proporcional a su utilidad.
- Precios: cuatro estados siempre distinguidos y con unidad de cobro: publicado, estimado (con evidencia o referencia validada), gratuito (confirmado o «Sin costo previsto» por una regla cerrada) y desconocido; desconocido nunca es gratuito. Gastronomía: referencias por subcategoría con muestras locales; recreación y cultura: precios publicados. Horarios: opcionales, nunca inventados ni asignados por categoría. Eventos: complementarios, nunca obligatorios, requieren fecha y ubicación y están fuera del MVP inicial ([PRODUCTO §1](docs/PRODUCTO.md#1-alcance-del-mvp)).
- Adquisición: datos abiertos, APIs gratuitas y scraping ligero de fuentes con reutilización permitida; sin convenios ni contacto con establecimientos; procedencia y fecha de comprobación; última información válida ante fallos; nunca scraping durante la generación de planes. Frecuencias: eventos 24 h, precios específicos y horarios 30 días, configurables por fuente ([PROYECTO.md §7](PROYECTO.md#7-datos-estrategia-y-fase-de-viabilidad)).
- Respetar las decisiones aprobadas **[C]**; no convertir propuestas **[P]** ni pendientes **[?]** en decisiones sin aprobación del usuario.
- No reabrir etapas cerradas sin una justificación concreta; no empezar etapas posteriores sin autorización.
- Toda implementación debe justificarse por una necesidad real del producto; preferir la opción más sencilla y proporcional. No eliminar validaciones ni controles de integridad o seguridad en nombre de la simplicidad.

## Comandos

Objetivos de la aplicación en [PROYECTO.md §11](PROYECTO.md#11-desarrollo-y-despliegue); documentar aquí solo comandos reales y probados.

Aplicación (desde la raíz):

- `bun run dev` — servidor de desarrollo (`bun --bun astro dev`; sin `--bun` corre en Node y `bun-sql` falla). Solo aquí existe `/muestra`, la muestra temporal de los componentes compartidos y de los estados de resultados, detalle y alternativas con datos ficticios.
- `bun run build` — compila a `dist/`; no exige variables de entorno.
- `bun run start` — sirve lo compilado en modo producción (`NODE_ENV=production`); `src/config/arranque.ts` (`--preload`) impide arrancar sin `DATABASE_URL` o las variables `PGHOST`, `PGUSER`, `PGPASSWORD` y `PGDATABASE`, o si PostgreSQL no responde a `select 1`.
- `bun scripts/medir/medir.ts` — mide, sin escribir, las consultas de la aplicación, el evaluador y la cobertura sobre el catálogo importado.
- `bun scripts/medir/medir-generacion.ts [matriz|noche|variedad]` — mide, sin escribir, la generación con el catálogo real y compara los topes actuales con topes 10 veces mayores; sin argumento ejecuta todo y tarda varios minutos.
- `bun scripts/medir/medir-carga.ts [--docker] [una|rafagas|sondas|presion|puntos]` — mide por HTTP solicitudes simultáneas a las Actions contra el catálogo real, en sesiones de solo lectura; sin escenarios ejecuta todo (unos 4 min). Usa el servidor compilado (antes, `bun run build`) o, con `--docker`, el servicio `app` (antes, `docker compose build app`), al que deja retirado. Escenarios y requisitos en la cabecera del script.
- `docker compose up -d --build --wait app` — imagen y servicio de la aplicación junto a PostgreSQL, en el puerto 4321.

Base de datos (desde la raíz, en PowerShell o Git Bash; requiere Docker y un `.env` copiado de `.env.example`, por ejemplo `Copy-Item .env.example .env` y cambiar la contraseña). Bun carga `.env` automáticamente:

- `bun install` — instala las dependencias fijadas en `bun.lock`.
- `bun run db:up` / `bun run db:down` — levanta solo PostgreSQL (espera al healthcheck) o detiene todos los servicios de Compose; los datos persisten en el volumen `pgdata`.
- `bun run db:generate` — genera una migración en `drizzle/` a partir de `src/db/schema.ts` (no editar migraciones aplicadas).
- `bun run db:migrate` — aplica las migraciones pendientes (registro en `drizzle.__drizzle_migrations`), incluidos los datos de referencia: sobre una base vacía, `*_init`, `*_seed-reference-data` y `*_integrity-checks`.
- `bunx drizzle-kit studio` — abre Drizzle Studio sobre `DATABASE_URL`.
- `bun run db:import` — carga inicial del catálogo desde `data/consolidated/` en una transacción; rechaza archivos vacíos o incompletos (conteos de `resumen.json`). No es una sincronización: si el catálogo ya tiene datos, se niega salvo con `bun run db:import -- --reconstruir`, que lo reemplaza (inserta o actualiza y borra lo que ya no está) y se bloquea si se perdería una asociación con el catálogo ([ARQUITECTURA §3](docs/ARQUITECTURA.md#identificadores-y-asociaciones-con-el-catálogo-c)). Informa los cambios.
- `bun run db:test:create` — crea una vez la base `hangout_test` (misma instancia) para las pruebas de integración.
- `bun run test` — todas las pruebas; las de PostgreSQL usan `TEST_DATABASE_URL` (nunca la base de desarrollo) y se omiten si no está definida.
- `bun run typecheck` — genera los tipos de Astro (`astro sync`) y comprueba con `tsc`.
- `bunx drizzle-kit generate` — si `src/db/schema.ts` coincide con las migraciones responde «No schema changes» y no escribe nada (comprobación no destructiva; si genera una migración, borrarla). No se usa `push`.
- Las pruebas de integración exigen una base aislada cuyo nombre termine en `_test`; nunca contra `hangout`. La guarda (`tests/fixtures-catalogo.ts`) comprueba la base que Bun SQL usará de verdad y aborta si `PGDATABASE` o `?dbname=` la cambian. Antes de escribir en una base, confirmar cuál es (`bun run enriquecer:importar` la informa y acepta `-- --base=hangout`).

Enriquecimiento (horarios y precios; manual, tres pasos independientes que no forman parte de `db:import`; requisitos y archivos locales en [README «Enriquecimiento»](README.md#enriquecimiento-horarios-y-precios)):

- `bun run enriquecer:obtenido` — escribe `OBTENIDO.json` en las cachés de `research/samples/enriquecimiento/cache/{atp,sic}` con la fecha real de la descarga, tomada de su propio registro; falla si no es única. Nunca genera una fecha nueva al reprocesar.
- `bun run enriquecer:normalizar` — `data/consolidated/`, `data/normalized/osm/` y las cachés → `data/enrichment/` (no versionado, idempotente, no toca PostgreSQL).
- `bun run enriquecer:importar [-- --base=hangout]` — `data/enrichment/` → PostgreSQL: valida y escribe en una transacción, sin borrar nada; idempotente.
- `bun run enriquecer:cobertura` — cobertura real leída de PostgreSQL (observaciones frente a lugares únicos).

Preparación de datos de fase 0 (desde la raíz; requiere los crudos de `data/raw/` y DuckDB CLI con la extensión `spatial`, probado con v2.0.1 y no versionado):

- `DUCKDB_BIN=<ruta a duckdb.exe> bun scripts/normalizar/main.ts` (Git Bash; en PowerShell, `$env:DUCKDB_BIN` antes) — regenera `data/normalized/<fuente>/` (NDJSON, CSV, resumen) y `data/normalized/REPORTE.md`. Idempotente; no modifica `data/raw/`. Sin `DUCKDB_BIN` usa `duckdb` del PATH.
- `bun scripts/normalizar/copiar-municipios.ts` — regenera `src/features/plan/dominio/municipios.json` (polígonos y línea de costa, versionado) desde los intermedios de la normalización.
- `bun scripts/deduplicar/main.ts` — detecta coincidencias a partir de `data/normalized/` y escribe `data/deduplication/` (pares y grupos en NDJSON y CSV, `resumen.json`, `REPORTE.md`). No fusiona ni modifica la entrada; idempotente.
- `bun scripts/consolidar/main.ts` — consolida a partir de `data/normalized/`, `data/deduplication/coincidencias.ndjson` y las excepciones de calidad de `scripts/consolidar/excepciones.ts`, y escribe `data/consolidated/` (catálogo canónico NDJSON y CSV, `excluidos.ndjson`, `correspondencia.ndjson`, `no_consolidadas` NDJSON y CSV, `osm/` independiente, `resumen.json`, `REPORTE.md`). Valida IDs, procedencia, conteos e integridad de la entrada; idempotente.
- `bun test tests/` — pruebas de reglas críticas (normalización, detección de coincidencias y consolidación). Es lo que ejecuta `bun run test`. `bun test` sin ruta añade las 4 pruebas de la normalización experimental de `research/enriquecimiento/` (alcance independiente, fuera del comando oficial).
- `sha256sum -c data/MANIFIESTO.sha256` y `sha256sum -c data/RESPALDOS.sha256` — verifican los datos no versionados y los volcados de PostgreSQL; restauración en [docs/RESPALDOS.md](docs/RESPALDOS.md). Regenerar el manifiesto solo al cerrar un hito que cambie los datos.

Entorno del equipo de desarrollo: Windows, Bun, Node, Docker y Git disponibles. **No hay Python**: no usar scripts `.py`.

## Reglas de trabajo

- Una fase a la vez; terminar con sus criterios de salida y pedir aprobación antes de la siguiente.
- No inventar lugares, eventos, precios, horarios, licencias, cuotas ni resultados de consultas. Si no se ha medido, escribir «pendiente».
- Distinguir siempre decisión confirmada **[C]**, propuesta **[P]** y pendiente **[?]**.
- Registrar decisiones técnicas nuevas en [ARQUITECTURA.md §8](docs/ARQUITECTURA.md#8-registro-de-decisiones).
- Enlazar secciones de `PROYECTO.md` en lugar de copiarlas.

## Requisitos obligatorios de desarrollo

Aplican a todas las etapas, presentes y futuras.

### Versiones y dependencias

- Elegir las versiones oficiales más recientes y suficientemente maduras. Comprobarlas en registros oficiales de paquetes, repositorios oficiales y notas de lanzamiento; la etiqueta `latest` de un registro no equivale necesariamente a la versión oficial más reciente. Si hay varias ramas, seguir la recomendación oficial.
- Verificar la compatibilidad entre tecnologías antes de instalarlas. No usar versiones antiguas solo por conocerlas o por aparecer en ejemplos desactualizados.
- Preferir versiones estables. Una Release Candidate (RC) se puede usar sin pedir autorización si: la publicaron oficialmente sus desarrolladores, tiene documentación oficial actualizada, es compatible con el resto del stack, no tiene problemas conocidos que afecten a lo requerido y aporta beneficios concretos o evita una migración importante a corto plazo. Al elegir una RC, explicar beneficios, riesgos y compatibilidad, y fijar su versión exacta.
- Alpha, beta, canary, nightly y experimentales: solo con autorización expresa.
- Conservar el lockfile de Bun en Git. Imágenes de Docker con etiqueta de versión explícita, nunca `latest`.
- No actualizar dependencias ajenas a la tarea ni añadir dependencias sin una necesidad técnica concreta.

### Documentación oficial y Context7

- Antes de implementar algo que dependa de una tecnología externa (framework, biblioteca, SDK, ORM, runtime, herramienta): identificar la biblioteca en Context7, consultar la documentación de la versión elegida, verificar APIs, métodos, configuraciones y mecanismos recomendados, implementar la solución más sencilla y comprobarla con ejecución real.
- Si Context7 no tiene documentación suficiente o actualizada, o no está disponible, decirlo y usar la documentación oficial, los repositorios, las notas de lanzamiento o las guías de migración. No afirmar haber consultado fuentes a las que no se tuvo acceso.
- No inventar APIs, parámetros, configuraciones, comandos ni patrones de integración, ni asumir que lo válido en una versión anterior sigue siéndolo. No mezclar documentación de versiones distintas.
- Ante un problema: identificar la causa, consultar la documentación oficial, buscar la solución nativa o recomendada, evaluar su compatibilidad e implementar la más sencilla; verificarla. Evitar parches, dependencias o configuraciones experimentales cuando haya una solución oficial adecuada. Si un comportamiento relevante no se puede verificar, informar la incertidumbre.

### Simplicidad

- Soluciones sencillas, mantenibles y reproducibles; preferir funcionalidades nativas de las tecnologías usadas.
- Sin abstracciones prematuras ni patrones de diseño, infraestructura o funcionalidades para escenarios hipotéticos.
- Solo las pruebas necesarias para los comportamientos críticos; sin documentación redundante.
- La consulta de documentación sirve para implementar bien, no para alargar la investigación o la planificación.

### Verificación e informe

- Comprobar con ejecución real siempre que el entorno lo permita; no declarar que algo funciona porque el código parece correcto.
- Al terminar cada tarea relevante, informar brevemente: versiones incorporadas, referencias oficiales consultadas, decisiones que se aparten de lo acordado, pruebas y comprobaciones realmente ejecutadas, limitaciones o incompatibilidades y pendientes.

## Restricciones técnicas

- Stack: Astro (servidor) + React en islas, TypeScript estricto, Bun (desarrollo, pruebas, compilación y producción), Tailwind, PostgreSQL, Drizzle (cliente `bun-sql`), Zod, MapLibre GL JS (mapas), Docker Compose; comunicación cliente-servidor solo con Astro Actions. Versiones, runtime y despliegue en [ARQUITECTURA §2](docs/ARQUITECTURA.md#2-módulos-y-fundaciones). Pruebas con `bun:test` (API compatible con Vitest; aprobado en la fase 0); no añadir Vitest ni Playwright sin necesidad concreta.
- **Mapas** ([ARQUITECTURA §5.4](docs/ARQUITECTURA.md#54-mapa-maplibre-gl-js-6210-y-openfreemap-c)): MapLibre GL JS 6.21.0 con el estilo Liberty de OpenFreeMap en ambos temas; sin Leaflet, claves, servicios de pago, infraestructura propia, proxy cartográfico, segunda biblioteca ni interfaz de proveedor. Solo bajo demanda: ni el JavaScript, ni el CSS, ni una sola solicitud cartográfica antes de que el usuario abra un mapa. WebGL 2 es requisito solo del mapa; sin él, o ante cualquier fallo del mapa, el resto de Plan B funciona. Las solicitudes cartográficas no llevan `Referer`; Plan B no envía las coordenadas GPS ni las condiciones de la búsqueda, pero el proveedor puede conocer la IP y el área visualizada (nunca afirmar lo contrario). Pruebas manuales hechas solo en Chromium.
- **Controlador, Servicio y Repositorio con inyección de dependencias, obligatorio** ([ARQUITECTURA §2.1](docs/ARQUITECTURA.md#21-estructura-y-reglas-firmes-c)): el controlador (Astro Actions) es el contrato con el cliente y solo valida y llama a un servicio; el servicio (`src/features/plan/servicio.ts`) tiene la lógica de negocio; el repositorio (`src/features/plan/repositorio.ts`) es el único que consulta la base, en solo lectura. Dependencias por el constructor, a mano, sin contenedor ni librería.
- **El dominio del plan (`src/features/plan/dominio/`) es independiente de Astro, React y PostgreSQL**: funciones puras, sin clases. Los archivos `.astro` son delgados y sin lógica de negocio (`tsc` no comprueba sus tipos; [ARQUITECTURA §2.3](docs/ARQUITECTURA.md#23-limitación-conocida-tipos-en-archivos-astro-c)). Los módulos que leen `DATABASE_URL` y `ENLACES_SECRETO` son exclusivos de servidor. Las variables del servidor se declaran en `env.schema` de `astro.config.mjs`: lo que solo corre dentro de Astro las importa de `astro:env/server`; lo que usan además scripts, pruebas o arranque lee `process.env` ([ARQUITECTURA §2.1](docs/ARQUITECTURA.md#21-estructura-y-reglas-firmes-c)).
- Fuera del MVP inicial: IA, proveedores externos de rutas, eventos y PWA (opcional). Sin sesiones de Astro ni persistencia de búsquedas, planes compartidos o coordenadas; memoria de generación solo en el cliente.
- Prohibido en el MVP: Next.js, NestJS, Redis, PostGIS, Better Auth, LangChain, bases vectoriales, colas, Kubernetes, microservicios. Servicios comerciales o extracción compleja (navegadores automatizados, scrapers generales, IA de extracción): solo con justificación previa y autorización; el scraping ligero de fuentes públicas con reutilización permitida está aprobado. Nunca Google Maps/Places ni servicios que los extraigan para alimentar el catálogo.
- Sin cuentas, autenticación, portal comercial ni tablas/endpoints para funciones futuras.
- Sin abstracciones prematuras: ni repositorios genéricos ni interfaces de proveedor con un solo proveedor.
- Dinero en centavos enteros; nunca `number` con decimales para montos.
- Fecha y hora en `America/Monterrey`.
- Si algún día se incorpora IA (fuera del MVP inicial), nunca calcula ni afirma precios, horarios, distancias o disponibilidad; su salida se valida con Zod y se revalida con el motor.
- Coordenadas del usuario: nunca persistir, registrar, enviar a la IA ni incluir en enlaces.
- Secretos solo en variables de entorno del servidor; `.env.example` sin valores reales.
- Respetar licencias y términos de cada fuente; no extraer de redes sociales sin autorización.
- Datos de referencia fijos del proyecto (vocabularios, municipios, proveedores y sus licencias): migraciones SQL versionadas de Drizzle (`drizzle-kit generate --custom`). Conjuntos externos de gran volumen: scripts de importación independientes, nunca dentro de migraciones.

## Convenciones

- Documentación y textos de UI en español neutro (es-MX para formatos).
- `src/components/` solo para componentes React; hooks en `src/hooks/`; TypeScript del cliente sin React en `src/lib/`.
- Importaciones entre carpetas con el alias del módulo (`@db/…`, `@components/…`; lista en `tsconfig.json`), nunca con `../` ni con un alias a la raíz.
- Commits en formato Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`…).
- Pruebas de dominio con `bun:test` y fixtures sintéticos en `tests/`, nunca mezclados con el catálogo real.
