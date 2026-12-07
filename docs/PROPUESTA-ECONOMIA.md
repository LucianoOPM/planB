# Referencias económicas: propuesta, exploración y contratos

Estado al 2026-12-07: **exploración cerrada y aprobada** [C]; no se activa ninguna referencia. No se cargaron referencias ni se cambió el motor o el esquema; los contratos se ampliaron después, en F6.1 ([§12](#12-contratos)). Reglas vigentes: [PROYECTO §6.2](../PROYECTO.md#62-precios) y [PRODUCTO §3.5](PRODUCTO.md#35-economía).

## 0. Resultado

- **Ninguna subcategoría puede tener hoy una referencia validada.** Los costos siguen desconocidos.
- `tacos_antojitos` es la más coherente con el INEGI, pero con muy pocas muestras; tampoco se activa.
- `restaurante` llega a 6 muestras, pero un rango con ellas **subestimaría**: no se justifica.
- Café y heladería, que iban primero, son justo donde no hay precios publicados accesibles.
- Activar referencias solo en parte de la comida **empeora** el presupuesto bajo (punto 9).

## 1. Decisiones aprobadas [C] (2026-12-07)

- Alcance inicial: café, postres y comida; bar y antro después. Entretenimiento: solo estudiar viabilidad.
- Fuentes por prioridad: menús del propio establecimiento, publicaciones oficiales en redes, tarifas del proveedor y otras con procedencia y condiciones verificables. Observación presencial opcional. Plataformas de pedidos como evidencia secundaria, sin suponer que equivalen al precio en el local. INEGI como contraste. Sin precios inventados ni estimados con IA; sin guardar cartas completas, fotos de menús ni contenido sin permiso.
- Criterios iniciales: 5 establecimientos o más por subcategoría, preferentemente 2 municipios (no es absoluto si la representatividad se justifica), evidencia de menos de 12 meses, consumo definido antes de calcular y procedencia verificable. La relación de 3 veces entre máximo y mínimo indica dispersión; **no** se recorta el rango para cumplirla. Sin justificación, desconocido.
- Contratos del punto 12, en concepto. Peticiones y memoria no cambian.

**Cierre de la investigación** [C]:

- No se activa ninguna de las referencias investigadas, tampoco como provisional; el mecanismo económico existente se conserva.
- Sin scraping masivo, sin ampliar la infraestructura de adquisición, sin visitas presenciales obligatorias y sin automatizar redes sociales sin las autorizaciones correspondientes.
- Los precios de pedido en línea son solo evidencia complementaria, sin suponer que equivalen a los presenciales.
- La fecha de consulta no es la fecha de vigencia de un precio.
- No se activan referencias parciales que introduzcan sesgos injustificados entre subcategorías equivalentes.
- La cobertura económica se revisa antes del lanzamiento ([ROADMAP, F9](ROADMAP.md#f9-preparación-del-lanzamiento-público)), sin reabrir por ello el scraping ni fijar objetivos de cobertura.

## 2. Subcategorías, candidatos y frecuencia

Candidatos recomendables (en `arcade`, contextuales). «Planes»: apariciones sobre 2,592 planes generados sin referencias (4 orígenes, 2 fechas, 4 horas, «Sorpréndeme» y 8 intereses, $150, $800 y $3,000, 2 personas).

| Subcategoría | Tampico | Madero | Altamira | Total | Planes | Cómo puede conocerse su costo |
|---|--:|--:|--:|--:|--:|---|
| parque | 114 | 45 | 69 | 228 | 987 | «Sin costo previsto» (solo OSM) |
| monumento | 8 | 6 | 7 | 21 | 389 | «Sin costo previsto» (solo OSM) |
| restaurante | 1,113 | 664 | 450 | 2,227 | 309 | referencia |
| cafeteria_neveria | 248 | 139 | 82 | 469 | 303 | referencia |
| tacos_antojitos | 1,062 | 589 | 524 | 2,175 | 249 | referencia |
| centro_comercial | 30 | 12 | 7 | 49 | 193 | ninguna regla actual |
| bar | 160 | 81 | 50 | 291 | 186 | referencia (etapa posterior) |
| heladeria | 118 | 59 | 61 | 238 | 141 | referencia |
| comida_rapida | 538 | 307 | 280 | 1,125 | 126 | referencia |
| sitio_historico | 2 | 0 | 0 | 2 | 99 | precio publicado |
| billar | 7 | 5 | 3 | 15 | 87 | precio publicado (por hora o mesa: sigue desconocido) |
| parque_diversiones | 5 | 4 | 3 | 12 | 75 | precio publicado |
| area_natural | 14 | 6 | 13 | 33 | 63 | precio publicado |
| museo | 12 | 2 | 1 | 15 | 54 | precio publicado (4 ya lo tienen) |
| cine | 11 | 0 | 1 | 12 | 45 | precio publicado |
| mariscos | 192 | 112 | 90 | 394 | 45 | referencia |
| templo · mercado | 9 | 1 | 1 | 11 | 27 c/u | precio publicado o ninguna |
| galeria · centro_cultural | 16 | 4 | 2 | 22 | 24 · 18 | precio publicado |
| antro | 29 | 8 | 4 | 41 | 21 | referencia (etapa posterior) |
| playa · zona_arqueologica | 2 | 1 | 2 | 5 | 18 · 15 | «Sin costo previsto» (playa) o precio publicado |
| plaza · zoologico · boliche | 0–1 | 0 | 0–2 | 1–2 | 9 · 6 · 3 | ídem |
| malecon · marina_muelle · arcade | 30 | 7 | 6 | 43 | 0 | — |

## 3. Lo que las referencias no resuelven

- `salida_compras` y `salida_diversion`: su actividad obligatoria seguiría desconocida.
- `paseo_y_comida`: en lo medido solo usa parques del catálogo principal, sin regla de gratuidad, porque no se mezclan catálogos (`mezclarCatalogos: false`, pendiente de revisión legal).
- Una referencia no puede valer $0 (`minCents > 0`): parques del catálogo principal y «recorrer» un mercado o centro comercial quedan igual.
- Como techo estructural, con las 6 subcategorías de café y comida los planes con todo costo determinable pasarían de 26 % a 46 %.

## 4. Fuentes consultadas

**Cuántos candidatos publican algo** (catálogo, solo lectura). «Sitio» incluye cadenas y dominios caídos.

| Subcategoría | Candidatos | Con sitio | Solo redes | Nada |
|---|--:|--:|--:|--:|
| restaurante | 2,227 | 149 | 1,755 | 323 |
| tacos_antojitos | 2,175 | 46 | 732 | 1,397 |
| mariscos | 394 | 17 | 275 | 102 |
| comida_rapida | 1,125 | 133 | 605 | 387 |
| cafeteria_neveria | 469 | 51 | 155 | 263 |
| heladeria | 238 | 12 | 87 | 139 |

**Hoy** se revisaron 57 sitios o cartas, además de las 317 URL de la [investigación del 2026-12-05](VIABILIDAD.md#114-gastronomía-muestras-y-referencias-por-subcategoría). Solo 13 permitieron calcular un consumo completo:

| Subcategoría | Establecimientos (municipio; tipo de fuente) |
|---|---|
| restaurante | Elpo (Tampico; carta propia, precios declarados para el comedor) · PokeBurrito (Tampico; carta propia) · Karuna, Tacontodo, Las Alitas (Tampico; pedido en línea) · El Taquito Feliz (Altamira; pedido en línea) |
| tacos_antojitos | Tortas Jerry (Tampico; carta propia) · El Niágara (Tampico; pedido en línea) · Tacos Orientales (Altamira; pedido en línea) |
| mariscos | Caribbean Crab, Los Compadres (Tampico; pedido en línea) |
| comida_rapida | Ribbs Hot Dogs (Tampico; menú digital) · Heroes and Villains (Madero; pedido en línea) |

Total: 10 de Tampico, 2 de Altamira y 1 de Madero; **9 de pedido en línea**, 1 declarado para el comedor y 3 sin canal declarado. Todos consultados el 2026-12-07. **Ninguno fecha sus precios**: la consulta no acredita vigencia, así que el criterio de «menos de 12 meses» no está demostrado para ninguna muestra.

**No revisado o descartado**

- **Redes sociales:** no automaticé su consulta ([PROYECTO §7](../PROYECTO.md#7-datos-estrategia-y-fase-de-viabilidad) lo excluye sin autorización de la plataforma). Es donde está la mayor cobertura; puede revisarlas una persona.
- **Cartas en PDF:** no se descargaron. Abrirlas a mano podría sumar muestras: El Asador (sucursales de Tampico y Altamira), El Maderense (mariscos), Marushas (comida rápida).
- **Plataformas de reparto** (Uber Eats, Rappi, DiDi): hay precios de cafeterías y neverías locales, pero no se usaron para calcular: son secundarios y solo vi resúmenes del buscador.
- **Café y heladería:** de los sitios propios que abrí, solo el de Tres de Tres publica precios (bebidas, sin postre).
- **Datos falsos o ajenos:** dos plantillas de Wix con precios de ejemplo, un dominio en venta, dos sitios del catálogo que son de otro negocio o país, y menús de otras ciudades. Los sitios erróneos del catálogo quedan como hallazgo de calidad.

## 5. Metodología y consumos

1. Por establecimiento: mediana de los platillos principales individuales + mediana de las bebidas sin alcohol individuales. Si falta una parte, no aporta muestra.
2. Rango: mínimo y máximo entre establecimientos, redondeados hacia afuera a $10. Sin recortes.
3. Fuera: promociones, paquetes para compartir, kilos, entradas, extras, alcohol, envío y propina.
4. La muestra cuenta en la subcategoría **del catálogo**, que es donde el motor aplicaría la referencia.

| Subcategoría | Consumo por persona |
|---|---|
| restaurante, mariscos | 1 plato fuerte + 1 bebida sin alcohol |
| comida_rapida | 1 combo individual, o principal + bebida |
| tacos_antojitos | 1 platillo individual u orden definida + 1 bebida; los tacos sueltos por pieza no cuentan |
| cafeteria_neveria | 1 bebida + 1 postre o pan |
| heladeria | 1 porción individual |

| Tipo de costo | Ejemplo | Tratamiento actual |
|---|---|---|
| Consumo por persona | comida, café | referencia o precio publicado × personas |
| Entrada por persona o edad | museo, rueda | precio publicado y condiciones reconocidas |
| Grupal | tarifa única de grupo | una vez; con condición, desconocido |
| Por hora, mesa o partida | billar, boliche | se muestra la tarifa; costo del grupo desconocido |
| Obligatorio adicional | acceso de un antro | forma parte del costo; si no se conoce, desconocido |

## 6. Resultados por subcategoría

Los montos son **rangos observados, no referencias aprobadas**.

| Subcategoría | Muestras | Municipios | Observado por persona | Máx/mín | Dictamen |
|---|--:|--:|---|--:|---|
| tacos_antojitos | 3 | 2 | $80–$140 | 1.6 | Insuficiente (no se activa) |
| restaurante | 6 | 2 | $100–$270 | 2.5 | **Desconocido**: subestima |
| mariscos | 2 | 1 | $150–$250 | 1.7 | Insuficiente |
| comida_rapida | 2 | 2 | $130–$190 | 1.4 | Insuficiente |
| cafeteria_neveria | 0 | — | — | — | Insuficiente (1 carta sin postre) |
| heladeria | 0 | — | — | — | Insuficiente |

**Por qué `restaurante` no se justifica:** la mediana del INEGI (punto 7) supera el máximo observado, y quedó fuera un restaurante italiano cuya carta no publica bebida sin alcohol y cuyos platos fuertes cuestan, en su mayoría, más que el máximo observado. Con $100–$270 la aplicación diría «cabe» de lugares que no caben. La ubicación de Las Alitas la infiero del nombre de su página; sin él serían 5 muestras y $100–$250.

## 7. Contraste con el INEGI

Tampico, **julio de 2024** (29 meses de antigüedad; es el último periodo de la consulta). Cada fila es una presentación observada; el INEGI no identifica establecimientos y declara el dato por ciudad «únicamente informativo». Fuente: INEGI, [precios promedio del INPC](https://www.inegi.org.mx/app/preciospromedio/?bs=18), [libre uso con atribución](https://www.inegi.org.mx/inegi/terminos.html).

| Grupo | Presentaciones | Mínimo | Mediana | Máximo |
|---|--:|--:|--:|--:|
| Loncherías, torterías y taquerías (orden + refresco) | 8 | $77 | $103 | $129 |
| Restaurante, plato individual + bebida | 10 | $115 | $285 | $534 |
| Cafetería, bebida + postre | 4 | $102 | $141 | $234 |
| Cine, boleto | 5 | $44 | $68 | $111 |

Los tacos coinciden con la muestra; los restaurantes son claramente más caros que ella. No sustenta ninguna referencia por su antigüedad.

## 8. Entretenimiento (viabilidad)

| Actividad | Qué hay | Dictamen |
|---|---|---|
| La Rueda de Tampico | [Página del municipio](https://tampico.gob.mx/la-rueda-de-tampico/): $130 adultos, $110 niñez e INAPAM; sin fecha, y la prensa cita otros montos | **Viable** como precio publicado del lugar, tras fechar y autorizar la fuente |
| Cine (12) | Las portadas de Cinépolis y Cinemex no publican tarifas; no entré al flujo de compra. Agregadores de cartelera dan montos (no verificados) | No viable hoy |
| Boliche (Increibowl) | El buscador muestra un paquete en su sitio, pero el dominio no resuelve | No verificable |
| Parque Safari Altamira | Solo prensa de hace más de 12 meses | No viable |
| Billar (15) | Nada | No viable |
| Arcades y Recórcholis | Su `robots.txt` impide la lectura | No consultado |

Ampliar entretenimiento no pasa a ser obligatorio.

## 9. Impacto proyectado

Matriz de la auditoría (288 búsquedas por presupuesto, 2 personas, mismas semillas) con los rangos del punto 6 **solo en memoria**. Es una simulación, no una carga.

| Escenario | Planes con todo costo conocido ($800) | Tandas iguales $150 vs $3,000 | Iguales $300 y $800 vs $3,000 | Paradas a $150: tacos / restaurante / mariscos y rápida |
|---|--:|--:|--:|---|
| Sin referencias (hoy) | 26 % | 285/288 | 288/288 | 83 / 103 / 57 |
| Solo tacos | 32 % | 149/288 | 288/288 | 0 / 150 / 93 |
| Tacos y restaurante | 40 % | 58/288 | 288/288 | 0 / 0 / 237 |

- Con lo validado hoy (nada), **el producto no cambia**.
- El presupuesto bajo «diferencia» excluyendo lo que se conoce y **sustituyéndolo por lugares de costo desconocido**, que pueden ser más caros. Es un efecto indeseado.
- Con $300 o más, ninguna tanda cambia.
- Es el sesgo que la decisión del punto 1 impide: activar solo algunas de las cuatro subcategorías de la ranura «comer».

## 10. Procedencia y almacenamiento [P]

| Dónde | Qué | Versionado |
|---|---|---|
| `src/config/referencias-economicas.ts` | la entrada actual más `municipios` y `observadaDesde`: rango, consumo, número de muestras y método | Sí, cuando se apruebe una entrada |
| Este documento | agregados, nombres de establecimientos y tipo de fuente, sin sus montos; INEGI con atribución | Sí |
| `research/samples/economia/` | un registro por establecimiento (abajo) | **No** (ignorado por Git) hasta resolver las condiciones de uso |
| En ningún sitio | cartas, fotos, PDF o páginas completas | — |

```json
{ "ref": "denue:…", "subcategoria": "…", "municipio": "038", "url": "…",
  "fuente": "carta_propia | pedido_en_linea | proveedor",
  "canal": "presencial_declarado | no_declarado | pedido_en_linea",
  "consultado": "AAAA-MM-DD", "publicado": null,
  "partes": { "principal": 0, "bebida": 0 }, "consumo": 0 }
```

El archivo de esta exploración (`muestras-2026-12-07.json`) tiene los montos y las URL; le falta `ref`. No hay scripts, tablas ni tareas nuevas en el repositorio. Revisión manual cada 6 meses; con muestras de más de 12 meses la entrada se retira [P].

**Condiciones de reutilización pendientes:** ningún sitio de establecimiento declara permiso de reutilización. Solo el INEGI lo tiene confirmado.

## 11. Antes de cargar la primera entrada [P]

- `validarReferencias` no comprueba que categoría y subcategoría existan: añadir una lista cerrada, contrastada con la tabla `categories` en una prueba de integración.
- `validada` exige `muestras >= 5`.
- Actualizar la prueba que hoy exige `entradas: []`.
- Repetir la matriz del punto 9. No pueden romperse: ninguna búsqueda pierde planes sin motivo económico explícito, un desconocido nunca es gratuito y ningún plan «compatible» tiene un máximo mayor que el límite.

## 12. Contratos

Aprobados [C] e implementados en F6.1. La estructura vive en [PROPUESTA-CONTRATOS-F6](PROPUESTA-CONTRATOS-F6.md). Para la economía solo añade `costo.referencia`, distinto de `null` cuando una referencia aportó al monto.

## 13. Diseño

El presupuesto sigue siendo un elemento principal, con cinco casos: publicado (monto, unidad, fuente y fecha), estimado (rango y consumo que cubre), gratuito confirmado, «Sin costo previsto» y por confirmar (nunca $0 ni vacío). El total muestra el rango conocido, las paradas sin dato y que no incluye transporte. Con la evidencia actual, «por confirmar» será el caso habitual. Un plan con evaluación incierta no se presenta como compatible [C] ([DESIGN §8](DESIGN.md#8-comunicación-y-confianza)). Penpot no se modificó.

## 14. Pendientes

- **Revisión económica previa al lanzamiento**, en [F9](ROADMAP.md#f9-preparación-del-lanzamiento-público).
- Solo si algún día se retoman las muestras: definir el consumo de tacos («platillo individual u orden definida» o «orden de 5 tacos y bebida», como mide el INEGI) y cómo acreditar la vigencia de una carta sin fecha.
