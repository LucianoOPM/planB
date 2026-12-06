# Respaldos del catálogo (hito `milestone/catalog-ready`, 2026-12-05)

Los datos no se versionan (`.gitignore`). Los respaldos son de **tres clases**: del esquema anterior (hito `milestone/catalog-ready` y fases del enriquecimiento, 2026-12-05), anteriores al rediseño relacional (2026-12-06) y del modelo relacional vigente. Git conserva solo sus sumas SHA-256, para comprobar una copia restaurada:

- [data/MANIFIESTO.sha256](../data/MANIFIESTO.sha256): los 173 archivos de `data/raw/`, `data/normalized/`, `data/deduplication/` y `data/consolidated/`.
- [data/RESPALDOS.sha256](../data/RESPALDOS.sha256): los volcados de PostgreSQL de `data/respaldos/`.

| Respaldo | Contenido |
|---|---|
| `data/respaldos/hangout_antes_fase2_2026-12-05.dump` | Base de desarrollo antes de la fase 2 (catálogo anterior a la fase 1: 14,405 lugares, 16,014 registros, 361 OSM) |
| `data/respaldos/hangout_catalog-ready_2026-12-05.dump` | Base de desarrollo del hito: 14,342 lugares (7,231 recomendables, 2,439 contextuales, 4,672 pendientes), 15,974 registros, 357 OSM, datos de referencia y 3 migraciones. Restauración comprobada en una base temporal |
| `data/respaldos/hangout_antes_fase3_2026-12-05.dump` | Base de desarrollo antes de aplicar las migraciones del enriquecimiento (mismo catálogo del hito, 3 migraciones, sin tablas de enriquecimiento) |
| `data/respaldos/hangout_antes_importar-enriquecimiento_2026-12-05.dump` | Base de desarrollo antes de importar el enriquecimiento: catálogo del hito, 5 migraciones y las tablas de enriquecimiento vacías (igual contenido que `hangout_fase3-esquema`) |
| `data/respaldos/hangout_enriquecimiento-importado_2026-12-05.dump` | Base de desarrollo tras `bun run enriquecer:importar`: catálogo idéntico al del hito más 42 horarios y 7 precios (SIC, All The Places y OSM), 0 eventos y 5 migraciones |
| `data/respaldos/hangout_fase3-esquema_2026-12-05.dump` | Base de desarrollo tras aplicar las 5 migraciones: catálogo idéntico al del hito más las tablas `opening_hours`, `prices` y `events` vacías y las fuentes `alltheplaces` y frecuencias. Restauración comprobada en una base temporal |

**Anteriores al rediseño relacional y del modelo vigente (2026-12-06):**

| Respaldo | Contenido |
|---|---|
| `data/respaldos/hangout_antes_rediseno_2026-12-06.dump` | `hangout` justo antes de reconstruirla: **esquema anterior** (5 migraciones `20261205183301_catalogo` … `20261206030305_seed-enrichment-sources`; commit `21e0859`, hito `milestone/data-ready`), 14,342 lugares, 15,974 registros, 357 OSM, 42 horarios, 7 precios. Restauración y contenido comprobados |
| `data/respaldos/hangout_test_antes_rediseno_2026-12-06.dump` | `hangout_test` antes de reconstruirla: esquema anterior, 5 migraciones y filas sintéticas de pruebas (2 lugares). Restauración y contenido comprobados |
| `data/respaldos/hangout_modelo-relacional_2026-12-06.dump` | `hangout` con el **modelo relacional vigente**: 18 tablas y una vista, 2 migraciones (`20261206060502_init`, `20261206060505_seed-reference-data`); mismos conteos que el catálogo anterior, con 57,936 procedencias, 19,271 datasets y 253 días y franjas. Restauración y contenido comprobados |

**Recuperar un respaldo histórico.** Un volcado de esquema anterior solo es coherente con el código de su hito: con `git worktree add <ruta> milestone/data-ready` (o el commit indicado) se obtienen las migraciones, el esquema y los importadores que le corresponden; restaurarlo en una base temporal y trabajar desde ese árbol. Con el código actual solo se restauran los del modelo relacional. Los respaldos nunca se eliminan.

Las rutas son relativas a la raíz del repositorio. Copiar `data/raw/`, `data/normalized/`, `data/deduplication/`, `data/consolidated/` y `data/respaldos/` a un medio independiente; `data/raw/` es lo único que no se puede volver a descargar igual (OSM se consulta en vivo, la versión 2026-11-18.0 de Overture puede retirarse y el DENUE se actualiza).

## Verificar la integridad

Desde la raíz del repositorio, con los datos en su lugar (Git Bash, Linux o macOS):

```bash
sha256sum -c data/MANIFIESTO.sha256
sha256sum -c data/RESPALDOS.sha256
```

Cada línea debe decir `OK`. En PowerShell, un archivo suelto: `(Get-FileHash <ruta> -Algorithm SHA256).Hash` y compararlo (sin distinguir mayúsculas) con su línea del manifiesto. `.gitattributes` mantiene los manifiestos con fin de línea LF, que `sha256sum -c` necesita.

## Restaurar los datos

Copiar las carpetas del respaldo a `data/` en la raíz del clon, conservando la estructura, y verificar con los comandos anteriores. Con `data/consolidated/` basta para cargar PostgreSQL (`bun run db:import`).

## Restaurar PostgreSQL

Requiere `.env` (copia de `.env.example`) y el contenedor en marcha (`bun run db:up`). El volcado está en formato personalizado de `pg_dump` (`-Fc`) y se restaura con el `pg_restore` de la misma imagen, `postgres:19.0-trixie`. Esto **reemplaza** la base de desarrollo (Git Bash; `MSYS_NO_PATHCONV=1` evita que convierta las rutas del contenedor):

```bash
export MSYS_NO_PATHCONV=1
docker compose cp data/respaldos/hangout_catalog-ready_2026-12-05.dump db:/tmp/r.dump
docker compose exec db sh -c 'dropdb -U "$POSTGRES_USER" --if-exists "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB" && pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --exit-on-error /tmp/r.dump && rm /tmp/r.dump'
```

Restaurar sobre la base de desarrollo reemplaza su contenido: úsese `hangout_modelo-relacional_2026-12-06.dump` con el código actual (los demás, según el párrafo anterior). Comprobar después con `bunx drizzle-kit generate` («No schema changes») y los conteos de la tabla anterior. Alternativa sin volcado, la habitual: base vacía, `bun run db:migrate`, `bun run db:import` y `bun run enriquecer:importar -- --base=hangout` con `data/consolidated/` y `data/enrichment/` restaurados.

## Herramientas para regenerar el catálogo

Orden y comandos en [AGENTS.md «Comandos»](../AGENTS.md#comandos):

- `data/raw/`: descargas documentadas en [VIABILIDAD.md §10](VIABILIDAD.md#10-datos-crudos-descargados-paso-2) y consultas en `research/osm/` y `research/overture/`.
- Bun 1.4.4 (`bun install` fija el resto en `bun.lock`).
- DuckDB CLI v2.0.1 con la extensión `spatial` (externo, no versionado), solo para `scripts/normalizar/` (shapefile del INEGI y Parquet de Overture).
- Docker con `postgres:19.0-trixie` (`compose.yaml`) para la base.
- `sha256sum` (GNU coreutils, incluido en Git Bash) o `Get-FileHash` de PowerShell para verificar.

Sin `data/raw/` no se puede regenerar `data/normalized/`; con `data/normalized/` restaurado, `scripts/deduplicar/main.ts` y `scripts/consolidar/main.ts` regeneran el resto sin DuckDB, y el manifiesto permite comprobar que el resultado es idéntico.
