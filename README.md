# Plan B · `hangout-app`

Plataforma web mobile-first de descubrimiento, recomendación y planificación de actividades recreativas, gastronómicas, sociales, culturales y de entretenimiento. Responde a «¿qué puedo hacer con mi tiempo libre, considerando mi presupuesto, ubicación, compañía y preferencias, y qué alternativas tengo si algo no sale como esperaba?». Cobertura inicial: Tampico, Ciudad Madero y Altamira (Tamaulipas, México).

Da recomendaciones, no garantías: cada plan incluye alternativas compatibles para cuando algo esté cerrado, lleno o no convenza. No es un directorio exhaustivo, una alternativa a Google Maps, un sistema de reservaciones ni una cartelera de eventos; no vende, no reserva y no garantiza precios, horarios ni disponibilidad.

## Estado

**Datos y base de datos completados.** Catálogo consolidado de lugares (DENUE, Overture y SIC; OSM aparte) importado en PostgreSQL con Drizzle sobre un **modelo relacional de 18 tablas y una vista** (rediseño cerrado el 2026-12-06, hito `milestone/relational-data-ready`; ver [docs/ARQUITECTURA.md §3](docs/ARQUITECTURA.md#3-datos)), con 2 migraciones iniciales y datos de referencia versionados. La planificación funcional, técnica y visual del MVP está aprobada y consolidada en la documentación (2026-12-06). De su implementación existen las fases **F1 a F4** (fundaciones, cobertura geográfica y lectura del catálogo, evaluador y generación de planes) y **F5** (Actions y estado del cliente), pendiente de su cierre; de la F6 están los contratos (F6.1), los fundamentos visuales (F6.2), la ubicación y el formulario (F6.3), los resultados (F6.4) y el detalle con sus alternativas y «Acerca de los datos» (F6.5); F6 sigue abierta (mapas y validación integral). **El planificador todavía no está completo:** `/` permite elegir el origen, pedir planes, ver su detalle y consultar otras opciones por parada, pero aún no hay mapa ni se pueden aplicar las alternativas. Las fases están en [docs/ROADMAP.md §1](docs/ROADMAP.md#1-fases-de-implementación-del-mvp). El enriquecimiento (horarios y precios publicados) está almacenado, normalizado e importado en forma manual: 42 horarios y 7 precios, con procedencia y fecha de comprobación; sin eventos ni referencias económicas validadas, y la tarea programada de actualización sigue pendiente. Ver [docs/ROADMAP.md](docs/ROADMAP.md#0-estado-actual-2026-12-06) y [docs/VIABILIDAD.md §14](docs/VIABILIDAD.md#14-fases-3-a-5-almacenamiento-normalización-e-importación-del-enriquecimiento-2026-12-05).

## Alcance

La definición oficial del producto está en [PROYECTO.md §2](PROYECTO.md#2-definición-del-producto), que es la fuente de verdad de las decisiones. El alcance del MVP, lo excluido y las reglas de negocio resumidas están en [docs/PRODUCTO.md](docs/PRODUCTO.md).

## Stack

Monolito modular: Astro (modo servidor, Astro Actions) + islas React, TypeScript estricto, Bun (runtime, paquetes, scripts y pruebas con `bun:test`), Tailwind CSS, PostgreSQL + Drizzle ORM, Zod, MapLibre GL JS (mapas bajo demanda, con teselas de OpenFreeMap; solo ellos necesitan WebGL 2) y Docker Compose. La aplicación se construye por fases. Versiones, detalle y justificación en [docs/ARQUITECTURA.md §2](docs/ARQUITECTURA.md#2-módulos-y-fundaciones).

## Documentación

| Archivo | Contenido |
|---|---|
| [PROYECTO.md](PROYECTO.md) | Documento maestro: definición del producto, decisiones y restricciones |
| [docs/PRODUCTO.md](docs/PRODUCTO.md) | Flujos, alcance de la primera versión y del MVP público, reglas de negocio, criterios de aceptación y parámetros provisionales |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) | Diseño modular, datos, motor, integraciones y registro de decisiones |
| [docs/VIABILIDAD.md](docs/VIABILIDAD.md) | Registro histórico de la investigación de fuentes de datos |
| [docs/LICENCIAS.md](docs/LICENCIAS.md) | Licencias y atribución de los datos, incluidos los extractos de terceros de este repositorio |
| [docs/RESPALDOS.md](docs/RESPALDOS.md) | Respaldos, sumas SHA-256 y restauración de datos y PostgreSQL |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Estado, fases de implementación del MVP, condiciones de lanzamiento y pendientes, riesgos y auditoría de alcance |
| [docs/DESIGN.md](docs/DESIGN.md) | Dirección visual aprobada, pantallas, estados y accesibilidad |
| [AGENTS.md](AGENTS.md) | Instrucciones para agentes de desarrollo |

## Arranque local

Requisitos: [Bun](https://bun.sh) (la versión de `@types/bun` en `package.json`), Docker y Git. Los comandos funcionan en PowerShell o Git Bash desde la raíz del repositorio. **Un clon limpio no contiene los datos** (`data/` y `research/samples/` no se versionan): los pasos 4 a 8 los necesitan; sin ellos, ver «Si no tienes los datos locales».

1. **Variables de entorno.** `Copy-Item .env.example .env` (en Git Bash, `cp .env.example .env`) y cambiar la contraseña en `POSTGRES_PASSWORD`, `DATABASE_URL` y `TEST_DATABASE_URL`. `DATABASE_URL` apunta a la base de desarrollo (`hangout`) y `TEST_DATABASE_URL` a otra base aislada (`hangout_test`); las pruebas se niegan a correr si su nombre no termina en `_test`. `.env` está ignorado por Git. Una contraseña con caracteres especiales va tal cual y entre comillas simples en `POSTGRES_PASSWORD`, y codificada en las dos URL (el comando está en `.env.example`).
2. **PostgreSQL.** `bun install`, `bun run db:up` (Docker, espera al healthcheck) y, una sola vez, `bun run db:test:create`.
3. **Migraciones.** `bun run db:migrate`: esquema, restricciones y vista (`*_init`), datos de referencia y proveedores (`*_seed-reference-data`) y seis `CHECK` de integridad (`*_integrity-checks`, [auditoría](docs/AUDITORIA-BD.md)), en ese orden, sobre la base vacía. El esquema se construye solo con migraciones; `drizzle-kit push` no es un mecanismo del proyecto.
4. **Catálogo base.** `bun run db:import` (requiere `data/consolidated/`; se genera con `scripts/consolidar/main.ts` o se restaura desde un respaldo, ver [docs/RESPALDOS.md](docs/RESPALDOS.md)). Es una carga inicial: con la base ya poblada exige `-- --reconstruir`, que la reemplaza conservando las asociaciones del enriquecimiento (o se bloquea). Informa la base efectiva y los conteos.

### Aplicación

Compilar y arrancar no necesitan los datos locales. Las búsquedas de `/` consultan el catálogo importado. Solo en desarrollo, `/muestra` enseña los componentes y los estados de resultados, detalle y alternativas con datos ficticios. `bun run start` sí exige PostgreSQL levantado. `bun scripts/medir/medir.ts` mide, sin escribir, las consultas de la aplicación sobre el catálogo importado.

| Comando | Qué hace |
|---|---|
| `bun run dev` | Servidor de desarrollo en http://localhost:4321 |
| `bun run build` | Compila a `dist/`. No exige variables de entorno |
| `bun run start` | Sirve lo compilado en modo producción. Sin `DATABASE_URL` (o las variables `PGHOST`, `PGUSER`, `PGPASSWORD` y `PGDATABASE`), o si la base no responde, no arranca |
| `docker compose up -d --build --wait app` | Construye la imagen y levanta la aplicación (usuario no privilegiado) junto a PostgreSQL, en http://localhost:4321 |

En Compose la aplicación se conecta con `POSTGRES_USER`, `POSTGRES_PASSWORD` y `POSTGRES_DB`; no usa las URL de `.env`. `bun run db:down` detiene también la aplicación. Las migraciones se aplican aparte, con `bun run db:migrate`.

### Enriquecimiento (horarios y precios)

Es manual, independiente de `db:import` y no debe ejecutarse antes del paso 4. Cada comando tiene sus requisitos:

| Paso | Comando | Requiere | Produce |
|---|---|---|---|
| 5. Archivos locales | (ya existentes) | `data/consolidated/`, `data/normalized/osm/osm_*.ndjson` y la caché de la investigación: `research/samples/enriquecimiento/atp/atp_zona.ndjson`, `sic/sic_fichas.ndjson`, `cache/atp/*.geojson` y `cache/sic/*.html` | — |
| 6. Fechas de adquisición | `bun run enriquecer:obtenido` | Los dos `.ndjson` de arriba (registro de la descarga) | `cache/atp/OBTENIDO.json` y `cache/sic/OBTENIDO.json`; falla si la fecha registrada no es única. Nunca crea una fecha nueva |
| 7. Normalizar | `bun run enriquecer:normalizar` | Pasos 4 a 6 | `data/enrichment/` (`opening_hours.ndjson`, `prices.ndjson`, `descartes.ndjson`, `resumen.json`, `REPORTE.md`); idempotente, sin tocar PostgreSQL |
| 8. Importar | `bun run enriquecer:importar -- --base=hangout` | Catálogo importado (el mismo con el que se normalizó), migraciones y `data/enrichment/` | Filas en `opening_hours` y `prices`; informa la base efectiva y un resumen. Repetirlo no cambia nada |

`--base=<nombre>` hace que el importador se niegue a escribir si la conexión apunta a otra base. Reprocesar una caché **no renueva** `checked_on`: solo una descarga nueva (los scripts con red de `research/enriquecimiento/`, `atp.ts` y `sic_fichas.ts`, registran su fecha) seguida del paso 6 produce fechas más recientes.

**Si no tienes los datos locales.** Sin las cachés o `data/enrichment/`, el catálogo funciona igual: los lugares quedan sin horario ni precio (desconocido, nunca cerrado ni gratuito). Opciones: restaurar un respaldo de PostgreSQL que ya los incluya (`hangout_enriquecimiento-importado_*.dump`, ver [docs/RESPALDOS.md](docs/RESPALDOS.md)), o regenerar las cachés con los scripts de la investigación (requieren red y `data/consolidated/`; índice en [research/enriquecimiento/LEEME.md](research/enriquecimiento/LEEME.md)) y repetir los pasos 6 a 8. `bun run enriquecer:importar` falla sin escribir nada si faltan archivos, están truncados o no coinciden con `resumen.json`.

### Inspección y pruebas

9. **Inspeccionar la base.** `docker compose exec db psql -U hangout -d hangout` (usuario y base de tu `.env`); por ejemplo `select source_id, count(*) from opening_hours group by 1;`. `bun run enriquecer:cobertura` imprime la cobertura real (observaciones frente a lugares únicos, por fuente, municipio y categoría) y `bunx drizzle-kit generate` (no destructivo) dice «No schema changes» si `src/db/schema.ts` coincide con las migraciones. `bunx drizzle-kit studio` abre Drizzle Studio sobre `DATABASE_URL` (https://local.drizzle.studio).
10. **Pruebas.** `bun run typecheck` y `bun run test` (las de PostgreSQL usan `TEST_DATABASE_URL`, se omiten si no está definida y abortan si `PGDATABASE` apunta a otra base; sin los datos locales se omite además una). `bun test` sin ruta añade 4 pruebas de la normalización experimental de `research/`, fuera del comando oficial.

**Desde una base vacía** (resumen): `bun run db:up` → `bun run db:test:create` → `bun run db:migrate` → `bun run db:import` → pasos 5 a 8 → `bun run enriquecer:cobertura`. Resultado esperado con los datos actuales: 14,342 lugares, 15,974 registros de origen, 357 lugares OSM, 57,936 procedencias por campo, 19,271 datasets de Overture, 42 horarios (253 días y franjas), 7 precios y 0 eventos.

Detalle de comandos en [AGENTS.md](AGENTS.md#comandos); licencias de los datos en [docs/LICENCIAS.md](docs/LICENCIAS.md); respaldos, verificación SHA-256 y restauración en [docs/RESPALDOS.md](docs/RESPALDOS.md).
