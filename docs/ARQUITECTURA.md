# Arquitectura

Base: [PROYECTO.md §8–§11](../PROYECTO.md#8-arquitectura). Aquí se resume lo necesario para implementar y se registran las decisiones técnicas a medida que se tomen.

Leyenda: **[C]** confirmada · **[P]** propuesta técnica · **[?]** pendiente de validación.

## 1. Forma del sistema

Monolito modular en un solo repositorio **[C]**: una aplicación Astro en modo servidor (páginas y Astro Actions), una isla React principal para el flujo interactivo, PostgreSQL como persistencia (acceso de solo lectura desde la aplicación) y scripts de importación independientes ejecutados por un scheduler externo. Sin microservicios, sin backend aparte, sin API REST propia, sin separar frontend y backend, sin proveedor de rutas ni de IA en el MVP inicial ([PRODUCTO.md §1](PRODUCTO.md#1-alcance-del-mvp)).

```mermaid
flowchart TD
    S[Fuentes externas autorizadas] --> I[Scripts de importación · Bun]
    I --> D[(PostgreSQL)]
    U[Navegador: isla React] --> A[Astro Actions]
    A --> V[Servicio: lógica de negocio]
    V --> Q[Repositorio: consultas Drizzle de solo lectura]
    Q --> D
    V --> M[Dominio del plan: funciones puras]
    U -. bajo demanda .-> T[Teselas del mapa]
```

## 2. Módulos y fundaciones

Planificación técnica aprobada el 2026-12-06 en tres bloques: **A** fundaciones (esta sección), **B** motor ([§4](#4-motor-de-recomendaciones)) y **C** cliente e interfaces ([§5](#5-interfaces)). La separación responde a responsabilidades reales, no a patrones de diseño. Es el diseño que la implementación debe seguir; se construye por fases y hoy existen las fundaciones de F1, la cobertura y el acceso a datos de F2 y el evaluador de F3 ([ROADMAP §1](ROADMAP.md#1-fases-de-implementación-del-mvp)).

### 2.1 Estructura y reglas firmes [C]

```text
src/db/                       existente: esquema, cliente, contratos de datos estructurados
src/config/                   configuración TypeScript versionada: plantillas, parámetros, mapa, entorno
                              (referencias-economicas.ts ya existe)
src/features/contratos/       esquemas Zod de los contratos cliente-servidor; independientes de Astro
src/features/plan/dominio/    funciones puras del motor; sin Astro, React ni PostgreSQL
src/features/plan/servicio.ts     servicio: lógica de negocio
src/features/plan/repositorio.ts  repositorio: únicas consultas Drizzle de la aplicación (solo lectura)
src/actions/                  controlador: Astro Actions, validan con Zod y llaman a un servicio
src/pages/                    páginas (formulario y planificador, vista compartida, avisos)
src/components/               islas React, componentes presentacionales y los .ts puros del cliente
tests/                        pruebas con bun:test y fixtures sintéticos
```

Se conservan los módulos existentes de adquisición, importación y base de datos. La organización interna del dominio (contexto, geografía, tiempo, economía, evaluación, selección, combinación, tanda, alternativas) se deriva de responsabilidades concretas al implementar; **no se crea un archivo por responsabilidad ni abstracciones para completar una estructura**.

- **Controlador, Servicio y Repositorio, obligatorio** (decisión del usuario del 2026-12-06):
  - **Controlador** (Astro Actions): el contrato entre el cliente y el servicio. Valida la entrada, llama a un servicio y devuelve la respuesta; no consulta la base ni contiene reglas de negocio. Se crea en F5 con las Actions.
  - **Servicio** (`servicio.ts`): la lógica de negocio. Coordina y decide, apoyándose en las funciones puras de `dominio/`.
  - **Repositorio** (`repositorio.ts`): el único que habla con la base de datos.
  - **Inyección de dependencias** por el constructor y a mano, sin contenedor ni librería: `new CatalogoServicio(new CatalogoRepositorio(db))`. El servicio declara solo los métodos que usa (`Pick<…>`), así que las pruebas le dan un repositorio falso sin base de datos.
- **El dominio es independiente de Astro, React y PostgreSQL** (regla de arquitectura, también en [AGENTS.md](../AGENTS.md)); no hay una prueba automatizada de importaciones entre directorios.
- Las Actions y los componentes solo orquestan: validan con Zod, llaman a un servicio y devuelven el resultado. Los `.astro` se mantienen delgados y sin lógica de negocio.
- Clases solo para servicios y repositorios; el dominio son funciones puras. Sin repositorios genéricos, contenedores de inyección, DSL, plugins, interfaces de proveedor con un solo proveedor ni más capas que esas tres. Tipos inferidos de Drizzle y Zod; no se duplican.
- **Importaciones entre carpetas con un alias por módulo** (`compilerOptions.paths` en `tsconfig.json`; no hay un `@/` que apunte a la raíz): `@components`, `@styles`, `@config`, `@db`, `@plan` (`src/features/plan/`) y `@contratos` (`src/features/contratos/`) en `src/`; `@consolidar`, `@deduplicar`, `@enriquecer`, `@normalizar` e `@importacion` (`scripts/db/`, porque `@db` es `src/db/`) en `scripts/`. Dentro de la misma carpeta se usa `./`. Un módulo nuevo añade su alias. Excepción: `src/config/arranque.ts` y lo que importe usan solo `./`, porque la imagen final de Docker no incluye `tsconfig.json`.
- La configuración se separa en pública, funcional versionada (plantillas, parámetros, mapa en `src/config/`), secretos del servidor y ejecución. Los módulos que leen `DATABASE_URL` y `ENLACES_SECRETO` son **exclusivos de servidor**, no deben entrar al paquete del cliente y fallan con claridad cuando falta una variable necesaria **en tiempo de ejecución** (la compilación no exige secretos de producción). Las variables del servidor se declaran en `env.schema` de `astro.config.mjs` (secretos del servidor, opcionales) y el código que solo se ejecuta dentro de Astro las importa de `astro:env/server`, tipadas; importarlas desde el cliente rompe la compilación. `astro:env` no existe fuera de Astro, así que lo que también usan los scripts, las pruebas o el arranque (`src/db/client.ts`, `src/config/`) lee `process.env`. Nunca `import.meta.env` para secretos (Astro lo sustituye al compilar). `.env.example` sin valores reales.

### 2.2 Runtime, dependencias y despliegue [C]

- **Bun** es el runtime de desarrollo, compilación, pruebas y producción. Se mantiene el cliente existente `drizzle-orm/bun-sql`; no se cambia de driver ni se usan adaptadores comunitarios; Node solo es una alternativa contingente. Una prueba técnica desechable (2026-12-06, eliminada) comprobó en Windows con Bun 1.4.4: desarrollo, compilación y servidor compilado, una isla React, una Action con entrada válida e inválida, una consulta real de solo lectura con `bun-sql`, Zod y `bun:test`.
- **Astro con el adaptador oficial** `@astrojs/node` en `mode: 'standalone'` y `output: 'server'`. Desarrollo y compilación **deben ejecutarse bajo Bun** (`bun --bun astro dev` y `bun --bun astro build`); sin `--bun` el proceso corre en Node y `bun-sql` falla. Producción: `NODE_ENV=production bun --no-install --preload ./src/config/arranque.ts ./dist/server/entry.mjs` (es `bun run start`; sin `NODE_ENV=production` el servidor carga React en modo desarrollo; sin instalación automática de dependencias; sin conexión configurada, o si `select 1` falla, no arranca: espera hasta 5 s por la conexión y el mensaje solo lleva el código del error, nunca la URL ni las credenciales) con `HOST` y `PORT`.
- **Tipos y estilos:** `typecheck` ejecuta `astro sync` antes de `tsc`, de modo que `.astro/types.d.ts` (incluido en `tsconfig.json`) existe también en un clon limpio. Tailwind detecta clases solo en `src/` (`source()` en `global.css`); sin ese límite, el CSS cambiaba según dónde se compilara.
- **Sesiones de Astro desactivadas** (`session: false`): el servidor no guarda estado de búsquedas ni planes; comprobado en F1 que no se crea almacenamiento de sesiones. Límite de cuerpo provisional de 64 KB en las Actions (`security.actionBodySizeLimit`) y en el adaptador (`bodySizeLimit`, cuyo valor por omisión es 1 GB); comprobado en F5 que `generar` responde 413 por encima; el valor definitivo se aprueba con las mediciones de F5.
- **Dependencias** (versiones exactas, `bun.lock` versionado; confirmadas el 2026-12-06 en registros oficiales e instaladas en F1, salvo Leaflet, que se instala con el mapa; no se actualiza lo existente sin necesidad): `astro` 7.4.14, `@astrojs/node` 11.1.15, `@astrojs/react` 7.1.9, `react` y `react-dom` 19.3.1, `@types/react` 19.3.3, `@types/react-dom` 19.3.0, `zod` 4.6.7 (dependencia directa; es la misma copia que usa Astro, `^4.6.7`), `tailwindcss` y `@tailwindcss/vite` 4.3.5, `leaflet` 1.9.4 (estable, BSD-2-Clause; 2.0 solo alpha) y `@types/leaflet` 1.9.23. Ya instalados: `drizzle-orm` 1.0.0-rc.6 (RC autorizada), TypeScript 7.0.2 y `@types/bun` 1.4.4. Comprobados en F1: Tailwind con esta combinación y la imagen de Docker en Linux. **Sin comprobar todavía:** Leaflet y el peso del paquete cliente con una interfaz representativa.
- **Despliegue:** `Dockerfile` multietapa sobre `oven/bun:1.4.4-slim`, dependencias de producción en la imagen final y usuario no privilegiado `bun`; `.dockerignore` por lista de permitidos. En `compose.yaml` la aplicación es un servicio separado de PostgreSQL, con `init: true` (Bun como PID 1 no atiende `SIGTERM`; otro hosting necesita el equivalente a `docker run --init`). Recibe `PGHOST`, `PGUSER`, `PGPASSWORD` y `PGDATABASE`, que el cliente SQL de Bun lee tal cual, sin codificar (`PGPORT` opcional, 5432 por omisión). `src/config/entorno.ts` solo exige `DATABASE_URL` o esas cuatro variables, porque sin configuración Bun probaría `localhost`. `DATABASE_URL` tiene precedencia sobre las `PG*`, **salvo `PGDATABASE`, que Bun usa en lugar de la base de la URL** (comprobado con Bun 1.4.4). Migraciones independientes del arranque; comprobación de salud solo si hace falta. La imagen ocupa unos 520 MB (sin optimizar). **Pendientes:** hosting, TLS (la geolocalización exige HTTPS) y endpoint de salud.

### 2.3 Limitación conocida: tipos en archivos `.astro` [C]

`tsc` (TypeScript 7.0.2) **no comprueba los tipos de los archivos `.astro`** y no debe presentarse como una comprobación completa de ellos. `astro check` es incompatible con TypeScript 7.0.2; las alternativas (regresar a TypeScript 6 con `@astrojs/check`, o TypeScript 7.1 RC con una herramienta experimental) se rechazaron por ahora: ni regresión de versión, ni RC, ni herramientas experimentales. Se pospone la comprobación completa hasta disponer de herramientas estables compatibles; mientras tanto, los `.astro` son delgados y sin lógica, y la lógica vive en `.ts` y componentes React, que sí se comprueban.


## 3. Datos

Modelo conceptual en [PROYECTO.md §8.3](../PROYECTO.md#83-modelo-de-datos-preliminar) **[P]**. Se diseña en la fase 2 con la evidencia de la fase 0. Criterios ya fijados **[C]**:

- Montos en centavos enteros (`integer`/`bigint`), moneda explícita.
- Referencias polimórficas (precio de actividad **o** evento) con dos FK opcionales y `CHECK` de exclusividad.
- Índices en municipio, categoría, fechas de evento e identificadores externos; unicidad `(fuente, id_externo)` para importación idempotente.
- Nada de tablas de usuarios, organizadores, pagos, reservaciones, boletos ni disponibilidad u ocupación en tiempo real ([PROYECTO.md §4](../PROYECTO.md#4-alcance-del-mvp)).
- Ningún dato de precio u horario es obligatorio para que un lugar sea recomendable; el enriquecimiento es progresivo.
- Solo se persisten datos externos cuyos términos lo permitan; aplica también a lo que se incluya en los enlaces compartidos autocontenidos ([§5.3](#53-enlaces-compartidos-mvp-público)).

Observaciones para la fase 2 **[P]**:

- **[C]** Zona horaria: constante `America/Monterrey` durante el MVP; sin columna en `cities`.
- **[C]** Datos manuales: archivos versionados (CSV/YAML) importados por script, solo como mecanismo **auxiliar**. La operación habitual debe ser automatizada (datos abiertos, APIs, carteleras autorizadas, IA con búsqueda y extracción).
- `places` y `activities` podrían fusionarse si la fase 0 muestra que casi todos los lugares tienen una sola actividad.
- Estado de un registro importado: distinguir `no_observado`, `cerrado_confirmado` y `error_sincronizacion` ([§7.1](../PROYECTO.md#71-importación)). **Pospuesto** con la sincronización incremental; los cierres conocidos sí deberán poder considerarse en los planes ([PROYECTO.md §6.3](../PROYECTO.md#63-tiempo-horarios-y-desplazamiento)), lo que hoy no admite el esquema (ver hallazgo F1 en [ROADMAP.md §5](ROADMAP.md#5-auditoría-de-alcance-2026-12-05)).

#### Modelo relacional vigente [C]

Rediseño aprobado y cerrado el 2026-12-06 (hito `milestone/relational-data-ready`). Definido en `src/db/schema.ts`; vocabularios cerrados en `src/db/vocabularios.ts`; contratos de los datos estructurados en `src/db/{contactos,conflictos,match,semana}.ts`. Se construye **solo con migraciones** (`bun run db:migrate`); no se usa `drizzle-kit push`.

- **Migraciones (3):** `*_init` (esquema, restricciones y vista), `*_seed-reference-data` (vocabularios, municipios, categorías con sus intereses y actividades, y proveedores con su licencia y atribución) y `*_integrity-checks` (seis `CHECK`, [AUDITORIA-BD](AUDITORIA-BD.md)). Se aplican en orden sobre una base vacía.
- **18 tablas y 1 vista:**
  - *Referencia:* `data_sources`, `municipalities`, `categories`, `interests`, `activities`, `category_interests`, `category_activities`.
  - *Catálogo principal:* `places`, `place_sources` (un registro de origen por fila; `is_anchor` marca el ancla), `place_field_sources` (procedencia por campo), `place_source_datasets` (datasets de Overture).
  - *OSM, independiente:* `osm_places` y `osm_place_activities`.
  - *Enriquecimiento:* `opening_hours`, `opening_hour_days`, `opening_hour_slots`, `prices` y `events`.
  - *Vista:* `place_source_licensing`, que deriva la licencia y la atribución de cada registro (DENUE y SIC, las de su proveedor; Overture, las de sus datasets y su edición).
- **Cinco columnas JSONB, justificadas** porque son de forma variable, nunca se consultan por dentro y su contrato se valida en TypeScript y su forma externa en PostgreSQL: `places.contacts` y `osm_places.contacts` (teléfonos, sitios web y redes con procedencia por valor; un único sitio web `primary`), `places.conflicts` (evidencia de revisión) y `opening_hours.match` y `prices.match` (cómo se asoció el dato al registro).
- **Cuatro arreglos de enumeraciones:** `places.status_reasons`, `places.status_reasons_resolved`, `place_sources.record_status_reasons` y `osm_places.status_reasons` (enum `status_reason`, sin nulos; los repetidos los rechaza el importador).
- **Intereses y actividades no se guardan por lugar:** se derivan de la categoría (`category_interests`, `category_activities`); en OSM, además, las explícitas están en `osm_place_activities`. La evidencia de la actividad inferida está en `activity_evidence` del registro (o del lugar OSM).
- **Dirección:** columnas `address_text`, `street`, `street_number`, `neighborhood` y `postal_code` (solo 5 dígitos; un `\n` pegado se quita y todo lo inválido queda `NULL`; el texto original no se toca).
- **Horarios:** `opening_hours` (observación), `opening_hour_days` (día conocido: abierto o cerrado; sin fila = desconocido) y `opening_hour_slots` (franjas en hora local `time(0)`; `closes_next_day` si cruzan la medianoche; `24:00:00` cierra a medianoche del mismo día). La clave compuesta impide franjas en un día cerrado. El contrato intermedio `Semana` (7 posiciones) se conserva en los archivos y se convierte en `src/db/semana.ts`.
- **Fechas de datasets:** con zona horaria, `update_time` (instante); sin zona y a medianoche (Foursquare, *inferido*) o solo fecha (OpenTravel, *inferido*), `update_date` (fecha civil); cualquier otra forma aborta, nunca se supone una zona. Solo se descartan los duplicados exactos de datasets (6 en el catálogo actual).
- **Anclas:** la base garantiza a lo sumo un ancla por lugar (índice único parcial); que exista exactamente una lo exige el importador.
- **Separación de OSM:** `osm_places` no tiene claves hacia el catálogo principal y su atribución (`© OpenStreetMap contributors (ODbL)` y el enlace oficial) vive en `data_sources`; la aclaración «Capa horizontal: no se combina con otras fuentes» está en `data_sources.notes`.
- **Importadores:** `db:import` lee los NDJSON de `data/consolidated/` sin cambiar su contrato y transforma al importar; las tablas hijas del catálogo (procedencia, datasets, actividades OSM) se reconstruyen completas en la misma transacción, y las de enriquecimiento (y cualquier tabla futura con clave hacia el catálogo) están protegidas por registro de origen. Un horario parcial reemplaza solo los días que la nueva observación conoce y se valida la semana efectiva, incluido el traslape entre días consecutivos.
- **Limitaciones conocidas:**
  - `place_source_datasets.id` es un identificador sustituto que se **regenera** al reconstruir el catálogo; ninguna tabla lo referencia y la identidad funcional es `(record_id, dataset, provider_record_id)`. No se conserva (sin sincronización incremental).
  - En las pruebas de PostgreSQL, las consultas se hacen en serie: con Bun 1.4.4, `Promise.all` sobre el pool seguido de una transacción dejaba esta en `BEGIN` sin enviar su primera consulta (≈70 % de las ejecuciones de `tests/db.test.ts`; 0 de 30 en serie). La causa exacta no pudo aislarse y no se cambió de controlador, ORM ni runtime. No se prohíben las consultas paralelas en la futura aplicación: habrá que vigilarlo cuando exista.
  - `bun run test` ejecuta `tests/`; `bun test` sin ruta añade las 4 de `research/enriquecimiento/normalizacion.test.ts` (normalización experimental, fuera del comando oficial).

Las secciones siguientes conservan el diseño original de identificadores y del enriquecimiento; donde mencionan columnas del modelo anterior (`places.provenance`, `anchor_record_id`, `week`), lo vigente es lo anterior.

#### Identificadores y asociaciones con el catálogo [C]

Fase 2 del enriquecimiento ([ROADMAP §0.2](ROADMAP.md#02-plan-de-implementación-del-enriquecimiento)); resuelve D2 y D3 de [VIABILIDAD.md §11.8](VIABILIDAD.md#118-desviaciones-de-implementación-reporte-sin-corregir-el-código).

| Identificador | Forma | Estabilidad |
|---|---|---|
| Registro de origen (`place_sources.record_id`, `osm_places.record_id`) | `fuente:id_externo`: DENUE `id` del INEGI, Overture id GERS, SIC `<tipo>:<id>`, OSM `<tipo>/<id>`; único por `(source_id, external_id)` | Estable dentro de cada proveedor, **sin garantía de inmutabilidad** (nuevas ediciones, un elemento OSM que pasa de nodo a vía) |
| Lugar (`places.id`, `osm_places.id`) | `lugar-`/`osm-` + sha256 del registro ancla (DENUE > SIC > Overture) | Interno: cambia si cambia el ancla (fusión con una fuente de mayor prioridad, exclusión del ancla) |

La procedencia ya va por registro: `place_field_sources` (campo → registro), `place_sources.is_anchor`, `place_sources` (estado de cada registro), `place_source_licensing` (licencia y atribución derivadas) y `data_sources` (edición y fecha de consulta).

- Toda tabla ajena al catálogo que se asocie a un lugar (precios, horarios y eventos desde la fase 3) referencia **`place_sources.record_id` u `osm_places.record_id`** con clave foránea `ON DELETE NO ACTION` o `RESTRICT`; nunca `places.id` ni `osm_places.id`. El lugar vigente se obtiene uniendo con `place_sources`, así que una fusión o un cambio de ancla no rompe la asociación: los datos de los registros fusionados quedan bajo el mismo lugar (cómo elegir entre valores distintos se decide en las fases 3 y 4).
- `db:import` ya no vacía las tablas: en una transacción inserta o actualiza cada fila (`ON CONFLICT DO UPDATE … WHERE … IS DISTINCT FROM`: una fila idéntica no se reescribe; las tablas hijas se vacían con `TRUNCATE` y se reinsertan), mueve cada registro a su lugar nuevo y borra solo lugares y registros que ya no están en `data/consolidated/`. Un ID repetido en los archivos aborta antes de escribir.
- Antes de escribir, el importador busca en `pg_constraint` las claves foráneas de otras tablas hacia el catálogo y **bloquea** la importación (sin cambiar nada) si alguna referencia un id de lugar, si su `ON DELETE` borraría o desvincularía filas en silencio (`CASCADE`, `SET NULL`, `SET DEFAULT`), o si un registro referenciado desaparece del catálogo nuevo (registro excluido o id cambiado por el proveedor). PostgreSQL lo vuelve a garantizar al borrar. La salida es explícita: corregir la consolidación (p. ej. con una excepción) o eliminar esas asociaciones antes de importar. No hay reasignación automática de ids de proveedor.
- El importador informa qué cambió: lugares y registros nuevos o eliminados y registros que cambian de lugar.

#### Enriquecimiento: horarios, precios y eventos [C]

Fases 3 a 5 del enriquecimiento ([ROADMAP §0.2](ROADMAP.md#02-plan-de-implementación-del-enriquecimiento)); resultados y cobertura en [VIABILIDAD.md §14](VIABILIDAD.md#14-fases-3-a-5-almacenamiento-normalización-e-importación-del-enriquecimiento-2026-12-05). Tablas `opening_hours` (con `opening_hour_days` y `opening_hour_slots`), `prices` y `events` (incluidas en las dos migraciones iniciales), asociadas por registro de origen como indica la sección anterior.

- **Sin fila no hay dato:** un horario o precio desconocido es la ausencia de fila; nunca se guarda como cerrado ni como gratuito. Gratuito es un precio `publicado` con máximo 0; una estimación no puede ser 0. Vigente o desactualizado se calcula con `checked_on` y `data_sources.enrichment_refresh_days`; no se guarda.
- **Horario:** el contrato intermedio `Semana` (archivos de `data/enrichment/`) es un arreglo de 7 posiciones (lunes a domingo): `null` = día desconocido, `[]` = cerrado ese día, `[[abre, cierra]]` en minutos desde las 00:00 (`cierra` > 1440 cruza la medianoche). En PostgreSQL se guarda en `opening_hour_days` y `opening_hour_slots`; conversión y validación en `src/db/semana.ts`.
- **Procedencia:** cada fila lleva `source_id`, `source_ref`, `source_url`, `source_date` (lo que declara la fuente) y `checked_on` (fecha real de la comprobación), y `match` con cómo se asoció (por identificador o por proximidad y nombre, con la evidencia medida). La clave natural es `(source_id, source_ref)` y, en precios, además unidad y condición.
- **`original_text` es el texto observado** en la comprobación que escribió la fila. Como el importador no pisa lo conocido con lo desconocido, **algunos días del horario pueden provenir de observaciones anteriores** de la misma fuente y referencia; entonces el texto original no describe esos días.
- **`checked_on` es la comprobación de la observación**, no necesariamente la de cada día conservado. Solo avanza con una comprobación más reciente: reprocesar una caché antigua no la renueva.
- Observaciones de fuentes distintas sobre un mismo lugar conviven en filas separadas; la selección entre ellas (no basta la antigüedad) corresponde al motor ([§4](#4-motor-de-recomendaciones)).
- **Referencias económicas generales** (estimación por subcategoría) viven en configuración versionada (`src/config/referencias-economicas.ts`), no en estas tablas; hoy no tienen entradas por falta de evidencia, y en producción solo se usarían las validadas.
- **Importador** (`scripts/enriquecer/importar.ts`, manual e independiente de `db:import`): valida antes de escribir, escribe en una transacción, nunca borra, ignora observaciones más antiguas que la guardada o que apunten a otro registro de origen (y lo informa) y no escribe eventos: no hay fuente autorizada ni contrato de normalización; `events` existe vacía. Las fuentes autorizadas por tipo de dato son una constante del importador.

### 3.1 Especificación del catálogo [C]

Aprobada el 2026-12-05. Basada en los archivos de `data/raw/` (ver [VIABILIDAD.md §10](VIABILIDAD.md#10-datos-crudos-descargados-paso-2)). Reglas de producto en [PRODUCTO.md §3.2](PRODUCTO.md#32-clasificación-del-catálogo-y-criterios-de-selección). Los conteos son de la zona (DENUE por `CVE_MUN`; Overture, bbox original + franja este) y se obtuvieron con consultas temporales, no con el normalizador.

#### Categorías normalizadas, intereses y estado por defecto

Identificadores de interés: `comer`, `conocer_ciudad`, `deporte`, `divertirse`, `relajarse`, `arte_cultura`, `noche`, `aire_libre`, `eventos`, `compras`. Cada actividad lleva `tipo`: `inferida` (deducida razonablemente de la categoría, p. ej. restaurante → comer) o `explicita` (respaldada por un campo de la fuente, p. ej. OSM `sport=soccer`). Una actividad inferida no implica condiciones comerciales: que un gimnasio permita ejercitarse no asegura acceso por día. No se generan servicios, restricciones, horarios, precios ni disponibilidad.

| Categoría | Subcategoría | Intereses | Actividad base | Estado por defecto |
|---|---|---|---|---|
| `comida` | `restaurante`, `mariscos`, `tacos_antojitos`, `comida_rapida` | comer | comer | recomendable |
| `comida` | `otros_alimentos` (puestos, food trucks, tamales, elotes) | comer | comer | contextual |
| `cafe_postres` | `cafeteria_neveria`, `heladeria` | comer, relajarse | tomar café o postre | recomendable |
| `cafe_postres` | `panaderia`, `dulceria`, `jugos` | comer | comprar para llevar | contextual |
| `vida_nocturna` | `bar`, `antro` | noche, divertirse | tomar algo / bailar | recomendable |
| `cultura` | `museo`, `galeria`, `centro_cultural` | arte_cultura, conocer_ciudad | visitar exposición | recomendable |
| `cultura` | `teatro`, `recinto_espectaculos`, `auditorio` | arte_cultura, eventos | ver función | contextual (cobra valor con un evento) |
| `cultura` | `biblioteca` | arte_cultura, relajarse | leer | contextual |
| `entretenimiento` | `cine`, `boliche`, `billar`, `parque_diversiones`, `zoologico` | divertirse | ver película / jugar / visitar | recomendable |
| `entretenimiento` | `arcade` | divertirse | jugar | contextual |
| `deporte` | `gimnasio`, `clases`, `club_deportivo`, `instalacion_deportiva` | deporte | ejercitarse | contextual |
| `deporte` | `estadio` | deporte, eventos | asistir a partido | contextual |
| `aire_libre` | `parque`, `plaza`, `playa`, `malecon`, `area_natural`, `marina_muelle` | aire_libre, relajarse, conocer_ciudad | pasear | recomendable |
| `patrimonio` | `monumento`, `sitio_historico`, `zona_arqueologica` | conocer_ciudad, arte_cultura | visitar | recomendable |
| `patrimonio` | `templo` | conocer_ciudad, arte_cultura | visitar | pendiente (recomendable si el SIC u OSM lo respaldan como patrimonio) |
| `compras` | `centro_comercial`, `mercado` | compras, conocer_ciudad | recorrer | recomendable |
| `compras` | `tienda_departamental`, `libreria`, `artesanias_arte` | compras (librería y artesanías también arte_cultura) | comprar | contextual |
| `bienestar` | `spa` | relajarse | relajarse | pendiente (mezcla spas y estéticas) |

Fuera del vocabulario: los conjuntos de eventos (festivales y ferias del SIC) son eventos, no lugares; su uso se decide en la etapa de eventos (la agenda independiente está pospuesta). `eventos` se satisface sobre todo con eventos; los recintos solo lo apoyan.

#### Correspondencia con categorías originales

| Categoría / subcategoría | DENUE (SCIAN) · registros en la zona | Overture (`taxonomy.primary`) · registros | OSM (solo capa horizontal) | SIC |
|---|---|---|---|---|
| comida/restaurante | 722511 · 528 | resto de `restaurant`, `diner`, `sandwich_shop`, `tapas_bar`, `gastropub`, `delicatessen` · 3,355 | — | — |
| comida/mariscos | 722512 · 186 | `seafood_restaurant` · 405 | — | — |
| comida/tacos_antojitos | 722513, 722514 · 2,075 | `taco_restaurant` · 445 | — | — |
| comida/comida_rapida | 722516, 722517 · 598 | `fast_food_restaurant`, `burger_restaurant`, `pizza_restaurant`, `chicken_restaurant` · 925 | — | — |
| comida/otros_alimentos | 722518, 722519, 722330 · 537 | `food_truck_stand` · 222 | — | — |
| cafe_postres/cafeteria_neveria | 722515 · 358 | `cafe`, `coffee_shop`, `tea_room` · 227 | — | — |
| cafe_postres/heladeria | 461170, 311520 · 161 | `ice_cream_shop`, `frozen_yogurt_shop`, `gelato_shop`, `shaved_ice_shop` · 145 | — | — |
| cafe_postres/panaderia | 311812 · 256 | `bakery` · 288 | — | — |
| cafe_postres/dulceria | 461160 · 142 | `dessert_shop`, `cupcake_shop`, `donut_shop`, `chocolatier`, `candy_store` · 210 | — | — |
| cafe_postres/jugos | — | `smoothie_juice_bar`, `bubble_tea_shop` · 62 | — | — |
| vida_nocturna/bar | 722412 · 99 | `alcoholic_beverage_venue` (bar, pub, lounge…) · 379 | — | — |
| vida_nocturna/antro | 722411 · 18 | `dance_club`, `salsa_club` · 54 | — | — |
| cultura/museo | 712111, 712112 · 5 | `museum`, `history_museum`, `childrens_museum` · 20 | — | `museo` · 5 |
| cultura/galeria, centro_cultural | — | `art_gallery` · 20; `cultural_center` · 14 | — | `galeria` · 3; `centro_cultural` · 4 |
| cultura/teatro, recinto_espectaculos, auditorio | 711112, 711311, 711312 · 16 | `theatre_venue`, `performing_arts_venue`, `comedy_club`, `auditorium` · 29 | — | `teatro` · 6; `auditorio` · 1 |
| cultura/biblioteca | 519212 · 6 | — | — | `otra_bib` · 7; `rnbp` · 18 |
| entretenimiento/cine | 512130 · 7 | `movie_theater` · 18 | — | `comp_cine` · 6 |
| entretenimiento/boliche, billar, arcade | 713950 · 1; 713991 · 11; 713120 · 72 | `bowling_alley` · 2; `pool_billiards` · 9; `arcade` · 6 | — | — |
| entretenimiento/parque_diversiones, zoologico | 713112–713114 · 6 | `amusement_park`, `water_park`, `circus_venue`, `atv_recreation_park`, `ice_skating_rink`, `fairgrounds` · 25; `zoo` · 2 | — | — |
| deporte/gimnasio, clases, club_deportivo | 713943, 713944 · 226; 611621, 611622 · 78; 713941, 713910, 713992 · 9 | `gym` · 343; estudios y clases · 245; resto de `sport_or_fitness_facility`, clubes · 220 | — | — |
| deporte/instalacion_deportiva, estadio | — | `stadium_arena`, `soccer_stadium` · 47 | `leisure=pitch` · 97, `track` · 4, `sports_centre` · 8, `stadium` · 3 | — |
| aire_libre/parque, plaza | — | `park`, `playground`, `hiking_trail` · 128 | `leisure=park` · 192, `garden` · 8, `playground` · 3, `place=square` · 2, `leisure=bandstand` · 2 | — |
| aire_libre/playa, malecon, area_natural, marina_muelle | 713930 · 1 | `beach` · 103; `nature_reserve`, `lake`, `river`, `mountain` · 32; `marina`, `pier` · 4 | `natural=beach` · 3; `leisure=nature_reserve` · 2; `natural=water` con nombre · 14; `leisure=marina` · 4 | — |
| patrimonio/monumento, sitio_historico | 712120 · 1 | `monument`, `lighthouse` · 12; `historic_site` · 162 | `historic=*` · 12; `tourism=artwork` · 6, `attraction` · 2 | `zona_arqueologica` · 1 |
| patrimonio/templo | 813210 · 757 | `place_of_worship`, `religious_organization` · 694 | — | `catedral` · 1 |
| compras/centro_comercial, mercado | — | `shopping_mall` · 72; `flea_market`, `farmers_market` · 20 | — | — |
| compras/tienda_departamental, libreria, artesanias_arte | 462210 · 26; 465312 · 14; 465915, 466313 · 97 | `department_store` · 53; `bookstore` · 25; `gift_shop`, `antique_store` · 15 | — | `libreria` · 4; `casa_artesania` · 1 |
| bienestar/spa | 812120 · 7 | `spa`, `day_spa` · 456 | — | — |

- **OSM:** solo se normalizan parques, plazas, playas, áreas naturales, instalaciones deportivas al aire libre y patrimonio. Restaurantes, cafés, bares, cines, teatros, bibliotecas y centros comerciales de OSM quedan solo en crudo (capa horizontal, ODbL; [VIABILIDAD.md §3.1](VIABILIDAD.md#openstreetmap)).
- **Sin mapear a propósito:** juguetes (465212), regalos (465912), supermercados (462111), agencias de viaje y `tour_operator`, `spiritual_advising` y el resto de comercios y servicios. Overture deja sin mapear 20,698 de 30,959 registros.
- **Centros comerciales y mercados en el DENUE:** no son una clase SCIAN; aparecen en el campo de plaza (`TIPOCENCOM`/`NOM_CENCOM`). El Mercado Municipal de Tampico agrupa 330 establecimientos, pero solo se puede usar como contexto de esos establecimientos, no como lugar nuevo.

#### Exclusión y validación

| Regla | Estado | Ejemplos reales |
|---|---|---|
| Hospedaje (DENUE 721xxx, Overture `lodging`) | excluido · 190 + 494 | — |
| Apuestas y lotería (713291, 713299; `betting_center`, `lottery_vendor`) | excluido · 147 + 8 | «Lotería Kastillo» (Overture) |
| Overture `casino`, `adult_entertainment_venue`, `sport_league` y `sport_team`: la categoría no establece el tipo de lugar («casino» también nombra clubes sociales) | pendiente (`clasificacion_dudosa_overture`), sin categoría · 120 | «Casino Tampiqueño», «Academia de Jazz Sarif», «Instituto De La Mujer Modulo De La Moctezuma» |
| Salones de fiestas (531113; Overture `music_venue` y `event_venue`, que en la zona son sobre todo salones) | excluido en DENUE · 207; pendiente en Overture · 144, mientras no exista una actividad pública | «ALYER Salón de Eventos», «Bautizos Reyes Altamira» (Overture `music_venue`) |
| Comedores de empresa y banquetes (722310, 722320) | excluido · 12 | — |
| Industria, oficinas, servicios profesionales y demás sectores no mapeados | no se emiten; solo se cuentan en el resumen | — |
| Nombre genérico («SIN NOMBRE» o igual a la clase SCIAN) | pendiente | «TACOS Y TORTAS SIN NOMBRE» (semifijo, 722514) |
| Puesto semifijo con nombre identificable | estado de su subcategoría | «TACOS CHANITA», «GORDITAS DOÑA CLAU» (semifijos, Tampico) |
| Nombre con `CEDIS`, `COBRANZA`, `BODEGA`, `OFICINA` o `ALMACEN` | **pendiente, no excluido**: hay falsos positivos | «COPPEL CEDIS CROSS ALTAMIRA» y «POLLO LOCO OFICINA MATRIZ» frente a «LA OFICINA BAR» (33 casos en la zona) |
| Parque o instalación sin nombre (OSM) | pendiente | 70 de 192 `leisure=park`; 89 de 97 `leisure=pitch` |
| Coordenadas ausentes, en 0 o fuera de los polígonos INEGI de los tres municipios | pendiente (Overture fuera de los polígonos no se emite) | SIC «Festival del Huapango» (lat 0); biblioteca URMH en Ciudad Madero (lat 29.337) |
| Categoría de Overture ruidosa: `historic_site`, `spa`, `beach` y l1 genérico `arts_and_entertainment` (142 registros, no incluidos en la medición) | pendiente. Las playas recomendables vienen de OSM | «Fracc. El Dorado» y «Fraccionamiento Chairel» (`historic_site`); «Estética D'Karla» (`spa`); «Casa de Playa Mar de Caracoles» (`beach`); «Escolleras Del Puerto De Tampico» (l1 genérico, 0.92) |
| Overture con `confidence` < 0.5 o sin `taxonomy` | pendiente; nunca excluido solo por confianza | «Juan Ramirez Te Informa» (0.08, sin taxonomía) |
| Templos sin respaldo patrimonial | pendiente | «PARROQUIA SAN AGUSTIN», «IGLESIA VIDA VICTORIOSA» (DENUE 813210) |
| Número de empleados | nunca es criterio | 86% de los registros de ocio del DENUE tienen de 0 a 5 personas |
| Excepciones de calidad versionadas (`scripts/consolidar/excepciones.ts`), por ID de registro con evidencia | excluido (`apuestas`, `giro_ajeno`, `no_publico`, `ubicacion_erronea`, `registro_erroneo`), pendiente (`clasificacion_incorrecta`), reclasificado o sin sitio web ajeno | «Bolsas Plásticas de Tampico» como cine (`giro_ajeno`); «Six Flags México» con coordenadas en la zona (`ubicacion_erronea`) |

Medición previa con estas reglas: el DENUE de la zona daría 3,868 registros recomendables, 1,361 contextuales, 1,040 pendientes y 589 excluidos. Overture daría 9,637 registros mapeados y 624 excluidos.

**Tolerancia costera [C]** (2026-12-05): los límites municipales del INEGI terminan en la línea de costa. Un registro fuera de los polígonos recibe municipio solo si cumple todo lo siguiente; si no, sigue pendiente (`fuera_de_zona`):

- subcategoría `playa`, `malecon` o `marina_muelle`;
- lado del mar: ningún límite de la zona al este del punto y el primero hacia el oeste a ≤ 300 m;
- no cae en otro municipio de Tamaulipas;
- el municipio que declara la fuente coincide con el asignado. Así se descarta la ribera veracruzana del Pánuco, de la que no hay polígonos.

#### Campos

**Comunes** (un registro normalizado por registro de fuente, sin fusionar):

| Campo | Contenido | Origen |
|---|---|---|
| `id` | `<fuente>:<id externo>` | DENUE `ID`; Overture `id` (GERS); OSM `type/id`; SIC `<tabla>:<tabla>_id` |
| `fuente`, `fuente_edicion`, `fecha_consulta`, `fecha_fuente` | Procedencia y vigencia | `FECHA_ALTA`, `sources[].update_time`, `timestamp`, `fecha_mod` |
| `nombre`, `nombre_generico` | Nombre tal cual y marca de nombre genérico | — |
| `categoria_original` | `{codigo, etiqueta}` sin alterar | `CODIGO_ACT`/`NOMBRE_ACT`; `taxonomy.primary` + `hierarchy`; etiqueta OSM; tabla SIC |
| `categoria`, `subcategoria`, `intereses[]` | Según las tablas anteriores | — |
| `actividades[]` | `{clave, tipo, evidencia}`; `tipo` es `inferida` o `explicita` | Ej.: OSM `sport=soccer` → `practicar_futbol`, explícita |
| `estado_uso`, `motivos_estado[]` | `recomendable` / `contextual` / `pendiente` / `excluido` y todos los motivos aplicables, en orden de precedencia: exclusión, ubicación, nombre, palabras, categoría, fuente, subcategoría. Estado: excluido si hay exclusión; si no, pendiente si hay algún motivo; si no, el de la subcategoría | — |
| `lat`, `lon` | WGS84 | OSM: nodo o `center` |
| `municipio_cve` | `CVE_MUN` asignado por polígono INEGI en la normalización | Marco Geoestadístico ed. 2026 |
| `municipio_fuente` | Texto original | `MUNICIPIO`, `addresses[].locality`, área de la consulta OSM, `nom_mun` |
| `municipio_metodo`, `municipio_distancia_m` | `poligono` o `tolerancia_costera` (con la distancia al polígono); coordenadas sin modificar | Ver la regla costera abajo |
| `direccion` | Texto libre y, si existen, calle, número, colonia y CP | — |
| `telefonos[]`, `sitio_web`, `redes[]` | Contacto comercial tal cual | — |
| `horario_fuente` | Texto original, sin interpretar | Solo OSM `opening_hours` (2.2%) |
| `licencia`, `atribucion` | Por fuente | INEGI, SIC, ODbL, CDLA/Apache/CC0 según `sources[].license` |
| `extra` | Campos específicos de la fuente (tabla siguiente) | — |

Los correos no se conservan: no se usan en la interfaz y en el SIC algunos son personales.

**Específicos útiles** (dentro de `extra`):

| Fuente | Campos |
|---|---|
| DENUE | `CLEE`, `RAZ_SOCIAL` (identifica cadenas, p. ej. «EXHIBIDORA MEXICANA CINEPOLIS»), `PER_OCU`, `TIPOUNIECO`, `TIPOCENCOM`/`NOM_CENCOM` (plaza o mercado), `CVE_LOC`/`LOCALIDAD` |
| Overture | `confidence`, `operating_status`, `basic_category`, `taxonomy.alternates`, `brand`, `sources[]` (dataset, `record_id`, licencia) |
| OSM | `opening_hours`, `fee`, `charge`, `access`, `sport`, `cuisine`, `surface`, `lit`, `wheelchair`, `wikidata`, `version` |
| SIC | `link_sic`, `adscripcion`, `museo_tematica_n1`, `museo_tipo_de_propiedad`, `teatro_aforo`, `teatro_tipo_escenario`, `comp_cine_npantallas`, redes (`facebook`, `instagram`) |

#### Formato de los archivos normalizados

- Un archivo por fuente y edición, sin fusionar: `data/normalized/<fuente>/<fuente>_<edicion>.ndjson`. Es JSON Lines en UTF-8, con un registro por línea y el esquema común de esta sección. Es el formato principal.
- Copia complementaria `<fuente>_<edicion>.csv` (UTF-8 con BOM, listas unidas con ` | `) para inspección manual; no se genera JSON convencional.
- Junto a cada uno, `<fuente>_<edicion>.resumen.json` con conteos por categoría, estado y motivo (incluidos los registros no emitidos) y el hash del archivo crudo de origen.
- Se emiten los registros mapeados y los excluidos por una regla explícita (con `motivos_estado`), para que la exclusión sea revisable. Los sectores no mapeados solo se cuentan.
- `data/normalized/` no se versiona (derivado y regenerable); se añade a `.gitignore` al crear el primer normalizador.
- La deduplicación entre fuentes y la importación a PostgreSQL quedan fuera de estos archivos.

### 3.2 Cobertura de la ubicación y acceso de la aplicación [C]

Implementado en F2 ([ROADMAP](ROADMAP.md#f2-cobertura-geográfica-y-acceso-a-datos)).

- **Cobertura** (`src/features/plan/dominio/cobertura.ts`, pura, para navegador y servidor): devuelve el municipio y el método (`poligono` o `tolerancia_costera`), o `null`; nunca modifica las coordenadas. La geometría (`geografia.ts`) es la misma que usa la normalización.
- **Copia versionada** `src/features/plan/dominio/municipios.json` (los tres polígonos y la línea de costa; 63 KB, 17 KB comprimida): la genera `bun scripts/normalizar/copiar-municipios.ts` desde los intermedios de la normalización, con la suma SHA-256 de sus entradas; atribución en [LICENCIAS.md](LICENCIAS.md#atribución).
- **Tolerancia costera del usuario:** una ubicación no declara municipio, así que los 300 m se aplican solo frente a la **costa marítima**: el tramo del borde exterior de la zona que va de su vértice más oriental (la bocana del Pánuco) hacia el norte hasta la unión con Aldama. No hay latitudes escritas en el código; el generador aborta si el borde se ramifica o el tramo no termina en Aldama. Así no se extiende la cobertura al Pánuco, a Veracruz ni a Aldama.
- **Acceso a datos** (`CatalogoRepositorio`, en `src/features/plan/repositorio.ts`): `cargarCandidatos`, `cargarPorRef` y `cargarPuntos`; cada catálogo se consulta por separado, con tres consultas (lugares, horarios y precios) en serie. `src/config/catalogos.ts` habilita o deshabilita cada catálogo (el repositorio lo recibe en el constructor); hoy ambos, con la revisión legal pendiente antes del lanzamiento. La elección y unificación de los puntos de referencia es del servicio (`CatalogoServicio.puntosReferencia`).
- **Cliente de solo lectura** (`src/db/lectura.ts`, distinto del de los importadores): sesiones con `default_transaction_read_only`, pool de 5, 5 s para conectar y `statement_timeout` de 5 s. Son **valores provisionales**, holgados frente a lo medido. El límite es **por consulta**: no acota la carga completa ni la espera por una conexión libre. La sesión de solo lectura evita escrituras accidentales, pero no es un permiso: el rol de PostgreSQL sigue previsto para F9.

## 4. Motor de recomendaciones

Diseño técnico aprobado del bloque B **[C]**; las reglas funcionales están en [PRODUCTO.md §3](PRODUCTO.md#3-reglas-de-negocio). Los tiempos y topes de generación se midieron en F4 ([CALIBRACION-F4](CALIBRACION-F4.md)); el resto de los parámetros de calibración ([PRODUCTO §5](PRODUCTO.md#5-parámetros-provisionales-y-pendientes)) sigue como hipótesis.

**Flujo de una generación:** validación de la entrada → normalización del contexto (límite grupal en centavos, hora del servidor en `America/Monterrey`, origen) → carga de datos → elegibilidad por ranura → plantillas potencialmente viables → ordenación de candidatos → combinación acotada → evaluación completa → admisión → respuesta y memoria actualizada. Un servicio coordina el flujo; las reglas son funciones puras del dominio, sin sistemas genéricos de reglas, DSL, plugins ni optimizadores.

- **Acceso a datos** (repositorio, solo lectura): dos cargadores, `cargarCandidatos(filtro)` y `cargarPorRef(refs[])`. PostgreSQL aplica los filtros naturales (estado recomendable; contextual solo para las subcategorías autorizadas por ranura, como `arcade`; subcategorías de las ranuras, que son únicas en el vocabulario; coordenadas no nulas; municipio o caja delimitadora como preselección aproximada); el resto es TypeScript, con Haversine como comprobación exacta del radio en línea recta. Horarios, precios y relaciones se cargan por lotes: sin consultas N+1 ni consultas dentro de los reintentos de combinación, sin catálogo permanente en memoria, sin cachés ni invalidación. No se fija un número de consultas antes de medir. No se trasladan reglas complejas del dominio a SQL. El rol de PostgreSQL de **solo lectura** para producción (separado de las credenciales de migración e importación) está previsto, **no creado**.
- **Plantillas, ranuras y parámetros** en TypeScript versionado ([PRODUCTO §3.3](PRODUCTO.md#33-plantillas-y-ranuras-c)); sin tablas. La correspondencia entre actividades, categorías y subcategorías se comprueba contra los vocabularios reales. Las representaciones de candidato, ranura y plantilla se concretan al implementar.
- **Catálogos:** separados; una configuración sencilla controla qué catálogos están habilitados, cuáles admite cada ranura y si pueden combinarse (tres modalidades: solo el principal, ambos en experiencias separadas, mezcla dentro de una experiencia). Esta configuración no resuelve la cuestión legal por sí misma ([PRODUCTO §3.4](PRODUCTO.md#34-selección-y-orden-de-candidatos)).
- **Identidad:** `record_id` (`fuente:id_externo`) es la referencia pública en contratos, experiencias, alternativas y enlaces; acepta cualquier registro del lugar y se resuelve a la identidad vigente (el ancla), de modo que dos referencias al mismo lugar canónico cuentan como el mismo establecimiento. Internamente se pueden usar los identificadores del esquema (`places.id`, `osm_places.id`). La estabilidad de `record_id` entre ediciones de los proveedores **no está garantizada** ([§3](#identificadores-y-asociaciones-con-el-catálogo-c)).
- **Ordenación:** tupla de niveles sin pesos (estado, afinidad, banda de proximidad, novedad, desempate). El desempate es un **hash determinista FNV-1a** (no criptográfico, nunca de seguridad) de `semilla de generación + ranura + ref`, con una semilla inicial y su derivación por generación y un orden final estable aunque haya colisiones. Las pruebas comprueban reproducibilidad con las mismas entradas, sin exigir que semillas distintas den resultados distintos.
- **Combinación:** voraz con reintentos acotados (otra opcional, otro candidato, otra banda, otra ancla, contextuales). Se mantienen separados el ancla conceptual, el orden de resolución y el orden temporal. La proximidad a una actividad ya elegida no se convierte en una restricción que descarte combinaciones válidas según el itinerario definitivo, y **no se descarta una combinación parcial por una condición que solo puede evaluarse con el itinerario completo**; se reutilizan los predicados del evaluador cuando la comprobación parcial es aplicable.
- **Evaluar y admitir:** `evaluar(experiencia, contexto)` determina la **validez** y los **hallazgos** de una experiencia completa (ranuras, elegibilidad, costos, horarios, duraciones, distancias, coherencia, restricciones de la solicitud); los hallazgos tienen gravedad (`incompatible`, `incierto`, `advertencia`, `info`) **y no se reducen a una puntuación numérica**, ni la gravedad sustituye el fundamento de la información. `admitir(experiencia, tanda, memoria)` decide la conveniencia como resultado nuevo (diversidad, afinidad, cobertura, novedad, repetición) y **solo se usa al generar**. Las modificaciones explícitas no pasan por la admisión. En los enlaces compartidos, los hallazgos se interpretan de forma informativa, sin rechazar una experiencia por haber perdido compatibilidad temporal.
- **Evaluador (implementado en F3):** `evaluar(experiencia, contexto, parametros)` en `dominio/evaluar.ts`, con `experiencia.ts` (contrato y contexto), `economia.ts` y `horario.ts`. Devuelve itinerario, costos, totales y hallazgos, con **todos** los motivos. Las horas son minutos desde las 00:00 de la fecha de inicio. Sin coordenadas o sin duración conocida, los tiempos quedan en `null` desde esa actividad y el resto se evalúa (resultado parcial). No elige lugares ni omite opcionales: eso es de la generación. `PlanServicio` lo usa desde el hito 1 de F4.
- **Filtro previo (F4):** `puedeEntrar` descarta antes de combinar los lugares que ningún plan de la búsqueda podría incluir. Comparte con `evaluar` las reglas que juzgan un lugar por sí solo (`impedimentosDelLugar` y `sinGratuidad`, en `dominio/evaluar.ts`) y el cálculo de costo (`costoDe`). Sus otras dos comparaciones son cotas propias, no copias de una regla:

  | Comparación | En el filtro previo | En `evaluar` | ¿Compartida? |
  |---|---|---|---|
  | Coordenadas y duración conocida | El lugar | Cada actividad | Sí |
  | Municipio o radio desde el origen | El lugar | Cada actividad | Sí |
  | Gratuidad con presupuesto $0 | El lugar | Cada actividad | Sí |
  | Presupuesto con dinero | Costo mínimo de **un** lugar | **Suma** de mínimos del itinerario | No |
  | Tiempo máximo | Duración **mínima** de un lugar | **Total** con duraciones programadas, traslados y esperas | No |
  | Distancia entre paradas, horarios, franjas, composición | — | Dependen del itinerario | No |

  Las cotas son seguras porque los costos no son negativos y la programación nunca da a una actividad menos que su duración mínima; las pruebas de frontera de `tests/generar.test.ts` lo vigilan. Pasar el filtro no hace válido un plan.
- **Validar una operación ≠ evaluar la combinación resultante.** Las operaciones comprueban primero sus precondiciones y después reutilizan `evaluar`: una bloqueada no se reemplaza ni retira sin desbloqueo; una obligatoria no se retira; una sustitución no cambia otras ranuras; una regeneración conserva las bloqueadas; un complemento retirado no reaparece. Sin otro motor ni arquitectura de comandos.
- **Memoria de generación:** `{semilla, generación, experiencias[], anclas[]}`. El servidor devuelve la memoria actualizada y el cliente la conserva en memoria; las reglas de novedad existen solo en el servidor. El servidor valida y limita toda memoria recibida **sin eliminar en silencio referencias antiguas** que permitirían repetir combinaciones; no la toma como fuente de datos de establecimientos, costos u horarios (las combinaciones se resuelven y evalúan con datos del servidor). Al llegar al límite de generaciones o tamaño: se conservan las experiencias, se informa y se ofrece una búsqueda nueva. Sin persistencia, estructuras probabilísticas ni sesiones.
- **Alternativas** bajo demanda con los mismos cargadores, selección por ranura y evaluación; misma actividad primero, luego mismo propósito; sin repetir el establecimiento actual ni otro de la experiencia; no consumen novedad. Los cambios aplicados registran la combinación resultante.
- **Presupuesto de trabajo:** límite determinista de **llamadas a `evaluar`** (`topes.evaluaciones`, 2,000 por generación y por consulta de alternativas); la generación, además, cede el turno de una plantilla tras 200 seguidas. Filtrar y ordenar candidatos no cuenta: en las ranuras siguientes lo acotan `candidatosPorRanura` y `candidatosPorOpcional`, y la primera que se resuelve recorre como máximo lo cargado. No hay reloj de seguridad. Sin workers, colas ni procesamiento distribuido. Bun ejecuta en un solo hilo: una generación larga puede bloquear otras solicitudes; los tiempos se midieron solo en el equipo de desarrollo ([CALIBRACION-F4 §2](CALIBRACION-F4.md#2-matriz-y-topes)).
- **Estados de respuesta**, siempre diferenciados: fuera de cobertura; tanda completa; tanda con menos experiencias; ausencia de resultados; agotamiento comprobado; presupuesto de búsqueda alcanzado; falta de variedad; límite de memoria o generaciones; hora indicada ya transcurrida; punto de referencia no disponible; error técnico. No se afirma que no existe una experiencia viable si solo se agotaron los intentos; las causas se comunican solo cuando están fundamentadas; no se persisten diagnósticos por solicitud. No encontrar experiencias no es un error interno.

## 5. Interfaces

Diseño técnico aprobado del bloque C **[C]**. Un solo mecanismo cliente-servidor: **Astro Actions**, con contratos Zod estrictos en `src/features/contratos/`. Sin API REST propia. Las Actions son la capa **controlador** ([§2.1](#21-estructura-y-reglas-firmes-c)): validan, llaman a un servicio y devuelven su resultado.

### 5.1 Actions

El plan viaja como `PlanRef = { plantilla, actividades: [{ ranura, ref }] }` con `record_id`. El servidor es la autoridad: el contrato rechaza precios, totales, cálculos o cualquier otro campo que no defina, y todo se revalida.

| Action | Operación | Versión |
|---|---|---|
| `generar` | Primera tanda o «Generar más» (solicitud, memoria opcional) | Primera versión funcional |
| `alternativas` | Alternativas de una actividad de una experiencia | Primera versión funcional |
| `puntosReferencia` | Lista acotada de puntos de referencia, bajo demanda | Primera versión funcional |
| `reevaluar` | Reevalúa una experiencia con el momento actual | MVP público (puede adelantarse) |
| `modificar` | Reemplaza **o** retira una actividad; distingue ambas operaciones de forma explícita (**la ausencia de `nuevaRef` no significa retirada**) | MVP público |
| `regenerar` | Regeneración parcial conservando las bloqueadas | MVP público |
| `compartir` | Valida y firma el enlace | MVP público |

Bloquear y desbloquear son **cambios locales del estado del cliente**; el servidor los comprueba cuando recibe una operación que debe respetarlos. Son una **regla funcional**, no una autorización de seguridad: no hay persistencia para protegerse de un cliente manipulado. Ubicación en la solicitud: `{tipo:'gps', lat, lon}`, `{tipo:'punto', ref}` o `{tipo:'municipio', codigo}`. «Hoy, desde ahora» usa el reloj del servidor. Los mensajes de error se asignan por `issues` (ruta y código), no por el texto de Zod.

### 5.2 Cliente

- **Una isla React principal** (`Planificador`, `client:load`) en `/`: cabecera de ubicación, formulario, resultados y detalle, con estado compartido; **otra isla pequeña** en `/p/[codigo]`. `Detalle` es presentacional y reutilizable (no importa `astro:actions`).
- **Estado con lo nativo de React:** `useState` (ubicación y borrador del formulario), un hook de vista basado en `history.pushState` y `popstate`, y **un `useReducer` acotado solo a la búsqueda** (acciones: nueva, agregarTanda, reemplazarExperiencia, bloquear, desbloquear, restaurar, reevaluada; reducer puro en un `.ts`), no un controlador general de la interfaz. Estado local para interacciones independientes. Sin Context, bibliotecas de estado, formularios, consultas o navegación, ni `localStorage` o `sessionStorage`.
- **Navegación:** la URL no lleva parámetros ni coordenadas; `history.state` no guarda solicitudes, resultados ni coordenadas; `scrollRestoration` manual; la restauración del foco no debe interferir con la del scroll; se contemplan Atrás y Adelante. Recargar pierde la búsqueda (decisión explícita).
- **Concurrencia:** una época de búsqueda y un `rev` por experiencia descartan respuestas obsoletas; guardias contra duplicados; las operaciones que **modifican la búsqueda o su memoria se serializan de forma sencilla** (sin colas) para no sobrescribir referencias registradas por otra operación; las consultas independientes pueden ir en paralelo. Descartar una respuesta no cancela el trabajo del servidor.
- **Formulario frente a solicitud activa:** editar no ejecuta; la comparación de cambios efectivos usa parámetros normalizados; se avisa al perder experiencias modificadas o bloqueadas.
- **Puntos de referencia:** lista acotada cargada bajo demanda, búsqueda de texto en el cliente, solo información pública necesaria.
- **Restauración del original:** limpia bloqueos y retiradas solo si la revalidación tiene éxito, y se comunica antes de aplicar; si falla se conserva íntegro el estado actual.
- **Errores:** un error técnico no destruye resultados existentes ni se presenta como ausencia de experiencias; mensajes comprensibles en español.

### 5.3 Enlaces compartidos (MVP público)

- Formato **autocontenido y versionado**: `/p/<carga>.<firma>`, carga en base64url y firma **HMAC-SHA256 con Web Crypto nativa** (sin JWT, cifrado ni dependencias), con el secreto `ENLACES_SECRETO` solo en el servidor; las funciones puras reciben la clave. La firma protege la **integridad**, no la confidencialidad, no impide copiar el enlace y **no sustituye la validación del contenido**.
- **Emitir:** `compartir` valida el contenido antes de firmar; no se firma cualquier cosa que envíe el cliente.
- **Abrir:** límite de tamaño → firma → decodificar → Zod estricto (identificadores, plantillas y ranuras existentes, orden coherente, fechas y duraciones razonables, sin texto libre) → consulta por lotes → evaluación informativa. `noindex`, que **no equivale a privacidad**. Distingue integridad y estructura de la compatibilidad actual.
- **Contenido:** plantilla, referencias y ranuras, orden, fecha prevista, **inicio y duración orientativos de cada actividad** (conservables sin reconstruir un itinerario distinto, incluidas esperas y márgenes entre actividades), participantes, fecha de creación y versión; **sin traslado inicial**. Las duraciones mostradas se validaron al emitir; al abrir enlaces antiguos no se rechazan por cambios posteriores de parámetros. No se afirma que se comprobó el presupuesto original. Excluidos: origen, coordenadas, presupuesto, menores, intereses, semilla, memoria, bloqueos, original e historial.
- **DTO públicos explícitos:** sin filas crudas, sin información interna de normalización, conflictos, coincidencias ni identificadores canónicos; no se publican pendientes ni excluidos no aptos.
- La longitud máxima (1,024 caracteres) es una hipótesis hasta medir con referencias reales. Sin persistencia, caducidad ni revocación; sin promesa de permanencia.

### 5.4 Mapa (Leaflet 1.9.4)

API directa (sin `react-leaflet` ni plugins), cargada **dinámicamente y bajo demanda** (`import()` con `try/catch`). Al desmontar se limpia la instancia, capas y eventos (`map.remove()`), y **si el componente se desmonta mientras resuelve la importación no se crea una instancia sobre un contenedor inexistente**. Marcadores numerados con `L.divIcon`, agrupados solo con coordenadas idénticas; el contenido de los marcadores es seguro (no se inserta HTML de nombres o direcciones sin tratamiento). Las teselas OSM estándar son **provisionales**: la URL y la atribución son configurables en `src/config/mapa.ts` sin interfaces de proveedor, fábricas, conmutación, proxies ni cachés. La política de referencia (`strict-origin-when-cross-origin`) **no está aprobada**: se comprueba con Leaflet 1.9.4 y el proveedor definitivo (OSM advierte no alterarla para sus teselas; la opción `referrerPolicy` de 1.9.4 está por confirmar). El proveedor recibe la IP y conoce la zona visualizada; nunca el origen del usuario.

## 6. Integraciones

| Integración | Uso | Estado |
|---|---|---|
| Rutas | **Ninguna** en el MVP: Haversine (línea recta) y reservas orientativas de traslado | [X] proveedor externo pospuesto |
| IA | **Ninguna** en el MVP inicial; el motor convencional funciona de forma independiente | [X] |
| Teselas para Leaflet | OSM estándar solo para prototipos y pruebas moderadas, cumpliendo su política vigente; no se aprueba como proveedor de producción. CARTO, OpenFreeMap y otros quedan como alternativas por evaluar ante una necesidad concreta; sin autoalojar teselas | [?] proveedor definitivo: condiciones de uso, uso comercial, atribuciones, límites, disponibilidad, costos, privacidad e identificación/referencia, verificados en las fuentes oficiales antes del lanzamiento |
| Mapas externos | Enlace por establecimiento con solo el destino (sin coordenadas del usuario, itinerario ni navegación) | [?] formato y compatibilidad Android/iOS/escritorio |
| Firma de enlaces | HMAC-SHA256 con Web Crypto | [C] |
| Fuentes de catálogo | Importación por scripts; conservar el catálogo previo si falla ([VIABILIDAD.md](VIABILIDAD.md)) | Existente |

Coordenadas precisas del usuario: solo en memoria durante la solicitud; nunca a la IA, a registros ni a enlaces **[C]**.

## 7. Operación y pruebas

- **Desarrollo:** `bun run dev` (`bun --bun astro dev`); PostgreSQL en Docker Compose **[C]**. **Producción:** [§2.2](#22-runtime-dependencias-y-despliegue-c).
- **Actualización de datos [C]:** una tarea programada centralizada (scheduler externo o del hosting) decide qué fuentes toca actualizar según su frecuencia configurable (eventos 24 h; precios específicos y horarios 30 días) y ejecuta sus scripts independientes; ante un fallo conserva la última información válida. La tarea programada (fase 6 del enriquecimiento) sigue **pendiente**. El motor nunca hace scraping ni consulta fuentes durante la generación de planes. Un candado (por ejemplo `pg_try_advisory_lock`) evita ejecuciones simultáneas del mismo script **[P]**.
- **Privacidad y registros [C]:** coordenadas fuera de URLs, enlaces, registros y persistencia; solo en el cuerpo de las solicitudes que las necesitan. No se registran coordenadas, solicitudes completas ni *payloads*, tampoco en los logs de error; se evita registrar la carga completa de los enlaces en los logs de acceso (se prefiere una referencia genérica de la ruta). Comprobar luego los registros de Astro, Bun, el proxy y el hosting. Sin persistencia de búsquedas ni seguimiento.
- **Protección contra abuso [C]:** validaciones estrictas, límites de cuerpo y de arreglos, presupuesto de trabajo, límite global de concurrencia, límite del pool de conexiones y *statement timeout*; sin Redis, colas ni cachés. El límite de concurrencia **no sustituye un límite de frecuencia**: antes del lanzamiento público se verifica la protección frente a solicitudes repetidas, preferentemente la del despliegue (un limitador en memoria solo sirve con una sola instancia). Los límites concretos se fijan con mediciones.
- **Pruebas [C]:** `bun:test` como estrategia principal, en tres grupos separados: **puras** (dominio y contratos, con fixtures sintéticos), **de integración** con PostgreSQL en `hangout_test` (fixtures pequeños y controlados; la base vacía es aceptable; no se duplica el catálogo) y **mediciones de solo lectura** con el catálogo real (script aparte, sin cantidades fijas como aserciones). Se contemplan: referencias distintas del mismo establecimiento, colisiones de desempate, reproducibilidad sin depender del orden de iteración, operaciones que incumplen bloqueos, ranuras obligatorias, complementos retirados, memoria y repeticiones, agotamiento frente a límite de trabajo, validación final tras una comprobación parcial, experiencias compartidas antiguas o incompatibles, enlaces manipulados, respuestas fuera de orden, operaciones concurrentes que actualizan la memoria, restauración fallida, limpieza del mapa, Atrás y Adelante, geolocalización denegada, errores de red y duplicados. Sin Vitest ni Playwright; las comprobaciones manuales de interfaz pueden bastar para la primera versión.
- **Pendientes de producción [?]:** hosting, TLS, endpoint de salud, rol de solo lectura, protección contra abuso, revisión de logs y respaldos de PostgreSQL (ver [RESPALDOS.md](RESPALDOS.md)).


## 8. Registro de decisiones

Formato ligero: fecha, decisión, estado, motivo. Añadir al final; no reescribir entradas antiguas, marcarlas como sustituidas.

| Fecha | Decisión | Estado | Motivo / referencia |
|---|---|---|---|
| 2026-12-03 | Monolito modular Astro + React + TypeScript + Bun + PostgreSQL + Drizzle | [C] | PROYECTO.md §8 |
| 2026-12-03 | Sin cuentas, sin portal comercial, sin tablas para funciones futuras | [C] | PROYECTO.md §3 |
| 2026-12-03 | Montos en centavos enteros | [C] | PROYECTO.md §6.2 |
| 2026-12-03 | Regla conservadora de presupuesto (suma de máximos) | Sustituida (2026-12-06: tres estados de compatibilidad económica, [PRODUCTO §3.5](PRODUCTO.md#35-economía)) | PROYECTO.md §6.2; validar con escenarios de fase 0 |
| 2026-12-03 | Adaptador Node para producción | Sustituida (2026-12-06: adaptador oficial en modo standalone ejecutado bajo Bun, [§2.2](#22-runtime-dependencias-y-despliegue-c)) | PROYECTO.md §8.1; verificar en fase 1 |
| 2026-12-03 | Scripts de fase 0 sin dependencias (solo `fetch` y APIs de Bun), desechables | [P] | Evitar instalar dependencias antes de la fase 1 |
| 2026-12-03 | Las muestras crudas de fase 0 no se versionan | [P] | Términos de reutilización aún no verificados |
| 2026-12-03 | Proveedores de rutas, IA, teselas y hosting | Rutas e IA sustituidas (2026-12-06: fuera del MVP inicial); teselas y hosting siguen [?] | Fase 0 / fase 3 |
| 2026-12-03 | Nombre técnico `hangout-app`; nombre provisional del producto «¿Qué hacer?» | [C] | Aprobado por el usuario |
| 2026-12-03 | Término «bloquear actividad» | [C] | Aprobado por el usuario |
| 2026-12-03 | Eventos se actualizan una vez al día inicialmente | [C] | Aprobado; sustituye la propuesta de 1–3 h de PROYECTO.md §7.2 |
| 2026-12-03 | Zona horaria como constante `America/Monterrey` | [C] | Aprobado por el usuario |
| 2026-12-03 | Archivos versionados para datos manuales, solo auxiliares | [C] | Aprobado; la operación habitual debe automatizarse |
| 2026-12-03 | IA desde el MVP como complemento (recopilación y combinación), sujeta a validación de fase 0 | Sustituida (2026-12-06: IA fuera del MVP inicial) | Aprobado por el usuario |
| 2026-12-03 | La zona se evalúa como un único área metropolitana | [C] | Aprobado por el usuario |
| 2026-12-03 | Se evalúan servicios gratuitos y de pago; ninguna contratación sin autorización | [C] | Aprobado por el usuario |
| 2026-12-03 | Repositorio git inicializado en fase 0 | [C] | Aprobado por el usuario |
| 2026-12-05 | Clasificación en cuatro niveles: categoría original, categoría normalizada, intereses y actividades; un lugar puede tener varios intereses y actividades | [C] | Aprobado por el usuario; PRODUCTO.md §3.2. Impacto en el modelo de datos: se define en la tarea de esquema |
| 2026-12-05 | Intereses de selección múltiple que priorizan sin restringir; «Sorpréndeme» por defecto | [C] | Aprobado por el usuario; PRODUCTO.md §2.4. Sustituye «categorías opcionales» de PROYECTO.md §3 |
| 2026-12-05 | Catálogo amplio: conservar lo potencialmente útil; excluir solo lo que no aporta valor o no es accesible al público | [C] | Aprobado por el usuario; sustituye «categorías relacionadas con ocio» de PROYECTO.md §7.1 |
| 2026-12-05 | Sin perfiles de gustos, embeddings ni aprendizaje del comportamiento | [C] | Aprobado por el usuario |
| 2026-12-05 | Estados de uso del lugar: recomendable, solo con interés afín, requiere datos | Sustituida | Ver la entrada siguiente |
| 2026-12-05 | Estados de uso: recomendable, contextual, pendiente de validación, excluido del catálogo utilizable; atributo simple, no filtro rígido por interés | [C] | Aprobado por el usuario; PRODUCTO.md §3.2 |
| 2026-12-05 | Casos de catálogo: semifijos identificables, deporte, panaderías, dulcerías, librerías y templos se conservan; parques sin nombre pendientes; salones solo con actividad pública; sin hospedaje en el MVP; sin casinos ni apuestas | [C] | Aprobado por el usuario; PRODUCTO.md §3.2 |
| 2026-12-05 | Especificación del catálogo: vocabulario, correspondencias, campos y formato NDJSON por fuente | [C] | Aprobada por el usuario; §3.1. Incluye: templos pendientes salvo respaldo verificable, palabras del nombre → pendiente, playas y spas ambiguos de Overture pendientes, actividades `inferida`/`explicita`, CSV complementario |
| 2026-12-05 | Normalizador de fase 0: Bun + TypeScript sin dependencias; DuckDB CLI externo solo para leer el shapefile (EPSG:6372 → 4326) y el Parquet de Overture; pruebas con `bun:test` (API compatible con Vitest, sin instalar nada); SIC leído desde JSON (UTF-8); Overture sin taxonomía no se emite | [C] | Aprobado por el usuario el 2026-12-05; ver AGENTS.md «Comandos». Vitest y Zod se adoptan al iniciar la aplicación |
| 2026-12-05 | Ajustes de normalización: tolerancia costera de 300 m con evidencia de la fuente, categorías dudosas de Overture a pendiente, `motivos_estado` como lista y `municipio_metodo` | [C] | Aprobado por el usuario; §3.1 |
| 2026-12-05 | Detección de coincidencias sin fusión: candidatos por proximidad (≤ 250 m) e identificadores comerciales; niveles alta/probable/ambigua con evidencias y motivos; nombre + cercanía como base, nunca un solo criterio; grupos con contradicciones no se fusionan; OSM solo consigo mismo | [P] | Umbrales calibrados con pares reales DENUE–Overture de teléfono único (mediana 20 m); `scripts/deduplicar/`, salida en `data/deduplication/` |
| 2026-12-05 | Consolidación del catálogo: solo coincidencias altas sin contradicciones entre DENUE, Overture y SIC; internas de una fuente exigen nombre equivalente y categoría no solo compatible; dependencias (oficina, bodega, VIP, turno…) no se fusionan; un grupo con dos registros de la misma fuente sin enlace directo, categorías incompatibles o municipios distintos no se fusiona; ID `lugar-` + sha256 del registro ancla (DENUE > SIC > Overture); campos por prioridad de fuente con procedencia, sin promediar coordenadas; un motivo pendiente solo se resuelve si otro registro aporta la evidencia que faltaba; OSM como catálogo aparte (`osm-`) | [P] | Detección aprobada; licencias de Overture verificadas por registro (`sources[].license`, sin datos OSM); `scripts/consolidar/`, `data/consolidated/REPORTE.md` |
| 2026-12-05 | Consolidación del catálogo aprobada | [C] | Sustituye el estado [P] de la entrada anterior |
| 2026-12-05 | Drizzle ORM y Drizzle Kit `1.0.0-rc.6` (versión exacta) en lugar de la rama estable 0.45/0.31: es la rama que la documentación oficial instala para PostgreSQL, trae el driver nativo `drizzle-orm/bun-sql` y su propio driver para Drizzle Kit (sin instalar `pg`), y evita migrar de 0.x a 1.0 con el esquema ya creado. Riesgo: RC, posibles cambios antes de 1.0 | [C] | Autorizado por el usuario (RC permitida por AGENTS.md); docs oficiales vía Context7 |
| 2026-12-05 | PostgreSQL 19.0 (`postgres:19.0-trixie`) en Docker Compose; volumen en `/var/lib/postgresql` (cambio de la imagen desde 18); puerto solo en 127.0.0.1; TypeScript 7.0.2 (`tsc`) para la comprobación estática; `@types/bun` 1.4.4 como el runtime | [C] | Versiones estables más recientes al 2026-12-05 |
| 2026-12-05 | *(Reemplazada por el modelo relacional del 2026-12-06.)* Esquema del catálogo: `places` (principal), `place_sources` (registros DENUE/Overture/SIC por lugar), `osm_places` (OSM aparte, sin claves al principal), `categories`, `municipalities`, `data_sources`; columnas para lo que se filtra (estado, categoría, municipio, coordenadas, intereses `text[]`) y JSONB para actividades, contacto, procedencia y conflictos; excluidos y coincidencias no consolidadas quedan en `data/consolidated/` | [C] | `src/db/schema.ts` |
| 2026-12-05 | Importación por recarga completa en una transacción (borrar e insertar en lotes de 500), sin ON CONFLICT para que un ID repetido aborte. **Sustituida** por la protección de asociaciones (fase 2 del enriquecimiento, más abajo) | [C] | `scripts/db/importar.ts` |
| 2026-12-05 | `noUncheckedIndexedAccess` desactivado (Bun lo sugiere; no es parte de `strict`): los scripts de datos de fase 0 aprobados no lo cumplen y no se reabren | [P] | Activarlo al escribir el código de la aplicación |
| 2026-12-05 | Datos de referencia fijos (proveedores y licencias, municipios, categorías) en una migración SQL personalizada de Drizzle Kit (`--custom`), idempotente (`on conflict do update`); se elimina `db:seed`. Edición y fecha de consulta de cada proveedor las escribe el importador desde los archivos importados. Conjuntos externos de gran volumen: siempre por scripts de importación | [C] | Revisión de simplicidad; regla en AGENTS.md |
| 2026-12-05 | `db:import` es carga inicial o reconstrucción, no sincronización: con catálogo no vacío exige `--reconstruir`. Pruebas de integración en `hangout_test` (`TEST_DATABASE_URL`), nunca en la base de desarrollo. Se quitan índices sin valor (estado de `places`, índices de `osm_places`) y se añade `osm_places_category_pair` | [C] | Revisión de simplicidad |
| 2026-12-05 | Script de revisión de coincidencias, registro de cambios por importador y sincronización incremental pospuestos hasta una necesidad concreta del MVP | [C] | Decisión del usuario; ROADMAP fase 2 |
| 2026-12-05 | Definición oficial del producto: **Plan B** (sustituye «¿Qué hacer?»); recomendaciones, no garantías; alternativas por actividad como parte central; catálogo como recurso, sin cobertura exhaustiva | [C] | Aprobado por el usuario; PROYECTO.md §2 y §4 |
| 2026-12-05 | Precios híbridos (publicado, estimado por establecimiento o categoría, desconocido); desconocido ≠ gratuito; sin precios en tiempo real ni integraciones comerciales para precisión. Sustituye «excluir del generador si no hay estimación» por una decisión pendiente de la etapa del generador | [C] | Aprobado por el usuario; PROYECTO.md §6.2. Fuentes, rangos, frecuencia y almacenamiento [?] |
| 2026-12-05 | Horarios complementarios: publicado vs. duración estimada vs. horario sugerido; sin horario sigue siendo recomendable; nunca horarios inventados; cierres conocidos considerados | [C] | Aprobado por el usuario; PROYECTO.md §6.3 |
| 2026-12-05 | Eventos complementarios, no obligatorios; actualización diaria; sin boletos ni accesos; cartelera independiente pospuesta | [C] | Aprobado por el usuario; PROYECTO.md §6.5 |
| 2026-12-05 | Pruebas con `bun:test`; Vitest solo con necesidad concreta | [C] | Ya en AGENTS.md; sustituye las menciones a Vitest de PROYECTO.md §8.1 y §12 y de la nota «Vitest y Zod se adoptan al iniciar la aplicación» |
| 2026-12-05 | Precios: publicado, estimación específica, estimación por subcategoría o desconocido, con unidad de cobro; gastronomía con referencias propias por subcategoría a partir de muestras locales (presencial y delivery separados); recreación y cultura con precios específicos publicados; sin precios inventados | [C] | Aprobado por el usuario; PROYECTO.md §6.2. Sustituye «estimación por categoría» |
| 2026-12-05 | Horarios opcionales, nunca asignados por categoría; eventos con fecha conocida y ubicación identificable, hora y precio opcionales | [C] | Aprobado por el usuario; PROYECTO.md §6.3 y §6.5 |
| 2026-12-05 | Adquisición: datos abiertos, APIs gratuitas y scraping ligero de fuentes con reutilización permitida; sin convenios ni contacto con establecimientos; procedencia y fecha de comprobación; vigente/desactualizado/desconocido; sin scraping durante la generación de planes | [C] | Aprobado por el usuario; PROYECTO.md §7. Sustituye «acuerdos con recintos» (ROADMAP R2) |
| 2026-12-05 | Actualización automatizada: eventos cada 24 h, precios específicos y horarios cada 30 días, frecuencias configurables por fuente, tarea programada centralizada y última información válida ante fallos | [C] | Aprobado por el usuario; PROYECTO.md §7.2. Sustituye «precios y horarios: frecuencia pendiente» y el scheduler por importador |
| 2026-12-05 | Cierre de la adquisición experimental: All The Places (CC0) y SIC como primeras fuentes productivas de horarios y precios; sin nueva ronda de scraping masivo; extractor gastronómico pospuesto; referencias económicas propias por subcategoría con evidencia, en configuración versionada, y solo validadas en producción (provisionales solo en desarrollo y pruebas); precios y horarios desconocidos permitidos; eventos soportados sin proveedor activo al lanzamiento; sin incorporación automática de datos con permiso de reutilización sin confirmar; procedencia y fecha real de comprobación, nunca renovada al reutilizar datos antiguos | [C] | Aprobado por el usuario; [ROADMAP §0](ROADMAP.md#0-estado-actual-2026-12-06) con las fases 1–7 del enriquecimiento |
| 2026-12-05 | Calidad del catálogo: correcciones manuales como excepciones versionadas por ID de registro de origen (estable por fuente) aplicadas en la consolidación, con evidencia, sin modificar `data/normalized/`; fallan si el nombre o el dato corregido cambian en la fuente. Duplicados confirmados con fusión explícita, validada por licencia compatible, mismo municipio y categoría compatible; nunca con OSM (catálogo aparte). La distancia ≤ 500 m es una salvaguarda, no un criterio suficiente de coincidencia: un espacio geográficamente extenso puede justificar una excepción explícita a ese límite con evidencia suficiente. Los casos ambiguos se conservan para una revisión posterior. Una fusión cambia el `lugar-` del grupo cuando cambia el ancla (D3, fase 2) | [C] | Aprobado por el usuario el 2026-12-05 (fase 1 del enriquecimiento); [VIABILIDAD.md §12](VIABILIDAD.md#12-fase-1-calidad-del-catálogo-2026-12-05) |
| 2026-12-05 | Protección del catálogo y de sus asociaciones (D2/D3): asociaciones por registro de origen (`place_sources.record_id` u `osm_places.record_id`) con `ON DELETE NO ACTION/RESTRICT`, nunca por id de lugar; `db:import` inserta o actualiza y borra solo lo que ya no existe, y se bloquea si una asociación se perdería o no cumple la regla. Sustituye «Importación por recarga completa… sin ON CONFLICT» (los ID repetidos se rechazan antes de escribir) | [C] | Aprobado por el usuario el 2026-12-05 (fase 2 del enriquecimiento); [§3](#identificadores-y-asociaciones-con-el-catálogo-c) |
| 2026-12-05 | *(Horario en 7 posiciones reemplazado por días y franjas el 2026-12-06; el resto vigente.)* Almacenamiento del enriquecimiento: `opening_hours`, `prices` y `events` asociadas por registro de origen (`ON DELETE RESTRICT`); sin fila = desconocido (nunca cerrado ni gratuito); horario semanal local en 7 posiciones validado en código; precios en centavos con tipo, unidad y condición; eventos con fechas locales y, si la fuente publica hora, instantes coherentes con ellas; procedencia, `checked_on` y frecuencia por fuente (`data_sources.enrichment_refresh_days`) | [C] | Aprobado por el usuario (etapas 3.1 y 3.2); §3 |
| 2026-12-05 | Asociación de las sucursales de All The Places con el catálogo: evidencia independiente del nombre (teléfono, dirección, código postal, cercanía), sin contradicciones y con un único candidato; ante dudas no se asocia. Sustituye los umbrales experimentales de la investigación (150 m y similitud 0.6), que aceptaban casos con calle o número distintos | [C] | Aprobado por el usuario; [VIABILIDAD.md §14.2](VIABILIDAD.md#142-normalización) |
| 2026-12-05 | Importador del enriquecimiento manual, idempotente y transaccional, independiente de `db:import`: valida antes de escribir, nunca borra, no sustituye una observación por otra más antigua, no pisa lo conocido con lo desconocido y no renueva `checked_on` al reprocesar; sin escritura de eventos (sin fuente autorizada ni contrato) y con las fuentes autorizadas como constante del código | [C] | Aprobado por el usuario (etapa 3.4); §3 |
| 2026-12-05 | Protección del entorno: las pruebas de integración exigen una base aislada cuyo nombre termine en `_test`; el importador del enriquecimiento informa la base efectiva y con `--base=<nombre>` se niega a escribir en otra | [C] | Aprobado por el usuario tras un incidente de resolución de la URL sin consecuencias |
| 2026-12-06 | Importadores sobre el modelo relacional (rediseño, etapa 2): `db:import` sigue leyendo los NDJSON sin cambiarlos y transforma al importar. Tablas hijas del catálogo (procedencia, datasets, actividades OSM) se reconstruyen completas en la transacción; las de enriquecimiento (`opening_hours` y sus días y franjas, `prices`, `events`) y cualquier tabla futura con FK al catálogo están protegidas por registro de origen. Un ancla por lugar: la base admite a lo sumo una (índice parcial) y el importador exige exactamente una. Fechas de datasets: con zona horaria son un instante (`update_time`); sin zona y a medianoche (Foursquare, **inferido**: la fecha civil de la fuente) o solo fecha (OpenTravel, **inferido**) son una fecha civil (`update_date`); sin zona y con otra hora, o formato desconocido, es un error: no se supone una zona. Solo se descartan los duplicados exactos de datasets (6); dos observaciones distintas con el mismo identificador abortan. Sitio web: el seleccionado por la consolidación es el `primary` de `contacts.website` y debe coincidir con la procedencia `sitio_web`. Los horarios parciales reemplazan solo los días que la nueva observación conoce y la semana efectiva (guardada + nueva) se valida, incluido el traslape entre días consecutivos | [C] | Aprobado por el usuario (etapa 1 y resoluciones de la etapa 2) |
| 2026-12-06 | `place_source_datasets.id` es un identificador sustituto que se regenera cuando `db:import` reconstruye el catálogo (la tabla se vacía y se vuelve a llenar dentro de la misma transacción). Ninguna tabla lo referencia; la identidad funcional es `(record_id, dataset, provider_record_id)` (único, con NULL como valor comparable). No se conserva con sincronización incremental ni otro mecanismo: nada lo necesita | [C] | Aprobado por el usuario (etapa 3) |
| 2026-12-06 | **Rediseño relacional del modelo de datos, cerrado** (hito `milestone/relational-data-ready`): 18 tablas y 1 vista, 2 migraciones iniciales, 5 JSONB justificados y 4 arreglos de enumeraciones (ver §3 «Modelo relacional vigente»); sin `drizzle-kit push`. Equivalencia semántica con el modelo anterior comprobada dominio por dominio con las diferencias aprobadas (21 códigos postales recuperados y 23 inválidos a `NULL`; 6 duplicados exactos de datasets; fechas civiles sin zona; texto de licencia del SIC unificado; atribución oficial de OSM; dos textos descriptivos de `data_sources.overture` que citan la estructura nueva). Evidencia en [rediseno-equivalencia.md](rediseno-equivalencia.md) | [C] | Aprobado por el usuario (etapas 1 a 5 del rediseño) |
| 2026-12-06 | **Auditoría de la base de datos, cerrada** ([AUDITORIA-BD](AUDITORIA-BD.md)): el diseño relacional no cambia. Importador sin reescrituras inútiles (upsert condicional, `TRUNCATE` de las tres tablas hijas, anclas y fuentes solo si cambian) y tercera migración `*_integrity-checks` con seis `CHECK` (`named_or_pending` y `generic_name_reason` en `places` y `osm_places`, `places_reasons_resolved_disjoint`, `events_coords_range`). Descartadas y pospuestas: ver el documento | [C] | Aprobado por el usuario; `src/db/schema.ts`, `scripts/db/importar.ts` |
| 2026-12-06 | **Planificación funcional del MVP**: plantillas de experiencias compuestas por ranuras (configuración TypeScript, sin tablas), selección por niveles discretos con desempate reproducible, combinación voraz acotada, tres estados de compatibilidad económica y horaria, reservas orientativas de traslado, escalera de novedad, alternativas bajo demanda, personalización estricta y mapa complementario. Sustituye el criterio anterior de «plan ajustado», el servicio de rutas y la IA desde el MVP | [C] | Aprobado por el usuario; [PRODUCTO.md §2–§3](PRODUCTO.md#2-flujos). Parámetros numéricos: hipótesis [P] |
| 2026-12-06 | IA y proveedores externos de rutas fuera del MVP inicial; Haversine rotulado como línea recta | [C] | Aprobado por el usuario; sustituye la entrada de IA del 2026-12-03 y el uso de rutas de [PROYECTO.md §6.3](../PROYECTO.md#63-tiempo-horarios-y-desplazamiento) |
| 2026-12-06 | Planes compartidos sin persistencia: enlace autocontenido y versionado, referencias por `record_id`, firma HMAC-SHA256 nativa; sin `shared_plans`, sin tablas nuevas, sin caducidad ni revocación | [C] | Aprobado por el usuario; sustituye el identificador aleatorio persistido y el *snapshot* de PRODUCTO §2.3 y de PROYECTO §8.3. Formato condicionado a la estabilidad de referencias y a la revisión legal |
| 2026-12-06 | Bun como runtime de desarrollo, compilación, pruebas y producción, con el adaptador oficial `@astrojs/node` (standalone, `output: 'server'`) y `drizzle-orm/bun-sql`; comandos de Astro con `bun --bun`; sin sesiones de Astro | [C] | Aprobado tras una prueba técnica desechable (Windows, Bun 1.4.4; sandbox eliminado). Docker real pendiente |
| 2026-12-06 | TypeScript 7.0.2 con `tsc`; sin `astro check`, sin regresión a TS 6, sin RC ni herramientas experimentales; limitación de los `.astro` registrada | [C] | Aprobado por el usuario (opción 1); [§2.3](#23-limitación-conocida-tipos-en-archivos-astro-c) |
| 2026-12-06 | Zod 4.6.7 como dependencia directa para contratos independientes de Astro; estructura `src/{db,config,features/contratos,features/plan,actions,pages,components}`; dominio independiente de Astro, React y PostgreSQL | [C] | Aprobado por el usuario; [§2](#2-módulos-y-fundaciones) |
| 2026-12-06 | Motor: cargadores `cargarCandidatos` y `cargarPorRef`, `evaluar` separado de `admitir`, validación de operaciones distinta de la evaluación de su resultado, hash FNV-1a para el desempate, presupuesto determinista de trabajo y estados de respuesta diferenciados | [C] | Aprobado por el usuario (bloque B); [§4](#4-motor-de-recomendaciones) |
| 2026-12-06 | Cliente: una isla React principal con `useState` y un `useReducer` acotado a la búsqueda, historial con `pushState`/`popstate` sin datos en `history.state`, siete Actions, serialización de las operaciones que modifican la memoria; sin librerías de estado, formularios o navegación y sin almacenamiento del navegador | [C] | Aprobado por el usuario (bloque C); [§5](#5-interfaces) |
| 2026-12-06 | Mapa: Leaflet 1.9.4 con API directa y carga bajo demanda; teselas OSM estándar solo provisionales; sin abstracciones de proveedor | [C] | Aprobado por el usuario; proveedor definitivo y política de referencia pendientes |
| 2026-12-06 | Dirección visual: sobria, cálida y utilitaria; tipografía del sistema (texto principal de 18 px, secundario de 16 px); paleta propia con tokens semánticos en `@theme` de Tailwind; sin sistema de diseño, UI kit, biblioteca de componentes ni dependencias nuevas | [C] | Aprobado por el usuario; [DESIGN.md](DESIGN.md). Valores concretos por comprobar al implementar |
| 2026-12-06 | Consolidación documental y roadmap de nueve fases (F1–F9): F4 depende funcionalmente de F3 (reutiliza el evaluador); condiciones de lanzamiento clasificadas (legal, teselas, abuso, Docker real, interfaz y accesibilidad, calibración suficiente y límites validados; decisión expresa sobre la cobertura económica; aceptación explícita del riesgo de `record_id` antes de publicar compartir; tipos en `.astro` no bloqueante); WIP retirado; PROYECTO §2 ajustado (personas y menores; márgenes orientativos de traslado) | [C] | Aprobado por el usuario; [ROADMAP §1 y §3](ROADMAP.md#1-fases-de-implementación-del-mvp) |
| 2026-12-06 | **F1, fundaciones**: el arranque de producción carga `src/config/arranque.ts` con `--preload` (falla al iniciar si no hay conexión; en F1 solo se exige la base de datos); límite de 64 KB también en `bodySizeLimit` del adaptador; `db:up` levanta solo PostgreSQL; en Compose, `DATABASE_URL` se compone desde las variables `PG*` con las credenciales codificadas; contenedor con usuario `bun` e `init: true`; Bun 1.4.4 (existe 1.4.5; se mantiene la versión probada) | [C] | Aprobado por el usuario (plan de F1); `init: true` y las variables `PG*` surgieron al implementar; [§2.2](#22-runtime-dependencias-y-despliegue-c) |
| 2026-12-06 | **Correcciones de F1 tras auditoría contra la documentación oficial**: la conexión deja de componer `DATABASE_URL` y usa la lectura nativa de `PG*` de Bun SQL (sustituye lo indicado en la fila anterior); `start` fija `NODE_ENV=production`; `typecheck` ejecuta `astro sync` antes de `tsc`; Tailwind limitado a `src/` | [C] | Aprobado por el usuario; [§2.2](#22-runtime-dependencias-y-despliegue-c) |
| 2026-12-06 | La guarda de las pruebas de integración valida la base **efectiva** (`new SQL({ url }).options.database`, sin conectar) y aborta si difiere de la de `TEST_DATABASE_URL`: con `PGDATABASE` o `?dbname=`, las pruebas escribían y borraban en otra base y aun así pasaban (reproducido en un PostgreSQL desechable) | [C] | Aprobado por el usuario; amplía la protección del 2026-12-05 |
| 2026-12-06 | Importaciones entre carpetas con un alias por módulo en `tsconfig.json`, sin alias a la raíz | [C] | Pedido por el usuario; [§2.1](#21-estructura-y-reglas-firmes-c) |
| 2026-12-06 | Variables del servidor declaradas en `env.schema` (`astro:env`) como secretos opcionales; la regla «`DATABASE_URL` o `PG*`» sigue en `src/config/entorno.ts` y el código que corre fuera de Astro sigue con `process.env` (sustituye «los secretos se leen con `process.env`») | [C] | Aprobado por el usuario; [§2.1](#21-estructura-y-reglas-firmes-c) |
| 2026-12-06 | **F2, cobertura**: copia versionada de los polígonos del INEGI y funciones geométricas compartidas con la normalización (sin cambiar sus resultados); para el usuario, la tolerancia de 300 m solo frente a la línea de costa derivada del borde de la zona, sin franjas de latitud, PostGIS ni bibliotecas geométricas | [C] | Condiciones del usuario al aprobar F2; [§3.2](#32-cobertura-de-la-ubicación-y-acceso-de-la-aplicación-c) |
| 2026-12-06 | **F2, acceso a datos**: cliente de solo lectura propio (`default_transaction_read_only`, pool 5, 5 s de conexión y 5 s por consulta, provisionales), consultas en serie por catálogo, ambos catálogos habilitados por configuración y filtro por subcategorías (únicas en el vocabulario) en lugar de pares categoría/subcategoría. El arranque ejecuta `select 1` | [C] | Aprobado por el usuario; [§3.2](#32-cobertura-de-la-ubicación-y-acceso-de-la-aplicación-c) |
| 2026-12-06 | **Puntos de referencia**: lista cerrada de subcategorías, con estado recomendable o contextual (ser punto de referencia no hace recomendable a un lugar); `recinto_espectaculos` fuera por mezclar salones, academias y cafés; se unifican solo los de igual catálogo, subcategoría y nombre a ≤ 100 m (en el catálogo, los repetidos están a ≤ 60 m o a ≥ 149 m) | [C] categorías; [P] exclusión y umbral | Categorías aprobadas por el usuario; [PRODUCTO §2.1](PRODUCTO.md#21-generar-planes-flujo-principal-c) |
| 2026-12-06 | **Controlador, Servicio y Repositorio con inyección de dependencias**, obligatorio: controlador en las Actions, `CatalogoServicio` para la lógica de negocio y `CatalogoRepositorio` como único acceso a la base; clases con dependencias por constructor, a mano, sin contenedor ni librería; el dominio sigue siendo de funciones puras. Sustituye «sin clases ni inyección de dependencias», `datos.ts` y la restricción sobre `servicio.ts` de las entradas de estructura, motor y F2 | [C] | Decisión del usuario; [§2.1](#21-estructura-y-reglas-firmes-c) |
| 2026-12-06 | **F3, evaluador**: `evaluar` calcula itinerario, costos y hallazgos de una experiencia ya armada y devuelve resultado parcial si falta ubicación o duración; una experiencia vacía es incompatible. Recorte voraz de la última actividad flexible a la primera, re-simulando cada candidato. Omitir opcionales e integrar el servicio queda para F4; la Action, para F5 | [C] | Aprobado por el usuario; [§4](#4-motor-de-recomendaciones) |
| 2026-12-06 | **F3, reglas y parámetros**: «Sin costo previsto» solo para OSM, por etiqueta y con exclusiones, después de las referencias económicas; aplicabilidad antes que conversión de tarifas; certeza por conteo de desconocidos; máximo una comida y un café o postre; catálogos sin mezclar dentro de una experiencia (`mezclarCatalogos: false`, provisional hasta la revisión legal); duraciones, franjas y límites provisionales | [C] | Aprobado por el usuario; [PRODUCTO §3.5 y §5](PRODUCTO.md#35-economía) |
| 2026-12-06 | **F4, inicio**: la generación vive en `dominio/generar.ts` y `PlanServicio`; `evaluar` es la única fuente de validez. Con varias opcionales se prueba cada omisión individual antes de quitarlas todas; una tanda incompleta con combinaciones pendientes por un tope devuelve `limite_de_busqueda`. Familias, horas, subcategorías y topes son valores iniciales [P] por validar con el catálogo | [C] reglas; [P] valores | Aprobado por el usuario; [ROADMAP F4](ROADMAP.md#f4-motor-generación) |
| 2026-12-06 | **F4, tandas**: antes de combinar se descarta lo que ni solo puede entrar (zona, dinero, duración mínima); las plantillas se turnan, con un máximo de evaluaciones seguidas, para que una que falla no gaste todo el presupuesto, que cuenta llamadas a `evaluar`, y se retoman mientras quede; las de igual afinidad buscan su plan antes de ordenarlos (variedad de familias, compacidad por banda del tramo más largo, certeza, franja preferente y sorteo); la semilla se devuelve y, si no llega, se crea; los intereses se leen de `category_interests` y solo ordenan | [P] | Implementado, pendiente de revisión; [ROADMAP F4](ROADMAP.md#f4-motor-generación) |
| 2026-12-06 | **F4, memoria y «Generar más»**: la memoria guarda las referencias tal como se mostraron y el servicio las resuelve con `cargarPorRef`; el ancla de una experiencia es el lugar de su primera ranura obligatoria; los peldaños 1 a 4 ordenan dentro de cada nivel de afinidad y el 5 solo entra cuando no queda nada más; los intereses ya mostrados cuentan como representados; la semilla se deriva con el número de generación; la última tanda se recorta al cupo de la memoria. La forma y los límites de la memoria recibida se validan en el contrato de F5 | [P] | Implementado, pendiente de revisión; [PRODUCTO §3.7](PRODUCTO.md#37-combinación-diversidad-memoria-y-alternativas) |
| 2026-12-06 | **F4, alternativas por parada**: «misma actividad» es compartir alguna actividad de su subcategoría (`category_activities`; no se usan las explícitas de OSM). Orden: misma actividad, recomendable antes que contextual, afinidad, banda del tramo más largo hacia las paradas vecinas (o el origen) y sorteo con la semilla de la búsqueda. Se evalúa a la hora de inicio del plan; las demás paradas conservan lugar y orden. Pueden cambiar de hora, pero se descarta el reemplazo que reduzca la duración efectiva de alguna respecto del plan actual, sea por un cierre o por el tiempo máximo. Como `evaluar` acorta primero las últimas flexibles, puede descartarse un reemplazo que habría cabido acortando la parada nueva. Si una parada que se conserva ya no es válida, no hay alternativas. Hasta 3, con el presupuesto de evaluaciones de la generación | [C] duración de las conservadas; [P] resto | Regla de duración decidida por el usuario; lo demás, pendiente de revisión; [PRODUCTO §3.7](PRODUCTO.md#37-combinación-diversidad-memoria-y-alternativas) |
| 2026-12-06 | **F4, opcionales y orden nocturno**: una opcional se filtra antes de combinarse (interés nuevo sobre lo ya elegido, o cercanía a sus vecinas y sorteo FNV-1a por semilla, obligatorias y ranura; parámetros en `PARAMETROS.opcionales`). El orden nocturno actúa solo en salidas de 19:00 a antes de 06:00 (`PARAMETROS.ordenNocturno`; sin efecto con fecha sin hora) y es una ordenación estable de la tanda ya elegida: no cambia qué planes salen ni usa pesos; un horario contradictorio cuenta como desconocido. Las alternativas por parada no aplican la regla de opcionales. Topes aprobados; 500 m y 50 % quedan como valores iniciales | [C] | Decidido por el usuario con las mediciones de [CALIBRACION-F4](CALIBRACION-F4.md) |
| 2026-12-06 | **F4, filtro previo**: se conserva y comparte con `evaluar` solo las reglas que juzgan un lugar por sí solo; presupuesto con dinero y tiempo máximo siguen siendo cotas propias, porque `evaluar` los aplica a totales del itinerario | [C] | Aprobado por el usuario; [§4](#4-motor-de-recomendaciones) |
| 2026-12-06 | **F4, presupuesto de trabajo**: cuenta solo llamadas a `evaluar`; no se implementan el conteo de intentos y exploraciones parciales ni el reloj de seguridad previstos en el diseño del bloque B | [C] | Aprobado por el usuario; [§4](#4-motor-de-recomendaciones) |
| 2026-12-06 | **Certeza por proporción**: costos y horarios desconocidos entre los aplicables (dos por actividad), en la misma posición del orden. Sustituye al conteo decidido en F3, que penalizaba cada actividad añadida | [C] | Aprobado por el usuario; [PRODUCTO §3.4](PRODUCTO.md#34-selección-y-orden-de-candidatos) |
| 2026-12-06 | **F5, Action `generar`**: contrato estricto en `src/features/contratos/` (una clave de más se rechaza); la fecha y la hora se juzgan con el reloj del servidor en `America/Monterrey`; un punto de referencia llega solo como `ref` y `PlanServicio` resuelve sus coordenadas y su elegibilidad (`punto_no_disponible`); DTO sin estado de uso, evidencia de clasificación ni diagnósticos; un fallo del servidor responde un error genérico y registra solo su código, porque el original lleva la consulta y sus parámetros | [C] | Aprobado por el usuario; [§5](#5-interfaces) |
| 2026-12-06 | **F5, límites y contrato**: contratos estrictos (un campo de más es un 400); límites de [PRODUCTO §5](PRODUCTO.md#5-parámetros-provisionales-y-pendientes), centralizados en `src/config/entrada.ts` (memoria, en `parametros.ts`); una hora indicada ya transcurrida, o una fecha sin hora igual o anterior a hoy, responde `hora_expirada` desde `PlanServicio` (estado 200, sin consultas, planes, memoria ni otra fecha); una fecha mal formada o fuera del horizonte es un 400; las referencias admiten solo los caracteres de los `record_id`; dirección, contacto y detalle del lugar se difieren a F6; las respuestas no llevan atribuciones, que se muestran en la interfaz antes de publicar ([LICENCIAS](LICENCIAS.md#pendientes-antes-de-publicar-)) | [C] | Aprobado por el usuario (la forma de las referencias, derivada del límite de 64 KB y de un 500 reproducido); [§5](#5-interfaces) |
