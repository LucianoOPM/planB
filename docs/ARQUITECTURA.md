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

- Las reglas de negocio (presupuesto, horarios, diversidad) son funciones puras en `src/features/*`, sin importar Astro ni la base de datos, para probarlas con `bun:test`.
- Componentes y Actions solo orquestan: validan con Zod, llaman al dominio, devuelven resultado.
- Sin repositorios genéricos, capas abstractas ni interfaces de proveedor hasta que exista un segundo proveedor real.
- Tipos inferidos de Drizzle y Zod; no duplicarlos a mano.

## 3. Datos

Modelo conceptual en [PROYECTO.md §8.3](../PROYECTO.md#83-modelo-de-datos-preliminar) **[P]**. Se diseña en la fase 2 con la evidencia de la fase 0. Criterios ya fijados **[C]**:

- Montos en centavos enteros (`integer`/`bigint`), moneda explícita.
- Referencias polimórficas (precio de actividad **o** evento) con dos FK opcionales y `CHECK` de exclusividad.
- Índices en municipio, categoría, fechas de evento e identificadores externos; unicidad `(fuente, id_externo)` para importación idempotente.
- Nada de tablas de usuarios, organizadores, pagos, reservaciones, boletos ni disponibilidad u ocupación en tiempo real ([PROYECTO.md §4](../PROYECTO.md#4-alcance-del-mvp)).
- Ningún dato de precio u horario es obligatorio para que un lugar sea recomendable; el enriquecimiento es progresivo.
- Solo se persisten datos externos cuyos términos lo permitan; aplica también a los snapshots de `shared_plans`.

Observaciones para la fase 2 **[P]**:

- **[C]** Zona horaria: constante `America/Monterrey` durante el MVP; sin columna en `cities`.
- **[C]** Datos manuales: archivos versionados (CSV/YAML) importados por script, solo como mecanismo **auxiliar**. La operación habitual debe ser automatizada (datos abiertos, APIs, carteleras autorizadas, IA con búsqueda y extracción).
- `places` y `activities` podrían fusionarse si la fase 0 muestra que casi todos los lugares tienen una sola actividad.
- Estado de un registro importado: distinguir `no_observado`, `cerrado_confirmado` y `error_sincronizacion` ([§7.1](../PROYECTO.md#71-importación)). **Pospuesto** con la sincronización incremental; los cierres conocidos sí deberán poder considerarse en los planes ([PROYECTO.md §6.3](../PROYECTO.md#63-tiempo-horarios-y-desplazamiento)), lo que hoy no admite el esquema (ver hallazgo F1 en [ROADMAP.md §5](ROADMAP.md#5-auditoría-de-alcance-2026-12-05)).

#### Modelo relacional vigente [C]

Rediseño aprobado y cerrado el 2026-12-06 (hito `milestone/relational-data-ready`). Definido en `src/db/schema.ts`; vocabularios cerrados en `src/db/vocabularios.ts`; contratos de los datos estructurados en `src/db/{contactos,conflictos,match,semana}.ts`. Se construye **solo con migraciones** (`bun run db:migrate`); no se usa `drizzle-kit push`.

- **Migraciones (2):** `*_init` (esquema, restricciones y vista) y `*_seed-reference-data` (vocabularios, municipios, categorías con sus intereses y actividades, y proveedores con su licencia y atribución). Ambas se aplican en orden sobre una base vacía.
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
  - `bun run test` (190 pruebas) ejecuta `tests/`; `bun test` sin ruta añade las 4 de `research/enriquecimiento/normalizacion.test.ts` (normalización experimental, fuera del comando oficial).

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

## 4. Motor de recomendaciones

Pipeline en [PROYECTO.md §9](../PROYECTO.md#9-motor-de-recomendaciones-e-ia) **[C]**: validar → candidatos → combinaciones acotadas (greedy con semillas/plantillas; eventos de hora fija como anclas) → rutas → cálculo de costo y tiempo en código → puntuación y deduplicación → alternativas por actividad → IA opcional → revalidación.

- Las alternativas se eligen con las mismas restricciones que la actividad original y pasan por la misma validación; cantidad y mecanismo de sustitución **[?]** se definen al diseñar el generador.
- Horario desconocido y precio desconocido son incertidumbres que se muestran, no errores; el motor no consulta disponibilidad ni estado en tiempo real.

- Límites de candidatos y combinaciones configurables, ajustados midiendo **[P]**.
- La validación determinista es la última palabra: toda combinación, venga del algoritmo o de la IA, pasa por la misma función.
- Regenerar/reemplazar es sin estado: el cliente reenvía restricciones, IDs bloqueados e IDs ya mostrados; el servidor revalida todo y recalcula precios **[C]**.

## 5. Interfaces

- Astro Actions: generar, regenerar, reemplazar, compartir **[P]**.
- Páginas/endpoints: plan compartido **[P]**. Agenda de eventos: pospuesta.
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
- Actualización de datos **[C]**: una tarea programada centralizada (scheduler externo o del hosting) decide qué fuentes toca actualizar según su frecuencia configurable (eventos 24 h; precios específicos y horarios 30 días) y ejecuta sus scripts independientes; ante un fallo conserva la última información válida. El motor nunca hace scraping ni consulta fuentes durante la generación de planes. Un candado (por ejemplo `pg_try_advisory_lock`) evita ejecuciones simultáneas del mismo script **[P]**.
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
| 2026-12-05 | Cierre de la adquisición experimental: All The Places (CC0) y SIC como primeras fuentes productivas de horarios y precios; sin nueva ronda de scraping masivo; extractor gastronómico pospuesto; referencias económicas propias por subcategoría con evidencia, en configuración versionada, y solo validadas en producción (provisionales solo en desarrollo y pruebas); precios y horarios desconocidos permitidos; eventos soportados sin proveedor activo al lanzamiento; sin incorporación automática de datos con permiso de reutilización sin confirmar; procedencia y fecha real de comprobación, nunca renovada al reutilizar datos antiguos | [C] | Aprobado por el usuario; [ROADMAP §0](ROADMAP.md#0-estado-actual-2026-12-05) con las fases 1–7 del enriquecimiento |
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
