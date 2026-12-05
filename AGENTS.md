# Instrucciones para agentes

## Fuentes de verdad

1. [PROYECTO.md](PROYECTO.md): decisiones, alcance y restricciones. Manda sobre todo lo demás.
2. [docs/PRODUCTO.md](docs/PRODUCTO.md): reglas de negocio y criterios de aceptación (AC-xx).
3. [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md): diseño y registro de decisiones.
4. [docs/ROADMAP.md](docs/ROADMAP.md): fase actual, criterios de salida, pendientes.
5. [docs/VIABILIDAD.md](docs/VIABILIDAD.md) y [docs/DESIGN.md](docs/DESIGN.md).

## Estado actual

Fase 0 (viabilidad), ejecutada paso a paso con aprobación entre pasos. No hay aplicación, dependencias ni comandos. No instalar frameworks ni crear código de aplicación hasta que el usuario apruebe el cierre de la fase 0. Los scripts de `research/` deben ser pequeños, independientes y justificados.

Nombre técnico: `hangout-app`. Nombre provisional del producto: «¿Qué hacer?».

No registrar cuentas, generar claves ni activar servicios de pago sin autorización expresa del usuario.

## Comandos

Objetivos de la aplicación en [PROYECTO.md §11](PROYECTO.md#11-desarrollo-y-despliegue); documentar aquí solo comandos reales y probados.

Normalización de fase 0 (desde la raíz; requiere los crudos de `data/raw/` y DuckDB CLI con la extensión `spatial`, probado con v2.0.1 y no versionado):

- `DUCKDB_BIN=<ruta a duckdb.exe> bun scripts/normalizar/main.ts` (Git Bash; en PowerShell, `$env:DUCKDB_BIN` antes) — regenera `data/normalized/<fuente>/` (NDJSON, CSV, resumen) y `data/normalized/REPORTE.md`. Idempotente; no modifica `data/raw/`. Sin `DUCKDB_BIN` usa `duckdb` del PATH.
- `bun scripts/deduplicar/main.ts` — detecta coincidencias a partir de `data/normalized/` y escribe `data/deduplication/` (pares y grupos en NDJSON y CSV, `resumen.json`, `REPORTE.md`). No fusiona ni modifica la entrada; idempotente.
- `bun scripts/consolidar/main.ts` — consolida a partir de `data/normalized/` y `data/deduplication/coincidencias.ndjson` y escribe `data/consolidated/` (catálogo canónico NDJSON y CSV, `excluidos.ndjson`, `correspondencia.ndjson`, `no_consolidadas` NDJSON y CSV, `osm/` independiente, `resumen.json`, `REPORTE.md`). Valida IDs, procedencia, conteos e integridad de la entrada; idempotente.
- `bun test tests/` — pruebas de reglas críticas (normalización, detección de coincidencias y consolidación).

Entorno del equipo de desarrollo: Windows, Bun, Node, Docker y Git disponibles. **No hay Python**: no usar scripts `.py`.

## Reglas de trabajo

- Una fase a la vez; terminar con sus criterios de salida y pedir aprobación antes de la siguiente.
- No inventar lugares, eventos, precios, horarios, licencias, cuotas ni resultados de consultas. Si no se ha medido, escribir «pendiente».
- Distinguir siempre decisión confirmada **[C]**, propuesta **[P]** y pendiente **[?]**.
- Registrar decisiones técnicas nuevas en [ARQUITECTURA.md §8](docs/ARQUITECTURA.md#8-registro-de-decisiones).
- Enlazar secciones de `PROYECTO.md` en lugar de copiarlas.

## Restricciones técnicas

- Stack: Astro (servidor) + React en islas, TypeScript estricto, Bun, Tailwind, PostgreSQL, Drizzle, Zod, Leaflet, Vitest, Docker Compose.
- Prohibido en el MVP: Next.js, NestJS, Redis, PostGIS, Better Auth, LangChain, bases vectoriales, colas, Kubernetes, microservicios.
- Sin cuentas, autenticación, portal comercial ni tablas/endpoints para funciones futuras.
- Sin abstracciones prematuras: ni repositorios genéricos ni interfaces de proveedor con un solo proveedor.
- Dinero en centavos enteros; nunca `number` con decimales para montos.
- Fecha y hora en `America/Monterrey`.
- La IA nunca calcula ni afirma precios, horarios, distancias o disponibilidad; su salida se valida con Zod y se revalida con el motor.
- Coordenadas del usuario: nunca persistir, registrar, enviar a la IA ni incluir en enlaces.
- Secretos solo en variables de entorno del servidor; `.env.example` sin valores reales.
- Respetar licencias y términos de cada fuente; no extraer de redes sociales sin autorización.

## Convenciones

- Documentación y textos de UI en español neutro (es-MX para formatos).
- Commits en formato Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`…).
- Pruebas de dominio con Vitest y fixtures sintéticos en `tests/`, nunca mezclados con el catálogo real.
