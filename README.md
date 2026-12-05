# ¿Qué hacer? (nombre provisional) · `hangout-app`

Aplicación web mobile-first (instalable como PWA) que responde a «¿qué podemos hacer hoy, o en una fecha futura, con el dinero y el tiempo que tenemos?». A partir de ubicación, presupuesto, número de personas y restricciones opcionales, propone varios planes con actividades permanentes y eventos reales de Tampico, Ciudad Madero y Altamira (Tamaulipas, México).

No es un directorio, un chatbot, una red social, un sistema de reservas ni un marketplace. Informa y recomienda; no vende, no reserva y no garantiza disponibilidad.

## Estado

**Fase 0 — Viabilidad de datos (en preparación).** No hay aplicación ni dependencias; solo los scripts de normalización de datos de `scripts/normalizar/` (ver comandos en [AGENTS.md](AGENTS.md#comandos)). Ver [docs/ROADMAP.md](docs/ROADMAP.md).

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

Aún no aplica. Se documentará al cerrar la fase 1 (base técnica).
