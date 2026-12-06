# Equivalencia del rediseño relacional (evidencia histórica)

Resultado de la comparación semántica entre el modelo anterior (5 migraciones, hito `milestone/data-ready`, respaldo `hangout_antes_rediseno_2026-12-06.dump`) y el modelo relacional vigente (2 migraciones), ejecutada el 2026-12-06 sobre la base reconstruida con los comandos oficiales (`db:migrate`, `db:import`, `enriquecer:importar`). El comparador era una herramienta temporal y se retiró al cerrar el rediseño; esta tabla es la evidencia que queda. Modelo vigente: [ARQUITECTURA §3](ARQUITECTURA.md#3-datos).

Además: la base nueva coincide con las bases temporales `hangout_rediseno` y `hangout_reproducibilidad` (reproducibilidad desde una base vacía); ambos importadores son idempotentes; los respaldos se restauraron en bases temporales y su contenido coincidió con el original.

| Dominio | Valores comparados | Equivalentes | Diferencias aprobadas | Inesperadas | Perdida | Nueva | Resultado |
|---|---:|---:|---:|---:|---:|---:|---|
| Catálogo | 186,446 | 186,446 | 0 | 0 | 0 | 0 | EQUIVALENTE |
| Registros de origen | 190,056 | 190,056 | 0 | 0 | 0 | 0 | EQUIVALENTE |
| OSM | 4,641 | 4,641 | 0 | 0 | 0 | 0 | EQUIVALENTE |
| Direcciones | 73,495 | 73,451 | 44 | 0 | 0 | 0 | EQUIVALENTE |
| Contactos | 143,645 | 143,645 | 0 | 0 | 0 | 0 | EQUIVALENTE |
| Intereses | 14,748 | 14,748 | 0 | 0 | 0 | 0 | EQUIVALENTE |
| Actividades | 30,770 | 30,770 | 0 | 0 | 0 | 0 | EQUIVALENTE |
| Procedencia | 173,808 | 173,808 | 0 | 0 | 0 | 0 | EQUIVALENTE |
| Conflictos | 14,342 | 14,342 | 0 | 0 | 0 | 0 | EQUIVALENTE |
| Datasets | 38,548 | 38,501 | 47 | 0 | 0 | 0 | EQUIVALENTE |
| Licencias | 30,715 | 30,598 | 117 | 0 | 0 | 0 | EQUIVALENTE |
| Atribuciones | 30,674 | 30,317 | 357 | 0 | 0 | 0 | EQUIVALENTE |
| Horarios | 462 | 462 | 0 | 0 | 0 | 0 | EQUIVALENTE |
| Precios | 119 | 119 | 0 | 0 | 0 | 0 | EQUIVALENTE |
| Eventos | 2 | 2 | 0 | 0 | 0 | 0 | EQUIVALENTE |
| Referencias económicas | 2 | 2 | 0 | 0 | 0 | 0 | EQUIVALENTE |
| Referencia (municipios) | 1 | 1 | 0 | 0 | 0 | 0 | EQUIVALENTE |

## Diferencias aprobadas (por regla)

- Atribuciones: atribución oficial de OSM; la aclaración de capa separada pasa a data_sources.notes: 357
- Datasets: duplicado exacto eliminado: 6
- Datasets: fecha civil sin zona (medianoche) representada como fecha, sin inventar zona: 41
- Direcciones: código postal inválido representado con NULL: 23
- Direcciones: código postal recuperado (se quitó el «\n» pegado): 21
- Licencias: OSM: atribución oficial y aclaración en notes: 1
- Licencias: [aprobada por el usuario] data_sources.overture.notes añade una frase sobre la vista place_source_licensing: 1
- Licencias: [aprobada por el usuario] texto de data_sources.overture que cita la tabla renombrada (place_source_datasets): 1
- Licencias: texto de licencia del SIC unificado: 114

## Notas por dominio

- **Catálogo**: lugares sin categoría: 115 → 115; estados: recomendable 7231→7231, contextual 2439→2439, pendiente 4672→4672
- **Registros de origen**: anclas: 14342 → 14342 (un ancla por lugar: true)
- **OSM**: OSM nunca aparece en place_sources: true
- **Direcciones**: recuperados 21 (esperado 21), descartados 23 (esperado 23); la dirección antigua nula ↔ columnas nulas: 755 lugares
- **Contactos**: entradas antiguas fusionadas por duplicado sin perder referencias: 0; lugares con sitio principal: 1439; sitios adicionales recuperados de conflictos: 13
- **Intereses**: lugares sin categoría y sin intereses: 115 principal, 0 OSM
- **Actividades**: establecimientos sin actividades: 394; actividades explícitas de OSM: 96 (antiguas: 96); en el catálogo principal no hay explícitas: true
- **Procedencia**: referencias antiguas no nulas: 57936 (esperado 57 936); campos nulos que no generan fila: 13774
- **Conflictos**: 782 conflictos con 1581 evidencias comparadas por contenido
- **Datasets**: elementos antiguos: 19277 (esperado 19 277); distintos: 19271; nuevos: 19271 (esperado 19 271); fechas civiles: 41; el id sustituto no se compara
- **Datasets**: registros con Foursquare: 41 (antiguos 41)
- **Licencias**: el texto de licencia del SIC se unifica con el de data_sources; los registros de Overture toman sus licencias de los datasets
- **Horarios**: días conocidos 253, desconocidos 41, cerrados 0, intervalos nocturnos 0, de 24 h 0 (los casos cerrado/nocturno/24 h que no existan en los datos reales los cubren las pruebas)
- **Referencias económicas**: las referencias generales no se guardan en PostgreSQL: son una constante de configuración, vacía

## Integridad de la base nueva (esperado 0, salvo el total de claves foráneas)

- lugares sin ancla: 0
- lugares con más de un ancla: 0
- registros sin lugar: 0
- procedencia con registro de otro lugar: 0
- datasets sin registro: 0
- datasets en registros que no son de Overture: 0
- horarios sin destino válido: 0
- horarios sin ningún día: 0
- días abiertos sin franjas: 0
- franjas en días cerrados: 0
- precios sin destino válido: 0
- restricciones sin validar: 0
- claves foráneas del esquema public: 28
