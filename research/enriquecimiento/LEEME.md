# Adquisición experimental de precios, horarios y eventos (2026-12-05)

Entrega para evaluación externa. Informe completo: [docs/VIABILIDAD.md §11](../../docs/VIABILIDAD.md#11-adquisición-experimental-de-precios-horarios-y-eventos-2026-12-05). Nada de esto se ha incorporado al catálogo ni a PostgreSQL.

**Real** = leído en la fuente. **Propuesta** = criterio o cálculo pendiente de aprobación. Montos en centavos MXN; horarios en sintaxis `opening_hours`; fechas en `America/Monterrey`.

## Resultados (`research/samples/enriquecimiento/`, en el ZIP bajo `resultados/`)

| Archivo | Contenido | Tipo |
|---|---|---|
| `consolidado/horarios.ndjson` | Horarios por lugar con fuente, URL, fechas, coincidencia y `incorporable` | Real |
| `consolidado/precios_especificos.ndjson` | Precios publicados de recreación y cultura con unidad de cobro, condición y tipo de precio | Real |
| `consolidado/eventos.ndjson` | Eventos con fecha, recinto, hora y precio opcionales, y estado vigente o finalizado | Real (transcripción manual) |
| `consolidado/fuentes.json` | Fuentes: automatizable (sí, parcial, no) y permiso (confirmado, sin confirmar) | Evaluación |
| `referencias/muestras.ndjson` | Muestra gastronómica por establecimiento: conteos por tipo de elemento, consumo de referencia y aptitud | Real (cálculo propuesto) |
| `referencias/referencias.json` | Referencias por subcategoría y canal: todas con muestra insuficiente | Propuesta |
| `cobertura/cobertura.json` | Cobertura por fuente, categoría, subcategoría y municipio | Real |
| `calidad/problemas.ndjson`, `calidad/resumen.json` | Clasificaciones dudosas, duplicados probables y sitios web ajenos, con evidencia y corrección sugerida | Reporte (no corregido) |
| `atp/`, `sic/`, `recreativos/`, `eventos/`, `menus/` | Salidas intermedias de cada script | Real |

`menus/menus.ndjson` (listas completas de platillos y precios de cada sitio) **no se incluye en el ZIP**: el permiso de redistribución de esos sitios no está confirmado. Cada muestra conserva su URL para verificarla en la fuente. Tampoco se incluyen la caché de páginas, el PDF de la cartelera ni las exploraciones manuales.

## Scripts

Orden: `atp.ts`, `sic_fichas.ts`, `menus.ts`, `eventos.ts`, `eventos_anticipacion.ts` (con red), y luego `recreativos.ts`, `eventos_curados.ts`, `referencias.ts`, `consolidar.ts`, `calidad.ts` y `cobertura.ts`. Pruebas: `bun test research/enriquecimiento`. Empaquetado: `bash research/enriquecimiento/empaquetar.sh`. Dependen de `data/consolidated/` y de `scripts/deduplicar/comparar.ts` del repositorio.

## Atribución

- Horarios de cadenas: All The Places (CC0-1.0).
- Horarios y costos culturales: Sistema de Información Cultural, Secretaría de Cultura.
- Lugares (`lugar_id` y nombres): catálogo consolidado de INEGI DENUE, Overture Maps y SIC; los registros `osm-…` derivan de © colaboradores de OpenStreetMap (ODbL). Ver [docs/LICENCIAS.md](../../docs/LICENCIAS.md).
- Sitios oficiales, menús y cartelera: datos factuales con enlace a la fuente; permiso de reutilización sin confirmar.
