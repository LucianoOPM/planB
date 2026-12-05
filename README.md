# ¿Qué hacer? (nombre provisional) · `hangout-app`

Aplicación web mobile-first (instalable como PWA) que responde a «¿qué podemos hacer hoy, o en una fecha futura, con el dinero y el tiempo que tenemos?». A partir de ubicación, presupuesto, número de personas y restricciones opcionales, propone varios planes con actividades permanentes y eventos reales de Tampico, Ciudad Madero y Altamira (Tamaulipas, México).

No es un directorio, un chatbot, una red social, un sistema de reservas ni un marketplace. Informa y recomienda; no vende, no reserva y no garantiza disponibilidad.

## Estado

**Datos y base de datos completados.** Catálogo consolidado (DENUE, Overture y SIC; OSM aparte) importado en PostgreSQL con Drizzle, con migraciones y datos de referencia versionados. Aún no hay interfaz web, endpoints ni motor de recomendaciones. Ver [docs/ROADMAP.md](docs/ROADMAP.md).

## Alcance

El alcance del MVP, lo excluido y las reglas de negocio están en [docs/PRODUCTO.md](docs/PRODUCTO.md). La fuente de verdad de las decisiones es [PROYECTO.md](PROYECTO.md).

## Stack propuesto

Monolito modular: Astro (modo servidor) + islas React, TypeScript estricto, Bun (paquetes y scripts), Tailwind CSS, PostgreSQL + Drizzle ORM, Zod, Leaflet, Vitest y Docker Compose para la base de datos local. Detalle y justificación en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Documentación

| Archivo | Contenido |
|---|---|
| [PROYECTO.md](PROYECTO.md) | Documento maestro: visión, decisiones y restricciones |
| [docs/PRODUCTO.md](docs/PRODUCTO.md) | Flujos, alcance MVP, reglas de negocio, criterios de aceptación |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) | Diseño modular, datos, motor, integraciones y registro de decisiones |
| [docs/VIABILIDAD.md](docs/VIABILIDAD.md) | Investigación de fuentes (fase 0); pendiente de medición |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Fases, criterios de salida, riesgos y pendientes |
| [docs/DESIGN.md](docs/DESIGN.md) | Principios de UI, pantallas, estados y accesibilidad |
| [AGENTS.md](AGENTS.md) | Instrucciones para agentes de desarrollo |

## Arranque local

PostgreSQL en Docker y scripts con Bun: copiar `.env.example` a `.env` y cambiar la contraseña; luego `bun install`, `bun run db:up`, `bun run db:migrate` (incluye los datos de referencia) y `bun run db:import` (requiere `data/consolidated/`, no versionado). Detalle en [AGENTS.md](AGENTS.md#comandos); licencias de los datos en [docs/LICENCIAS.md](docs/LICENCIAS.md).
