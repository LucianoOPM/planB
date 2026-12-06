# Plan B · `hangout-app`

Plataforma web mobile-first (instalable como PWA) de descubrimiento, recomendación y planificación de actividades recreativas, gastronómicas, sociales, culturales y de entretenimiento. Responde a «¿qué puedo hacer con mi tiempo libre, considerando mi presupuesto, ubicación, compañía y preferencias, y qué alternativas tengo si algo no sale como esperaba?». Cobertura inicial: Tampico, Ciudad Madero y Altamira (Tamaulipas, México).

Da recomendaciones, no garantías: cada plan incluye alternativas compatibles para cuando algo esté cerrado, lleno o no convenza. No es un directorio exhaustivo, una alternativa a Google Maps, un sistema de reservaciones ni una cartelera de eventos; no vende, no reserva y no garantiza precios, horarios ni disponibilidad.

## Estado

**Datos y base de datos completados.** Catálogo consolidado de lugares (DENUE, Overture y SIC; OSM aparte) importado en PostgreSQL con Drizzle, con migraciones y datos de referencia versionados. Aún no hay interfaz web, endpoints ni motor de recomendaciones. Adquisición experimental de precios, horarios y eventos cerrada y aprobada; implementación del enriquecimiento en curso (fases 1, calidad del catálogo, y 2, protección de identificadores, cerradas y aprobadas). Ver [docs/ROADMAP.md](docs/ROADMAP.md).

## Alcance

La definición oficial del producto está en [PROYECTO.md §2](PROYECTO.md#2-definición-del-producto), que es la fuente de verdad de las decisiones. El alcance del MVP, lo excluido y las reglas de negocio resumidas están en [docs/PRODUCTO.md](docs/PRODUCTO.md).

## Stack propuesto

Monolito modular: Astro (modo servidor) + islas React, TypeScript estricto, Bun (paquetes, scripts y pruebas con `bun:test`), Tailwind CSS, PostgreSQL + Drizzle ORM, Zod, Leaflet y Docker Compose para la base de datos local. Detalle y justificación en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Documentación

| Archivo | Contenido |
|---|---|
| [PROYECTO.md](PROYECTO.md) | Documento maestro: definición del producto, decisiones y restricciones |
| [docs/PRODUCTO.md](docs/PRODUCTO.md) | Flujos, alcance MVP, reglas de negocio, criterios de aceptación |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) | Diseño modular, datos, motor, integraciones y registro de decisiones |
| [docs/VIABILIDAD.md](docs/VIABILIDAD.md) | Investigación de fuentes de datos |
| [docs/LICENCIAS.md](docs/LICENCIAS.md) | Licencias y atribución de los datos, incluidos los extractos de terceros de este repositorio |
| [docs/RESPALDOS.md](docs/RESPALDOS.md) | Respaldos, sumas SHA-256 y restauración de datos y PostgreSQL |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Estado, fases, criterios de salida, riesgos, pendientes y auditoría de alcance |
| [docs/DESIGN.md](docs/DESIGN.md) | Principios de UI, pantallas, estados y accesibilidad |
| [AGENTS.md](AGENTS.md) | Instrucciones para agentes de desarrollo |

## Arranque local

PostgreSQL en Docker y scripts con Bun: copiar `.env.example` a `.env` y cambiar la contraseña; luego `bun install`, `bun run db:up`, `bun run db:migrate` (incluye los datos de referencia) y `bun run db:import` (requiere `data/consolidated/`, no versionado). Detalle en [AGENTS.md](AGENTS.md#comandos); licencias de los datos en [docs/LICENCIAS.md](docs/LICENCIAS.md); respaldos, verificación SHA-256 y restauración en [docs/RESPALDOS.md](docs/RESPALDOS.md).
