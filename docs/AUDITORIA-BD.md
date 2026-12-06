# Auditoría de la base de datos (PostgreSQL 19.0, 2026-12-06)

Revisión del esquema vigente (`src/db/schema.ts`), del importador del catálogo y de la base de desarrollo (14 342 lugares,
15 974 registros de origen, 357 lugares OSM; ~60 MB). **El diseño relacional sigue cerrado y aprobado**: esta auditoría no
abre una etapa de rediseño ni de optimización general. Las optimizaciones de consultas se evaluarán cuando exista el motor de
recomendaciones y haya consultas reales.

**Estado: auditoría cerrada (2026-12-06).** Este documento es el registro histórico de sus decisiones y resultados.

Veredicto: sin problemas de rendimiento a este volumen (las consultas típicas toman 3–4 ms con lectura secuencial). El único
hallazgo medido con efecto real era el espacio desperdiciado por las reconstrucciones del importador, ya corregido, y las cuatro reglas de integridad que el código solo vigilaba ahora las garantiza la base.

## 1. Hallazgos corregidos

### Importador (`scripts/db/importar.ts`): reconstrucciones que duplicaban el espacio

`pgstattuple` sobre la base de desarrollo mostraba 50–65 % de espacio libre en `places`, `place_sources`,
`place_field_sources` y `place_source_datasets`, y ~45 % de densidad en las hojas de sus índices. Causa: `--reconstruir`
actualizaba todas las columnas de todas las filas aunque no cambiaran (cada una genera una versión nueva de fila), volvía a
escribir `is_anchor` en ~14 mil registros y vaciaba tres tablas hijas con `DELETE`.

Cambios (solo el importador; esquema, ids y contratos de datos no cambian):

| Cambio | Detalle |
|---|---|
| Upsert condicional | `ON CONFLICT DO UPDATE … WHERE (columnas de la tabla) IS DISTINCT FROM (excluded.columnas)` (`setWhere` de Drizzle, documentado). Un valor NULL se compara como un valor, no como «desconocido». |
| `TRUNCATE` de las hijas | Solo `place_field_sources`, `place_source_datasets` y `osm_place_activities`, que se reconstruyen completas y no tienen claves foráneas entrantes. **Sin `CASCADE`**: si alguna tabla las referenciara, PostgreSQL rechaza la operación. Es transaccional (un error posterior las restituye) y no reinicia la identidad. Toma un bloqueo exclusivo hasta el final de la transacción; es aceptable en una reconstrucción manual. |
| Anclas | Ya no se pone `is_anchor=false` en todos los anclas: solo en los registros que dejan de ser ancla de su lugar actual. Sigue sin desactivar el índice único parcial ni depender del orden del lote. |
| `data_sources` | Solo se actualiza la edición o fecha cuando cambian; la fuente inexistente sigue abortando. |

Conservado sin cambios: validación de archivos vacíos o incompletos (`comprobarCompleto`), bloqueo por asociaciones del
enriquecimiento (`comprobarAsociaciones`), comprobación de derivaciones, ids de lugar y de registro, conteos y
atomicidad en una sola transacción. No hay `VACUUM FULL` ni automatización de mantenimiento en el importador.

Verificación (ejecutada):

- `bun run typecheck` sin errores; `bun run test`: 192 pruebas aprobadas, con 2 nuevas sobre PostgreSQL de pruebas:
  reimportar los mismos datos no reescribe ninguna fila de `places`, `place_sources`, `osm_places` ni `data_sources`
  (se compara `xmin`), y un cambio de ancla reescribe solo los dos registros afectados.
- Con los datos reales, sobre una copia de la base de desarrollo (`pg_dump`/`pg_restore` en una base temporal, ya eliminada;
  la base `hangout` no se tocó): dos `--reconstruir` seguidos con el código nuevo dejan los mismos conteos
  (14 342 / 15 974 / 357 / 57 936 / 19 271 / 96) y el mismo contenido (hash por tabla idéntico antes y después, incluidos
  horarios y precios) y **ninguna fila de las tablas principales cambió de versión**, ni siquiera en la primera pasada.
  La importación informó 0 lugares/registros nuevos, eliminados o cambiados de lugar.
- Espacio tras dos reconstrucciones sobre la misma copia compacta: código nuevo, `places` 6,8 MB con 1,7 % libre; código
  anterior, 20 MB con 34 % libre (`place_sources` 3,5 MB frente a 16 MB).
- La protección ante errores se conserva: las pruebas de reversión (error de integridad, fallo al escribir las hijas ya
  vaciadas, derivación inconsistente, fuente inexistente, asociaciones perdidas) siguen pasando.

Limitación: las tablas hijas se reinsertan completas en cada reconstrucción (sin filas muertas, pero sin compararlas fila a
fila); hacerlo sería desproporcionado. La base de desarrollo `hangout` conserva el espacio ya desperdiciado; es el efecto
de las reconstrucciones anteriores y no afecta a los resultados. Si se quiere recuperar, es una operación manual y
explícita (`VACUUM FULL` de las cuatro tablas), no se hizo.

## 2. Migración de integridad (aplicada)

Tercera migración, `drizzle/20261206163739_integrity-checks`, generada con `bunx drizzle-kit generate` desde `src/db/schema.ts`.
Contiene exclusivamente seis `ALTER TABLE … ADD CONSTRAINT … CHECK`: sin columnas, tipos ni índices nuevos, y sin cambios en los
datos. Cada regla se contrastó antes con el código de consolidación y con los datos; dos de las cuatro solicitadas **no eran
reglas permanentes tal como se enunciaron** y se adoptó la versión que sí lo es.

| Solicitada | Decisión definitiva | Restricciones |
|---|---|---|
| Motivos resueltos sin intersección con los pendientes | Regla permanente: la consolidación la impone (`reglas.ts`, `for (const m of pendientes) resueltos.delete(m)`); 277 de 277 casos la cumplen. | `places_reasons_resolved_disjoint` |
| Rango de lat/lon en `events` | Regla permanente (hecho geográfico); el mismo `CHECK` que `places` y `osm_places`. | `events_coords_range` |
| `generic_name` ⇔ `status_reasons` | La equivalencia **no** es permanente: 181 lugares OSM tienen `generic_name = true` con el motivo `sin_nombre` (no `nombre_generico`), y la consolidación nunca resuelve `sin_nombre` por fusión, así que un lugar con nombre aportado por otro registro podría conservarlo con `generic_name = false`. Se adopta solo la implicación: un nombre genérico o ausente siempre lleva `nombre_generico` o `sin_nombre`. | `places_generic_name_reason`, `osm_places_generic_name_reason` |
| `places.name` obligatorio | `NOT NULL` **no** es permanente: el vocabulario incluye `sin_nombre` y la consolidación admite `nombre: null` con el lugar pendiente (hoy no ocurre en el catálogo principal solo porque DENUE y Overture traen siempre nombre; OSM ya tiene 181 sin nombre). La regla del dominio es que un lugar sin nombre nunca está habilitado, igual que `enabled_complete` para categoría y municipio. | `places_named_or_pending`, `osm_places_named_or_pending` |

Semántica de NULL (un `CHECK` se cumple cuando se evalúa a verdadero o a NULL):

- `generic_name`, `status`, `status_reasons` y `status_reasons_resolved` son `NOT NULL` y los arreglos no admiten elementos NULL
  (`*_reasons_present`, `places_reasons_resolved_no_nulls`): las condiciones de motivos y de nombre genérico nunca evalúan a NULL.
- `name` sí puede ser NULL; `named_or_pending` lo trata explícitamente, no depende de la interpretación de NULL.
- En `events`, `lat`/`lon` NULL pasan, igual que en `places`; que vengan juntas ya lo exige `events_coords_pair`.

Validación (ejecutada):

- El SQL generado contiene solo las seis restricciones autorizadas; una segunda ejecución de `drizzle-kit generate` responde
  «No schema changes».
- Pruebas de integración nuevas en `tests/esquema.test.ts` (valores válidos, inválidos y NULL; las cuatro restricciones de
  nombre y motivos contra `places` y `osm_places`, el rango de eventos con los extremos ±90/±180 y valores fuera de rango, y
  la regla inversa de `generic_name` demostrada como no exigida).
- `bun run typecheck` sin errores; `bun run test`: 194 pruebas aprobadas (192 antes de esta migración).
- Aplicada sobre la base de pruebas (la ejecución de las pruebas ejecuta `migrate`) y después sobre la de desarrollo con
  `bun run db:migrate`: tres migraciones registradas y las seis restricciones validadas en ambas.
- Importador tras la migración, sobre la base de desarrollo real: `bun run db:import -- --reconstruir --base=hangout` y
  `bun run enriquecer:importar -- --base=hangout` terminan sin errores; los conteos (14 342 / 15 974 / 357 / 57 936 / 19 271 / 96,
  42 horarios, 7 precios), el contenido de las tablas principales y sus versiones de fila (`xmin`) son idénticos antes y después.
- `VACUUM FULL` no se ejecutó. Las reconstrucciones con el importador nuevo ya recompactaron las tres tablas hijas de
  `hangout`; `places`, `place_sources` y `osm_places` conservan el espacio desperdiciado por las reconstrucciones anteriores.

## 3. Recomendaciones descartadas (por decisión del usuario)

No se implementan ni se retoman:

- Eliminar índices existentes (`place_sources_source_external_uq`, `place_sources_category_idx`, `places_municipality_idx`).
- Eliminar columnas `identity` (`place_source_datasets.id`) o columnas duplicadas (`generic_name`, `record_id` derivable).
- Tabla `overture_datasets` para la licencia de cada dataset.
- Cambiar la estructura de categorías y subcategorías (clave sustituta, FK simple).
- Índices anticipados para el motor de recomendaciones y PostGIS (incluida la alternativa `point` + GiST).
- Columnas generadas.
- Obligatoriedad de `place_sources.name`: se conserva como está.

## 4. Recomendaciones pospuestas

Se retoman solo con una necesidad concreta, no como fase del roadmap:

- **Índices y optimización de consultas**: cuando exista el motor y haya consultas reales que medir
  (`pg_stat_statements` está disponible en la imagen y desactivado).
- **Costo de `place_source_licensing`** por registro de Overture: no se midió; revisar al usarla en la interfaz.
- **`contacts` JSONB**: si el motor o la interfaz necesitan filtrar «tiene teléfono o sitio web», decidir entonces entre columnas o
  tabla; hoy nunca se consulta por dentro.
- **Valores de `street_number`** (`SN`, `0 SN`, números con letra): se conservan como los declara la fuente.
- **Calidad de datos (no estructura)**: 73 códigos postales aparecen en más de un municipio (el `89000` en los tres); el
  código postal no sirve para inferir el municipio.
- **Parámetros del servidor** (`shared_buffers`, `random_page_cost`): sin efecto a este volumen.
