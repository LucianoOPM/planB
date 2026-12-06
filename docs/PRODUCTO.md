# Producto

Resumen operativo de [PROYECTO.md](../PROYECTO.md). Ante cualquier diferencia manda `PROYECTO.md`; este archivo añade aclaraciones e identificadores de criterios de aceptación para poder referenciarlos desde el roadmap.

Leyenda de estado: **[C]** decisión confirmada · **[P]** propuesta técnica, revisable · **[?]** pendiente de validación.

## 1. Alcance del MVP

Definición del producto: [PROYECTO.md §2](../PROYECTO.md#2-definición-del-producto) **[C]**. Incluido y excluido: [PROYECTO.md §4](../PROYECTO.md#4-alcance-del-mvp) **[C]**.

Plan B da **recomendaciones, no garantías**, y las **alternativas** compatibles son parte central de cada plan. El catálogo es un recurso para generar planes; no se exige información completa de cada lugar.

Recordatorio de exclusiones que más tientan a colarse: cuentas, favoritos o historial persistente, portal de establecimientos u organizadores, panel administrativo, reservaciones, disponibilidad de mesas, aforo o boletos, pagos o intermediación, monitoreo en tiempo real, cartelera independiente de eventos (pospuesta), notificaciones, clima, navegación GPS, reseñas propias. No crear tablas, permisos, integraciones ni endpoints para ellas ([§3](../PROYECTO.md#3-decisiones-consolidadas)).

## 2. Flujos

### 2.1 Generar planes (flujo principal) [C]

1. Ubicación: permiso explícito de geolocalización; si falla o se rechaza, selección de municipio o punto de referencia.
2. Presupuesto (MXN, total o por persona, admite $0), número de personas. Fecha = hoy por defecto.
3. Opciones avanzadas plegadas: duración, hora de inicio/franja, compañía, menores, intereses ([§2.4](#24-intereses-del-usuario-c)), radio, transporte.
4. Resultados: planes con costo estimado, duración, actividades y sus alternativas compatibles, supuestos, incertidumbres y procedencia de datos.
5. Acciones: ver detalle, recurrir a alternativas, regenerar («generar más»), sustituir, bloquear, compartir. Cantidad de alternativas y mecanismo de sustitución: **[?]** etapa del generador.

Solo ubicación, presupuesto y personas son obligatorios para obtener resultados.

### 2.2 Agenda de eventos — pospuesta

La cartelera independiente queda fuera del MVP (2026-12-05) **[C]**; los eventos se usan dentro de los planes ([PROYECTO.md §6.5](../PROYECTO.md#65-eventos)). Lo definido antes (exploración sin presupuesto, «planear alrededor de este evento») se conserva en [PROYECTO.md §5](../PROYECTO.md#5-experiencia-de-usuario) solo como referencia si se retoma.

### 2.3 Plan compartido [C]

Enlace público con identificador aleatorio no secuencial. Muestra el plan como snapshot con fecha de generación y aviso de posible desactualización. No incluye el origen del usuario.

### 2.4 Intereses del usuario [C]

El usuario puede indicar opcionalmente qué le apetece hacer. Selección múltiple sobre una lista fija:

Comer algo · Conocer la ciudad · Hacer deporte · Divertirse · Relajarse · Arte y cultura · Salir de noche · Actividades al aire libre · Asistir a eventos · Ir de compras.

- Por defecto: **«Sorpréndeme»** (ningún interés seleccionado).
- Los intereses **priorizan, no restringen**: aumentan la puntuación de los candidatos afines, pero no excluyen al resto. Un plan de «Conocer la ciudad» puede incluir una comida complementaria.
- Las restricciones duras siguen siendo presupuesto, fecha y horario, ubicación y radio, compañía y menores. Los intereses nunca las relajan.
- Sin perfiles de gustos, historial, embeddings ni aprendizaje del comportamiento: la afinidad se calcula solo con los intereses de la solicitud y la clasificación del catálogo ([§3.2](#32-clasificación-del-catálogo-y-criterios-de-selección)).
- **[P]** Si ningún plan cubre un interés elegido, indicarlo en los resultados en lugar de ocultarlo.

## 3. Reglas de negocio

Las reglas completas están en [PROYECTO.md §6](../PROYECTO.md#6-reglas-de-negocio). Resumen de las que condicionan el diseño del motor:

| Tema | Regla | Estado |
|---|---|---|
| Límite de presupuesto | Por persona × participantes = límite grupal | [C] |
| Aritmética | Centavos enteros (`amountMinor`); nunca punto flotante | [C] |
| Precios | Híbrido: publicado > estimación específica > estimación por subcategoría > desconocido; siempre se distingue cuál es, con unidad de cobro (persona, entrada, partida, mesa, hora, grupo…); rangos mejor que precisión artificial. Gastronomía: consumo de referencia por subcategoría con muestras locales (presencial y delivery por separado). Recreación y cultura: precios específicos publicados | [C] |
| Frecuencia de actualización | Eventos cada 24 h; precios específicos y horarios cada 30 días; configurable por fuente; última información válida ante fallos; datos vigentes, desactualizados o desconocidos | [C] |
| Fuentes, rangos por subcategoría y almacenamiento de precios | Pendientes de la adquisición experimental | [?] |
| Plan ajustado | Suma de **máximos** estimados ≤ presupuesto | [P] regla conservadora |
| Solo cabe el mínimo | Se muestra aparte como «puede exceder el presupuesto», no como plan validado | [P] |
| Precio desconocido | Nunca equivale a gratuito | [C] |
| Precio desconocido en planes con presupuesto | Excluir, menor prioridad o aviso: se decide en la etapa del generador (sustituye «excluida del generador; visible en agenda») | [?] |
| Presupuesto $0 | Solo actividades con gratuidad respaldada; advertir que el traslado puede costar | [C] |
| Horarios | Opcionales. Publicado → priorizar compatibles y no contradecirlo, sin garantizar apertura. Desconocido → recomendable con incertidumbre y posible menor prioridad. Nunca inventados (ni por IA ni por categoría) | [C] |
| Duración de actividad | Estimable por reglas de categoría (sugerencia del planificador, no dato del lugar) | [C] |
| Cierres conocidos | Temporales y permanentes se consideran; sin monitoreo en tiempo real | [C] |
| Alternativas | Por actividad principal cuando existan opciones razonables; pueden ser de otra categoría con propósito equivalente; nunca inventadas ni incompatibles | [C] |
| Transporte | Fuera del presupuesto en el MVP, con aviso explícito | [C] |
| Zona horaria | `America/Monterrey` para interpretar fecha/hora; instantes con zona; eventos de día completo con fecha local | [C] |
| Hoy | No recomendar actividades cuyo inicio ya pasó salvo acceso posterior confirmado | [C] |
| Duración omitida | Planes razonables dentro del mismo día, duración visible | [C] |
| Distancias | Haversine solo para prefiltrar; rutas solo para candidatos relevantes; sin transporte público fiable → decirlo | [C] |
| Diversidad | Objetivo 3–6 planes, no cuota; actividades repetidas permitidas, duplicados exactos y reordenamientos no | [C] |
| Eventos | Complementarios, no obligatorios; combinables con actividades permanentes. Fecha conocida y ubicación identificable para entrar en un plan fechado; sin hora o sin precio publicados → permitido con aviso; nunca finalizados ni cancelados conocidos; sustituibles por una actividad permanente; actualización cada 24 h; sin verificar boletos | [C] |
| IA | Incluida desde el MVP como complemento, sujeta a validación técnica y económica en fase 0. Solo propone secuencias de IDs existentes y textos; nunca precios, horarios ni disponibilidad | [C] |
| Datos recopilados (incl. por IA) | Toda información lleva fuente identificable y fecha de consulta | [C] |

### 3.1 Aclaraciones de redacción

- **[C]** «Conservar actividades favoritas dentro del plan» ([§5](../PROYECTO.md#flujo-principal)) se llama **«bloquear actividad»**: fijarla durante la sesión. No es la función «favoritos» excluida.
- **[C]** Tampico, Ciudad Madero y Altamira se tratan como **una sola zona metropolitana**. Un plan puede combinar actividades de distintos municipios; no hay mínimos por municipio.
- **[C]** Transporte: parámetro opcional. Sin fuente fiable de transporte público, mostrar solo lo calculable (por ejemplo, distancia) y señalar la limitación. Nunca inventar tiempos de traslado.
- «Agotado» y «cancelado» solo se conocen si la fuente lo publica; la ausencia de dato se trata como disponibilidad desconocida, no como disponible. No se consulta disponibilidad de boletos ni de lugares.
- Límites de entrada (máximo de personas, monto máximo, horizonte de fechas) **[?]**: se fijan en la fase 3. Propuesta inicial para discutir: 1–20 personas, presupuesto ≤ $50,000 MXN, fechas hasta 60 días.

### 3.2 Clasificación del catálogo y criterios de selección

**Cuatro niveles de clasificación [C].** Un lugar puede relacionarse con varios intereses y varias actividades.

| Nivel | Qué es | Cardinalidad | Ejemplo |
|---|---|---|---|
| Categoría original | Clasificación tal como la publica la fuente (clase SCIAN del DENUE, `taxonomy` de Overture, etiquetas OSM, tabla del SIC). Se conserva sin alterar | Una por registro de fuente | DENUE 722512 «Restaurantes con servicio de preparación de pescados y mariscos» |
| Categoría normalizada | Vocabulario propio del proyecto que unifica las fuentes | Una por lugar | Restaurante de mariscos |
| Intereses | Intereses de [§2.4](#24-intereses-del-usuario-c) que el lugar puede satisfacer | Varios | Comer algo, Salir de noche |
| Actividades | Lo que realmente se puede hacer ahí | Varias | Comer; ver el atardecer en terraza |

El vocabulario de categorías normalizadas, la correspondencia con las fuentes, los intereses y los campos se proponen en [ARQUITECTURA.md §3.1](ARQUITECTURA.md#31-especificación-del-catálogo-c) **[C]**.

**Selección: catálogo amplio [C].**

- Conservar todo establecimiento potencialmente útil aunque no interese a todos los usuarios: gimnasios, panaderías, dulcerías, librerías, instalaciones deportivas, etc.
- Excluir únicamente lo que claramente no aporta valor al producto o no es una actividad accesible al público.
- Conservar no implica recomendar: un lugar puede quedar en el catálogo sin recomendarse por defecto o hasta completar información.
- Los archivos crudos se conservan completos, sin importar los filtros posteriores.

**Estado de uso [C].** Es un atributo simple del lugar, no un mecanismo aparte. Ningún estado es un filtro rígido ligado a los intereses.

| Estado | Uso | Ejemplos |
|---|---|---|
| Recomendable | Candidato en cualquier plan, incluido «Sorpréndeme» | Restaurante, parque, museo, cine |
| Contextual | También puede aparecer en «Sorpréndeme» cuando resulta relevante para el plan (por ejemplo, una panadería junto a un paseo); con un interés afín gana prioridad | Gimnasio, panadería, dulcería, librería, instalación deportiva |
| Pendiente de validación | Conservado, pero no se usa en planes hasta validarlo | Nombre genérico, parque sin nombre, coordenadas dudosas, templo sin respaldo patrimonial |
| Excluido del catálogo utilizable | No se usa; el registro sigue en los archivos crudos | Hospedaje, casinos y apuestas |

**Casos decididos [C]:**

- Se conservan los puestos semifijos identificables, los gimnasios e instalaciones deportivas, y las panaderías, dulcerías y librerías.
- Los templos se conservan como candidatos de interés cultural o turístico.
- Los parques sin nombre quedan pendientes de validación.
- Los salones de fiestas solo se consideran cuando exista una actividad accesible al público.
- El hospedaje queda fuera de las recomendaciones iniciales del MVP.
- Se excluyen casinos, apuestas, industrias, oficinas y establecimientos claramente ajenos al propósito de la aplicación.

Ningún registro se elimina de los archivos crudos. Tampoco se descarta un establecimiento solo por su número de empleados, ni un registro de Overture solo por su confianza.

## 4. Criterios de aceptación del producto

Derivados de [PROYECTO.md §12](../PROYECTO.md#12-pruebas-y-criterios-de-aceptación). Los identificadores se usan en [ROADMAP.md](ROADMAP.md).

| ID | Caso | Resultado esperado | Verificación |
|---|---|---|---|
| AC-01 | Presupuesto por persona, 4 asistentes | Límite grupal = monto × 4 | Unitaria |
| AC-02 | Precio por grupo y por hora | No se multiplica por personas; sí por horas | Unitaria |
| AC-03 | Presupuesto $0 | Solo actividades conocidas como gratuitas | Unitaria |
| AC-04 | Rango cuyo máximo supera el presupuesto | No se clasifica como plan ajustado | Unitaria |
| AC-05 | Evento fuera de fecha o cancelado | No se recomienda | Unitaria |
| AC-06 | Actividades solapadas o traslado imposible | Combinación rechazada | Unitaria |
| AC-07 | Duración omitida | Planes razonables dentro del mismo día | Unitaria |
| AC-08 | Menores presentes | Excluye restricciones de edad incompatibles conocidas; señala incertidumbre | Unitaria |
| AC-09 | Actividad repetida entre planes | Permitida; duplicado exacto rechazado | Unitaria |
| AC-10 | Evento bloqueado al regenerar | Se conserva o se informa imposibilidad | Unitaria |
| AC-11 | Fallo de IA, rutas o fuente | Degradación clara sin fabricar datos | Unitaria / integración |
| AC-12 | Importación repetida | No duplica registros | Integración |
| AC-13 | Sin permiso de ubicación | Selección manual funcional | Manual en móvil |
| AC-14 | Plan compartido | No revela origen ni promete vigencia | Unitaria + manual |
| AC-15 | Hoy, actividad ya iniciada | No se recomienda salvo acceso posterior confirmado | Unitaria |
| AC-16 | Precios enviados por el cliente | Se ignoran; el servidor recalcula | Unitaria |
| AC-17 | «Sorpréndeme» (sin intereses) | Planes variados; ningún interés actúa como filtro | Unitaria |
| AC-18 | Intereses seleccionados | Los candidatos afines puntúan más; los no afines siguen siendo elegibles como complemento | Unitaria |
| AC-19 | Estados de uso | Un lugar contextual puede aparecer en «Sorpréndeme» y gana prioridad con su interés; los pendientes y excluidos nunca aparecen en planes | Unitaria |
| AC-20 | Precio desconocido | Nunca se trata como gratuito (tampoco con presupuesto $0) | Unitaria |
| AC-21 | Lugar sin horario conocido | Sigue siendo elegible; se marca la incertidumbre | Unitaria |
| AC-22 | Horario publicado incompatible con el intervalo, o cierre conocido | No se recomienda | Unitaria |
| AC-23 | Evento sin fecha conocida / sin hora publicada | Sin fecha: fuera de un plan fechado. Sin hora: permitido con aviso | Unitaria |
| AC-24 | Actividad principal con opciones compatibles en el catálogo | El plan ofrece alternativas compatibles; si no las hay, no se inventan ni se rellenan con incompatibles | Unitaria |

AC-15 y AC-16 se añaden porque son reglas explícitas de §6.1 y §8.4 sin caso en §12. AC-17 a AC-19 derivan de la decisión de intereses del 2026-12-05 ([§2.4](#24-intereses-del-usuario-c), [§3.2](#32-clasificación-del-catálogo-y-criterios-de-selección)). AC-20 a AC-24 derivan de la definición de Plan B del 2026-12-05 (precios, horarios, eventos y alternativas).
