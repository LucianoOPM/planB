# Arquitectura

Base: [PROYECTO.md §8–§11](../PROYECTO.md#8-arquitectura). Aquí se resume lo necesario para implementar y se registran las decisiones técnicas a medida que se tomen.

Leyenda: **[C]** confirmada · **[P]** propuesta técnica · **[?]** pendiente de validación.

## 1. Forma del sistema

Monolito modular en un solo repositorio **[C]**: una aplicación Astro en modo servidor (páginas, Actions y endpoints), islas React solo donde haya interacción, PostgreSQL como persistencia y scripts de importación independientes ejecutados por un scheduler externo. Sin microservicios, sin API pública extensa, sin separar frontend y backend.

```mermaid
flowchart TD
    S[Fuentes externas autorizadas] --> I[Scripts de importación · Bun]
    I --> D[(PostgreSQL)]
    U[Web responsive / PWA] --> A[Astro: Actions y endpoints]
    A --> M[Motor de recomendaciones]
    D --> M
    M --> R[Proveedor de rutas]
    M --> L[LLM opcional]
    M --> V[Validación determinista]
    V --> A
```

## 2. Módulos

Estructura orientativa en [PROYECTO.md §8.2](../PROYECTO.md#82-estructura-orientativa) **[P]**. Reglas que sí son firmes **[C]**:

- Las reglas de negocio (presupuesto, horarios, diversidad) son funciones puras en `src/features/*`, sin importar Astro ni la base de datos, para probarlas con Vitest.
- Componentes y Actions solo orquestan: validan con Zod, llaman al dominio, devuelven resultado.
- Sin repositorios genéricos, capas abstractas ni interfaces de proveedor hasta que exista un segundo proveedor real.
- Tipos inferidos de Drizzle y Zod; no duplicarlos a mano.

## 3. Datos

Modelo conceptual en [PROYECTO.md §8.3](../PROYECTO.md#83-modelo-de-datos-preliminar) **[P]**. Se diseña en la fase 2 con la evidencia de la fase 0. Criterios ya fijados **[C]**:

- Montos en centavos enteros (`integer`/`bigint`), moneda explícita.
- Referencias polimórficas (precio de actividad **o** evento) con dos FK opcionales y `CHECK` de exclusividad.
- Índices en municipio, categoría, fechas de evento e identificadores externos; unicidad `(fuente, id_externo)` para importación idempotente.
- Nada de tablas de usuarios, organizadores o pagos.
- Solo se persisten datos externos cuyos términos lo permitan; aplica también a los snapshots de `shared_plans`.

Observaciones para la fase 2 **[P]**:

- **[C]** Zona horaria: constante `America/Monterrey` durante el MVP; sin columna en `cities`.
- **[C]** Datos manuales: archivos versionados (CSV/YAML) importados por script, solo como mecanismo **auxiliar**. La operación habitual debe ser automatizada (datos abiertos, APIs, carteleras autorizadas, IA con búsqueda y extracción).
- `places` y `activities` podrían fusionarse si la fase 0 muestra que casi todos los lugares tienen una sola actividad.
- Estado de un registro importado: distinguir `no_observado`, `cerrado_confirmado` y `error_sincronizacion` ([§7.1](../PROYECTO.md#71-importación)).

## 4. Motor de recomendaciones

Pipeline en [PROYECTO.md §9](../PROYECTO.md#9-motor-de-recomendaciones-e-ia) **[C]**: validar → candidatos → combinaciones acotadas (greedy con semillas/plantillas; eventos de hora fija como anclas) → rutas → cálculo de costo y tiempo en código → puntuación y deduplicación → IA opcional → revalidación.

- Límites de candidatos y combinaciones configurables, ajustados midiendo **[P]**.
- La validación determinista es la última palabra: toda combinación, venga del algoritmo o de la IA, pasa por la misma función.
- Regenerar/reemplazar es sin estado: el cliente reenvía restricciones, IDs bloqueados e IDs ya mostrados; el servidor revalida todo y recalcula precios **[C]**.

## 5. Interfaces

- Astro Actions: generar, regenerar, reemplazar, compartir **[P]**.
- Páginas/endpoints: agenda, plan compartido **[P]**.
- Contrato orientativo `PlanRequest` en [PROYECTO.md §8.4](../PROYECTO.md#84-interfaces-funcionales); el esquema Zod será la fuente de verdad.

## 6. Integraciones

| Integración | Uso | Fallback obligatorio | Estado |
|---|---|---|---|
| Rutas (OpenRouteService u otro) | Distancia/tiempo para candidatos relevantes | Haversine + velocidad supuesta, rotulado como estimación | [?] proveedor |
| LLM | Combinaciones extra y textos | Planes del algoritmo sin IA | [?] proveedor |
| Teselas para Leaflet | Mapa | Lista sin mapa | [?] proveedor |
| Fuentes de catálogo | Importación por scripts | Conservar catálogo previo si falla | [?] ver [VIABILIDAD.md](VIABILIDAD.md) |

Coordenadas precisas del usuario: solo en memoria durante la solicitud; nunca a la IA, a registros ni a enlaces **[C]**.

## 7. Operación

- Desarrollo: Astro vía Bun; PostgreSQL en Docker Compose **[C]**.
- Producción: Dockerfile + PostgreSQL persistente; adaptador Node de Astro **[P]** (Bun como runtime de Astro no está decidido; verificar compatibilidad antes de instalar).
- Importaciones: scheduler externo; un candado (por ejemplo `pg_try_advisory_lock`) evita ejecuciones simultáneas del mismo importador **[P]**.
- Límites de abuso: sin Redis. Un limitador en memoria solo es válido con una única instancia; si se escala, usar el de la plataforma **[P]**.
- Respaldos de PostgreSQL y retención de planes compartidos: definir antes del lanzamiento **[?]**.

## 8. Registro de decisiones

Formato ligero: fecha, decisión, estado, motivo. Añadir al final; no reescribir entradas antiguas, marcarlas como sustituidas.

| Fecha | Decisión | Estado | Motivo / referencia |
|---|---|---|---|
| 2026-12-03 | Monolito modular Astro + React + TypeScript + Bun + PostgreSQL + Drizzle | [C] | PROYECTO.md §8 |
| 2026-12-03 | Sin cuentas, sin portal comercial, sin tablas para funciones futuras | [C] | PROYECTO.md §3 |
| 2026-12-03 | Montos en centavos enteros | [C] | PROYECTO.md §6.2 |
| 2026-12-03 | Regla conservadora de presupuesto (suma de máximos) | [P] | PROYECTO.md §6.2; validar con escenarios de fase 0 |
| 2026-12-03 | Adaptador Node para producción | [P] | PROYECTO.md §8.1; verificar en fase 1 |
| 2026-12-03 | Scripts de fase 0 sin dependencias (solo `fetch` y APIs de Bun), desechables | [P] | Evitar instalar dependencias antes de la fase 1 |
| 2026-12-03 | Las muestras crudas de fase 0 no se versionan | [P] | Términos de reutilización aún no verificados |
| 2026-12-03 | Proveedores de rutas, IA, teselas y hosting | [?] | Fase 0 / fase 3 |
| 2026-12-03 | Nombre técnico `hangout-app`; nombre provisional del producto «¿Qué hacer?» | [C] | Aprobado por el usuario |
| 2026-12-03 | Término «bloquear actividad» | [C] | Aprobado por el usuario |
| 2026-12-03 | Eventos se actualizan una vez al día inicialmente | [C] | Aprobado; sustituye la propuesta de 1–3 h de PROYECTO.md §7.2 |
| 2026-12-03 | Zona horaria como constante `America/Monterrey` | [C] | Aprobado por el usuario |
| 2026-12-03 | Archivos versionados para datos manuales, solo auxiliares | [C] | Aprobado; la operación habitual debe automatizarse |
| 2026-12-03 | IA desde el MVP como complemento (recopilación y combinación), sujeta a validación de fase 0 | [C] | Aprobado por el usuario |
| 2026-12-03 | La zona se evalúa como un único área metropolitana | [C] | Aprobado por el usuario |
| 2026-12-03 | Se evalúan servicios gratuitos y de pago; ninguna contratación sin autorización | [C] | Aprobado por el usuario |
| 2026-12-03 | Repositorio git inicializado en fase 0 | [C] | Aprobado por el usuario |
| 2026-12-05 | Clasificación en cuatro niveles: categoría original, categoría normalizada, intereses y actividades; un lugar puede tener varios intereses y actividades | [C] | Aprobado por el usuario; PRODUCTO.md §3.2. Impacto en el modelo de datos: se define en la tarea de esquema |
| 2026-12-05 | Intereses de selección múltiple que priorizan sin restringir; «Sorpréndeme» por defecto | [C] | Aprobado por el usuario; PRODUCTO.md §2.4. Sustituye «categorías opcionales» de PROYECTO.md §3 |
| 2026-12-05 | Catálogo amplio: conservar lo potencialmente útil; excluir solo lo que no aporta valor o no es accesible al público | [C] | Aprobado por el usuario; sustituye «categorías relacionadas con ocio» de PROYECTO.md §7.1 |
| 2026-12-05 | Sin perfiles de gustos, embeddings ni aprendizaje del comportamiento | [C] | Aprobado por el usuario |
| 2026-12-05 | Estados de uso del lugar: recomendable, solo con interés afín, requiere datos | [P] | PRODUCTO.md §3.2; validar en la tarea de categorías |
