# Calibración de F4

Informe del 2026-12-06. Mediciones de solo lectura con el catálogo real, en el equipo de desarrollo. Las reglas de opcionales (§4) y de orden nocturno (§6) están aprobadas **[C]** e implementadas; las cifras son posteriores a ellas salvo las marcadas «antes» (medidas sobre `17f7e35`).

## Resumen

| Tema | Estado |
|---|---|
| Opcionales | **[C]** implementada; 500 m y 50 % como valores iniciales |
| Orden nocturno | **[C]** implementada, en salidas de 19:00 a 06:00 |
| Topes | **[C]** aprobados |
| Alternativas: orden de recorte | **[P]** conservar; revisarlo en F7 |
| Ambos catálogos en una tanda | **[P]** conservar (sin mezclar dentro de un plan), pendiente de la revisión legal |
| Sesgo con intereses activos | **[P]** sin cambio por ahora |

## Método

- Sábado 2026-12-12. Orígenes: Tampico, Madero y Altamira completos; Plaza de Armas, Playa Miramar y centro de Altamira con radio de 3 km.
- Matriz del ROADMAP: $0, 200, 500, 1,000 y 2,000 × 1, 2 y 4 personas × 2 h, 5 h y sin límite, semillas `a`, `b`, `c`: 810 tandas por modo a las 12:00. Noche (23:30 y 03:00): $0 y 1,000, 2 h y sin límite, 2 personas, 72 tandas por hora.
- Ejemplos: $1,000, 2 personas, sin tiempo máximo, semillas `d0`… (10 a las 12:00, 40 a las 23:30) desde los 6 orígenes.
- «×10» multiplica `candidatosPorRanura`, `candidatosPorOpcional`, `evaluaciones` y `evaluacionesPorTurno`. Los tiempos incluyen la carga desde PostgreSQL.
- Los tres intereses son comer, arte y cultura, y compras.
- Reproducir: `bun scripts/medir/medir-generacion.ts` (candidatos, matriz, noche y variedad) y `bun research/calibracion/<reglas|alternativas|tope-opcional|decisiones|filtro>.ts`.

## 1. Alternativas

En los ejemplos de Tampico y Altamira: 42 alternativas, 12 paradas conservadas comprobadas y **ninguna dura menos** (con la regla de opcionales hay menos planes de dos paradas; en Altamira, ninguno). El único cine de Altamira se sustituye por un billar o un parque de diversiones.

**Sí hay casos reales** descartados porque `evaluar` acorta primero la parada conservada, aunque acortar la nueva habría bastado (planes de varias paradas, Sorpréndeme, $1,000, 12:00 y 18:00, semillas `a` a `e`):

| Tiempo máximo | Reemplazos que habrían cabido | Consultas cuya lista cambia | Quedan con menos de tres |
|---|---|---|---|
| 2 h | 142 | 8 de 58 | 8 |
| 2.5 h | 55 | 2 de 82 | 2 |
| 3 h | 575 | 2 de 104 | 0 |
| 4 h | 16 | 0 de 101 | 0 |
| Sin límite | 0 | 0 de 101 | 0 |

Ejemplo (2.5 h): «Plaza Laguna → Saturno», 60 + 75 min. Con «Clásico Mercadito» en la primera parada, `evaluar` da 60 + 65 y se descarta; 50 + 75 habría cabido.

**[P] Conservar.** Repartir el recorte de otra forma exige guardar duraciones en el plan: hoy un plan es plantilla y lugares, y al reevaluarlo volvería a recortar la conservada, con horas distintas de las mostradas. F7 (reemplazo y reevaluación) tiene que definir ese estado.

## 2. Matriz y topes

| Bloque | Incompletas | `limite_de_busqueda` | Evaluaciones: mediana · p95 · máx. | ms: mediana · p95 · máx. |
|---|---|---|---|---|
| 12:00 Sorpréndeme, actual | 0 de 810 | 0 | 9 · 34 · 131 | 43 · 81 · 120 |
| ×10 | 0 | 0 | 9 · 248 · 2,021 | 43 · 92 · 462 |
| 12:00 tres intereses, actual | 0 de 810 | 0 | 6 · 25 · 133 | 44 · 85 · 149 |
| ×10 | 0 | 0 | 6 · 160 · 2,068 | 45 · 89 · 504 |
| 23:30, actual | 0 de 72 | 0 | 146 · 311 · 311 | 48 · 101 · 127 |
| ×10 | 0 | 0 | 660 · 2,438 · 2,443 | 69 · 465 · 509 |
| 03:00, actual | 38 de 72 (36 vacías) | 14 | 293 · 2,000 · 2,000 | 59 · 189 · 260 |
| ×10 | 36 (36 vacías) | 0 | 847 · 12,078 · 12,335 | 71 · 1,338 · 1,711 |

Todos los planes devueltos fueron válidos. A las 03:00, antes de la regla de opcionales eran 42 incompletas, 36 `limite_de_busqueda` y un p95 de 446 ms: ahora se gastan menos evaluaciones en combinaciones con opcional.

**Qué aparece al ampliar:**

- **12:00:** ningún plan más. Cambia la composición de 36 (Sorpréndeme) y 120 (intereses) tandas, y lo explica `candidatosPorOpcional`: encuentra una opcional para planes que tenían una sola parada, sin cubrir más intereses.
- **23:30:** nada.
- **03:00:** 2 escenarios ganan un plan de Noche fuera (p. ej. «Bar Las Torres»), por `evaluaciones`. Las 36 vacías siguen vacías por franja poco razonable.

**[C] Topes aprobados (2026-12-06):** `candidatosPorRanura` 20, `candidatosPorOpcional` 5, `evaluaciones` 2,000 y `evaluacionesPorTurno` 200; y los de producto, 3 planes por tanda, 3 alternativas y memoria de 60 experiencias o 20 generaciones. Ampliar diez veces los de búsqueda multiplica por siete el p95 de las 03:00 para ganar dos planes; los de producto no se compararon. Tiempos medidos en el equipo de desarrollo, no en producción.

## 3. Variedad: Sorpréndeme frente a intereses

Cinco tandas seguidas, $1,000, 12:00, 20 semillas por municipio.

| Modo | Familias en la 1.ª tanda | Solo comida o café | Con alguna comida (antes → ahora) | Plantillas que nunca salen |
|---|---|---|---|---|
| Sorpréndeme | 3.0 | 18 % | 60 → 38 % | — |
| comer | 2.0 | 67 % | 67 → 67 % | paseo, visita cultural, diversión, compras, noche, recorrido |
| arte y cultura | 2.0 | 9 % | 34 → 19 % | — |
| aire libre | 2.0 | 0 % | 43 → 38 % | comida, café, visita cultural, diversión, compras, noche |
| noche | 3.0 | 13 % | 73 → 43 % | — |
| tres intereses | 3.0 | 33 % | 60 → 59 % | paseo, diversión, noche |

**[P] Sin cambio.** Con Sorpréndeme y con intereses variados la mayoría de las experiencias no es solo de comida (criterio de F4). Con solo «comer» o «aire libre», las plantillas con una ranura obligatoria afín no se agotan en cinco tandas y las demás no salen.

## 4. Opcionales **[C]**

Una opcional entra si añade un interés pedido que lo ya elegido no cubre. Si no, solo si está a 500 m o menos de las paradas que tiene junto y un sorteo reproducible amplía esa experiencia (en `PARAMETROS.opcionales`). Los 500 m y el 50 % son **valores iniciales [C]**: no se compararon con otros. El sorteo depende de la semilla, las obligatorias y la ranura, no del candidato: por candidato, con cinco cafés entraría casi siempre alguno.

**Paradas por plan** (antes → ahora):

| Escenario | Planes con ranura opcional que la usan | Una parada | Dos | Tres |
|---|---|---|---|---|
| Matriz 12:00, Sorpréndeme (2,430 planes) | 78 → 35 % | 1,296 → 1,908 | 1,086 → 474 | 48 → 48 |
| Matriz 12:00, tres intereses (2,430) | 78 → 50 % | 765 → 1,098 | 1,425 → 1,212 | 240 → 120 |
| Ejemplos 12:00, Sorpréndeme (180) | 98 → 40 % | 66 → 131 | 112 → 47 | 2 → 2 |
| Ejemplos 12:00, arte y cultura (180) | 99 → 34 % | 45 → 133 | 121 → 47 | 14 → 0 |
| Ejemplos 12:00, tres intereses (180) | 99 → 71 % | 44 → 52 | 113 → 115 | 23 → 13 |
| Ejemplos 23:30 (720) | 5 → 3 % | 700 → 710 | 20 → 10 | 0 → 0 |

En la matriz nocturna no entra ninguna, ni antes ni ahora.

**Opcionales que entran:**

| Escenario | Total | Añaden un interés | No añaden | De ellas, a más de 500 m |
|---|---|---|---|---|
| Matriz Sorpréndeme | 1,110 → 498 | — | 1,110 → 498 | 72 → 0 |
| Matriz tres intereses | 1,557 → 1,020 | 684 → 612 (comer) | 873 → 408 | 198 → 0 |
| Ejemplos arte y cultura | 149 → 47 | 0 → 0 | 149 → 47 | 45 → 0 |
| Ejemplos tres intereses | 142 → 108 | 92 → 90 (comer) | 50 → 18 | 10 → 0 |

El único interés que añaden es «comer»: las ranuras opcionales son comida, café o paseo, y arte y cultura o compras solo los cubren ranuras obligatorias. La proporción final queda por debajo del 50 % en Sorpréndeme porque no siempre hay un candidato a 500 m que quepa.

Dos consecuencias:

- Con «Generar más», una experiencia mostrada con opcional puede volver sin ella. Es el peldaño 5 de la escalera (misma plantilla y ancla): solo cuando no queda nada más.
- Las alternativas por parada no aplican esta regla: cambian una opcional que ya está en el plan.

## 5. Ambos catálogos en una tanda

6 orígenes, 20 semillas, 12:00 (120 tandas por modalidad).

| Modalidad | $1,000 | $0 |
|---|---|---|
| Solo principal | 360 planes | 20 planes; 100 tandas vacías |
| Solo OSM | 360 planes, solo paseos y recorridos | 360 planes |
| Ambos, un catálogo por plan (actual) | 360; 85 % de las tandas muestran ambos | 360 |
| Mezcla dentro del plan | 360; 44 planes mezclados | Igual que la actual |

OSM sostiene el presupuesto $0 y el principal aporta la comida y la diversión; permitir ambos en la tanda conserva las dos cosas. Mezclar dentro de un plan («Monumento a Benito Juárez (OSM) → Paseo La Cortadura») no completa más tandas. Se vio un posible duplicado entre planes de una tanda («Plaza de La Libertad» y «Centro tampico», a 100 m o menos; sin verificar).

**[P] Conservar** lo actual. La mezcla y la publicación siguen sujetas a la revisión legal.

## 6. Orden nocturno **[C]**

En las salidas que empiezan entre las 19:00 y las 06:00 (las 06:00 excluidas), con la tanda ya elegida pasan al final los planes con alguna parada fuera de su franja preferente, según la hora local de llegada, y sin horario publicado. La ventana (`PARAMETROS.ordenNocturno`) empieza donde la franja «noche». Con fecha sin hora no actúa. Una primera versión desde las 22:00 dejaba que un plan a deshora encabezara en 97 de 120 tandas de Sorpréndeme a las 20:30 y 21:59.

Vale para cualquier actividad, conserva el orden dentro de cada grupo y, si todos están así, no cambia nada. Un horario publicado pero contradictorio entre fuentes cuenta como desconocido, igual que en el evaluador. Un parque o monumento puede aparecer (la franja de noche es admisible), pero dentro de la ventana no encabeza si hay otra opción.

| 23:30 | Antes | Ahora |
|---|---|---|
| Matriz: tandas con otra opción donde encabeza un plan a deshora (de 36) | 32 | 0 |
| Ejemplos: lo mismo (de 240) | 181 | 0 |
| Ejemplos: un parque o monumento sin horario aparece | 207 | 196 |
| Ejemplos: y encabeza | 181 | 0 |

La diferencia en apariciones viene de la regla de opcionales: el orden no quita planes. En las otras 36 tandas de la matriz todos los planes están así; queda el orden de la selección y cada plan conserva su aviso de horario. A las 03:00 pasa lo mismo en las 36 tandas con planes.

**Por hora** (la misma petición con la regla apagada y con ella; $1,000, 6 orígenes, semillas `d0` a `d19`, 120 tandas por celda). «Cambia» cuenta las tandas cuyo primer plan es otro; «afín», las que conservan algún plan que cubre el interés:

| Salida | Sorpréndeme: cambia | Interés «noche»: cambia · afín | Interés «aire libre»: cambia · afín |
|---|---|---|---|
| 18:00 | 0 | 0 · 120 | 0 · 120 |
| 18:59 | 0 | 0 · 120 | 0 · 120 |
| 19:00 | 97 | 0 · 120 | 0 · 120 |
| 19:59 | 97 | 0 · 120 | 0 · 120 |
| 20:30 | 97 | 0 · 120 | 0 · 120 |
| 21:59 | 97 | 0 · 120 | 0 · 120 |
| 23:30 | 89 | 38 · 120 | 120 · 120 |
| 03:00 | 0 | 0 · 120 | 0 · 0 |
| 05:59 | 0 | 0 · 60 | 0 · 60 |
| 06:00 | 0 | 0 · 0 | 0 · 120 |

- **El plan afín nunca sale de la tanda:** la regla solo reordena. Los ceros de la columna «afín» son horas en las que ya no había ninguno sin ella.
- **De 19:00 a 21:59**, en Sorpréndeme no encabeza ningún plan a deshora habiendo otro (0 de 120 en cada hora) y el primer plan con interés explícito no cambia.
- **A las 18:00** la tanda queda igual que sin la regla. A las 18:59 también, aunque en 57 tandas de Sorpréndeme encabeza un plan cuya llegada ya cae de noche: manda la hora de salida.
- **A las 23:30** la regla pesa más que el interés: el plan afín deja el primer lugar en 38 tandas con «noche» y en las 120 con «aire libre».
- **A las 03:00** todos los planes están a deshora y el orden no cambia.

## 7. Candidatos

Lo que carga el repositorio y lo que queda elegible en cada ranura tras el filtro previo (`puedeEntrar`: coordenadas, municipio o radio, duración mínima y presupuesto). Medido el 2026-12-06 con `bun scripts/medir/medir-generacion.ts candidatos`: 45 escenarios por origen (5 presupuestos × 1, 2 y 4 personas × 2 h, 5 h y sin límite). La hora, la semilla y los intereses no cambian la carga ni el filtro, así que cubre los escenarios de la matriz y de la noche.

Cada celda es **cargados → elegibles con $0 · elegibles con $200 o más**; un intervalo indica que varía con las personas o el tiempo máximo. Suman los dos catálogos; la restricción de no mezclarlos dentro de un plan se aplica después.

| Ranura | Tampico | Madero | Altamira | Plaza de Armas | Playa Miramar | Centro de Altamira |
|---|---|---|---|---|---|---|
| **Total cargado → elegible** | 3,721 → 55 · 3,708–3,721 | 2,052 → 25 · 2,052 | 1,659 → 60 · 1,658–1,659 | 1,438 → 17 · 1,361–1,365 | 234 → 5 · 150 | 862 → 27 · 755–756 |
| Pasear | 129 → 53 · 129 | 52 → 20 · 52 | 86 → 54 · 86 | 41 → 15 · 39 | 10 → 3 · 7 | 39 → 22 · 33 |
| Comer | 2,905 → 0 · 2,905 | 1,672 → 0 · 1,672 | 1,344 → 0 · 1,344 | 1,101 → 0 · 1,036 | 188 → 0 · 121 | 682 → 0 · 589 |
| Café o helado | 366 → 0 · 366 | 198 → 0 · 198 | 143 → 0 · 143 | 142 → 0 · 137 | 12 → 0 · 8 | 91 → 0 · 86 |
| Exposición | 28 → 0 · 26–28 | 6 → 1 · 6 | 3 → 0 · 3 | 22 → 0 · 21–22 | 0 → 0 · 0 | 2 → 0 · 2 |
| Diversión | 53 → 0 · 42–53 | 16 → 0 · 16 | 14 → 0 · 13–14 | 31 → 0 · 28–31 | 2 → 0 · 1 | 11 → 0 · 10–11 |
| Compras | 38 → 0 · 38 | 13 → 0 · 13 | 8 → 0 · 8 | 5 → 0 · 5 | 1 → 0 · 1 | 3 → 0 · 2 |
| Comer o café (opcional de compras) | 3,271 → 0 · 3,271 | 1,870 → 0 · 1,870 | 1,487 → 0 · 1,487 | 1,243 → 0 · 1,173 | 200 → 0 · 129 | 773 → 0 · 675 |
| Bar o antro | 189 → 0 · 189 | 89 → 0 · 89 | 54 → 0 · 54 | 88 → 0 · 87 | 15 → 0 · 9 | 29 → 0 · 28 |
| Patrimonio | 13 → 2 · 13 | 6 → 4 · 6 | 7 → 6 · 7 | 8 → 2 · 8 | 6 → 2 · 3 | 5 → 5 · 5 |

- **Con $0** solo quedan candidatos en pasear, patrimonio y una exposición en Madero: el resto no tiene gratuidad confirmada ni «Sin costo previsto».
- **Con $200 o más** el filtro casi no descarta en los municipios completos; con radio descarta además lo que la caja de preselección trae fuera de los 3 km.
- **Ranuras escasas:** exposición, compras y diversión en Playa Miramar (ninguna exposición) y en el centro de Altamira.

**Costo de compartir reglas con `evaluar`** (antes: `8994a00`). `research/calibracion/filtro.ts`, en memoria y sin base de datos, 72 escenarios; cinco corridas alternando el código anterior y el nuevo, mediana en ms:

| Medida | Antes | Ahora |
|---|---|---|
| Filtro previo sobre todo lo cargado | 84 (70–96) | 84 (64–89) |
| `evaluar` sobre cada lugar por separado | 1,022 (949–1,103) | 1,033 (953–1,156) |
| Generar las tandas | 2,168 (1,882–2,297) | 2,178 (1,957–2,407) |

La diferencia queda dentro de la variación entre corridas. Los lugares filtrados, los hallazgos y las tandas son idénticos antes y después.
