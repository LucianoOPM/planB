# ¿Qué hacer? — Documento maestro del proyecto

> Estado: planificación inicial · Nombre provisional · Mercado inicial: Tampico, Ciudad Madero y Altamira, Tamaulipas, México.

## 1. Propósito del documento

Este documento constituye la fuente de verdad inicial para un agente encargado de preparar la documentación técnica y desarrollar la aplicación. Consolida las decisiones funcionales, el alcance del MVP, la arquitectura propuesta y los criterios de aceptación. Las propuestas técnicas son revisables cuando la fase de viabilidad aporte evidencia; no ampliar el alcance sin justificarlo.

## 2. Visión y objetivo

Crear una aplicación web orientada a móviles que responda a la pregunta «¿Qué podemos hacer hoy o en una fecha futura con el dinero y tiempo que tenemos?». A partir de la ubicación, presupuesto, número de personas y restricciones opcionales, ofrecer varias experiencias locales útiles, incluyendo actividades permanentes y eventos temporales reales.

No es un directorio de negocios, un chatbot generalista, una red social, una plataforma de reservas ni un marketplace. Su diferenciador es combinar actividades compatibles con los recursos del usuario sin exigir que este conozca de antemano qué quiere hacer.

### Principios

- Priorizar utilidad, simplicidad y confiabilidad sobre volumen de recomendaciones.
- No inventar establecimientos, eventos, tarifas, horarios ni disponibilidad.
- El presupuesto es un máximo, no una meta de consumo.
- La aplicación informa y recomienda; no vende entradas, reserva ni garantiza disponibilidad.
- La experiencia pública no requiere cuenta.
- Comenzar regionalmente y ampliar cobertura únicamente cuando los datos lo permitan.

## 3. Decisiones consolidadas

| Tema | Decisión |
|---|---|
| Cobertura | Tampico, Ciudad Madero y Altamira |
| Plataforma | Web responsive, instalable como PWA |
| Fecha | Hoy por defecto; permitir fechas futuras |
| Ubicación | Geolocalización consentida o selección manual |
| Presupuesto | Total del grupo o por persona, en MXN; aceptar $0 |
| Compañía | Solo, pareja, amigos o familia; considerar presencia de menores |
| Duración | Opcional; determina cuántas actividades caben, no cuántos planes deben mostrarse |
| Preferencias | Intereses opcionales de selección múltiple que priorizan sin restringir; «Sorpréndeme» por defecto (ver [PRODUCTO.md §2.4](docs/PRODUCTO.md#24-intereses-del-usuario-c)) |
| Distancia | Radio máximo opcional; zona metropolitana como cobertura inicial |
| Transporte | Automóvil, a pie o transporte público como dato opcional; mostrar distancias y tiempos aproximados |
| Resultados | Actividades individuales y planes compuestos; cantidad dinámica, objetivo orientativo de 3–6 alternativas |
| Diversidad | Permitir actividades repetidas entre planes, evitar planes equivalentes |
| Precios | Confirmados según fuente o estimaciones identificadas; excluir de planes presupuestados cuando no exista estimación razonable |
| Eventos | Conciertos, ferias, exposiciones, festivales, teatro, deporte y otros eventos locales desde MVP |
| Agenda | Sección independiente de eventos; generar planes alrededor de un evento |
| Interacción | Regenerar, reemplazar, bloquear actividades y compartir mediante enlace |
| IA | Complemento del algoritmo desde el MVP, no autoridad sobre hechos o cálculos |
| Datos | Fuentes externas públicas o autorizadas, importaciones y mantenimiento interno mediante scripts |
| Disponibilidad | Informativa; advertir cuando no esté verificada |
| Cuentas | Sin registro de visitantes ni autenticación en MVP |
| Negocio | Gratuito inicialmente; monetización futura posible |
| Servicios | Admitir servicios de pago cuando su valor y costo estén justificados |

**Decisión de alcance más reciente:** no habilitar publicaciones, registro de establecimientos, cuentas de organizadores ni participación comercial en el MVP. La posibilidad discutida anteriormente queda diferida. No crear tablas, permisos o endpoints para funcionalidades futuras.

## 4. Alcance del MVP

### Incluido

1. Formulario de planificación con ubicación, dinero, personas y opciones adicionales.
2. Catálogo regional de lugares, actividades permanentes y eventos temporales, alimentado por importaciones externas.
3. Motor que construye, valida, ordena y presenta múltiples planes.
4. Agenda independiente con filtro por fecha, municipio y categoría; opción de crear un plan alrededor de un evento.
5. Detalle de planes con horarios orientativos, costos desglosados, fuentes, distancia y traslado aproximados.
6. Regeneración, bloqueo y sustitución de actividades manteniendo las restricciones.
7. Compartir planes mediante enlaces públicos, sin incluir coordenadas personales de origen.
8. Scripts internos de importación, actualización y corrección de datos; instalación PWA básica.

### Excluido

Aplicaciones nativas, cuentas de usuarios, favoritos e historial persistente por usuario, portal comercial, organizadores, moderación pública, panel administrativo completo, reservas, venta de entradas, pagos, publicidad, notificaciones, recomendaciones meteorológicas, navegación GPS, reseñas propias, expansión nacional, sistemas multiagente, infraestructura distribuida.

## 5. Experiencia de usuario

### Flujo principal

1. Solicitar ubicación mediante permiso explícito. Si falla o se rechaza, permitir seleccionar municipio o punto de referencia manual.
2. Solicitar presupuesto, modalidad de presupuesto y cantidad de personas. Fecha por defecto: hoy.
3. Mostrar preferencias avanzadas opcionales: duración, hora de inicio o franja horaria, tipo de compañía, presencia de menores, intereses, radio y transporte.
4. Generar alternativas y mostrar el costo total estimado, duración, actividades y procedencia de datos.
5. Permitir abrir detalles, regenerar resultados, sustituir actividades, conservar actividades favoritas dentro del plan y compartirlo.

No exigir todos los filtros antes de mostrar resultados. La interfaz debe explicar claramente el significado de presupuesto por persona y total. Usar diseño mobile-first, tipografía legible y evitar saturación de tarjetas.

### Agenda de eventos

Permitir explorar eventos sin ingresar presupuesto. Mostrar fecha, recinto, municipio, precio si existe, enlace oficial, estado conocido y última actualización. Un evento elegido puede convertirse en actividad obligatoria del generador; si no cabe dentro de las restricciones, explicar por qué y ofrecer ajustar parámetros, nunca modificar el presupuesto silenciosamente.

## 6. Reglas de negocio

### 6.1 Parámetros

- Presupuesto no negativo, moneda MXN. Si el importe es por persona, multiplicarlo por el número de participantes para calcular el límite total.
- Número de participantes entero positivo. Validar límites técnicos de entrada; definir el máximo durante la implementación.
- Menores: utilizar restricciones de edad conocidas; evitar actividades exclusivamente para adultos cuando existan menores. Si no hay información de edad suficiente, señalar incertidumbre.
- Fecha y hora interpretadas en `America/Monterrey`; almacenar instantes temporales con zona horaria y preservar la fecha local para eventos de día completo.
- Si se selecciona hoy, no recomendar actividades cuyo inicio ya pasó, salvo que la fuente confirme que permiten acceso posterior.
- Duración omitida: no asumir tiempo ilimitado ni plan de varios días. Proponer duraciones razonables dentro de la fecha elegida y mostrarlas.
- Medio de transporte omitido: identificar el supuesto utilizado para estimar traslados; no presentar estimaciones como rutas confirmadas.

### 6.2 Precios

Modelar precio gratuito, por persona, por grupo, por hora, consumo estimado y rango. Incorporar unidad, moneda, mínimo, máximo, fuente, fecha de observación y nivel de confianza. Admitir tarifas diferenciadas por edad cuando haya evidencia.

Trabajar con centavos enteros o decimal exacto; no usar aritmética monetaria de punto flotante. El costo grupal debe considerar cantidad, unidad y duración. Incluir cargos obligatorios conocidos. No incluir transporte en el presupuesto de actividades en el MVP; advertir expresamente esta exclusión y no describir un plan de $0 como salida totalmente gratuita si el traslado pudiera costar dinero.

Regla conservadora propuesta: un plan se considera ajustado cuando la suma de máximos estimados no supera el presupuesto. Si solo el mínimo cabe, mostrarlo aparte como alternativa con riesgo de exceder el presupuesto, no como plan validado. Si no existe una estimación defendible, excluir del generador presupuestado y permitir mostrarlo en la agenda con precio desconocido. Un presupuesto de $0 solo admite actividades conocidas como gratuitas.

Los rangos por categoría deben derivarse de evidencia local documentada y revisarse periódicamente; no asignar precios específicos ficticios. Diferenciar precio publicado, estimación y precio desconocido.

### 6.3 Tiempo y desplazamiento

El total del plan incluye duración de actividades, traslados entre ellas y margen razonable cuando sea necesario. Cuando se conozca el origen y se utilice para planificar, incluir el traslado inicial en la duración estimada e indicar si el regreso está excluido. Respetar ventanas de apertura, fechas de eventos e intervalos sin solapamiento. Si falta horario, marcar incertidumbre; no afirmar compatibilidad horaria verificada.

La distancia por coordenadas (Haversine) sirve para prefiltrar; no confundirla con distancia vial. Consultar un servicio de rutas únicamente para candidatos relevantes. Si no hay cobertura de transporte público, indicar que no se dispone de estimación fiable en lugar de presentar una ruta de automóvil como transporte público.

### 6.4 Diversidad y cantidad

- Objetivo de 3–6 planes iniciales, no una cuota obligatoria. Entregar menos si no existen suficientes alternativas fiables.
- Un plan puede consistir en una sola actividad, por ejemplo un concierto de cuatro horas.
- Permitir que distintos planes compartan restaurante, concierto u otra actividad.
- Evitar duplicados exactos y alternativas que solo cambian el orden sin aportar valor.
- Priorizar variedad de experiencias, rangos de gasto y categorías; penalizar repetición excesiva sin prohibirla.
- No rellenar el tiempo ni agotar el presupuesto artificialmente.
- «Generar más» debe intentar excluir combinaciones ya mostradas.
- Al reemplazar o bloquear una actividad, recalcular y validar todo el plan. Si no existe solución, comunicarlo.

### 6.5 Eventos y disponibilidad

No recomendar eventos conocidos como cancelados, finalizados o agotados. Cuando no se conozca disponibilidad, mostrar el evento como recomendación con enlace oficial y aviso. Distinguir fecha de publicación, fecha del evento y fecha de última comprobación. Las reprogramaciones deben actualizar el catálogo y señalar que un plan compartido puede estar desactualizado. Nunca garantizar precios o entradas.

### 6.6 Ejemplo conceptual

Presupuesto total de $1,500, dos personas, cinco horas: una alternativa puede combinar cena y concierto; otra cena en el mismo restaurante y cine; otra paseo gratuito y postre. Las tres pueden ser válidas si sus costos, horarios y desplazamientos son compatibles. Los nombres, precios y horarios de producción deben provenir del catálogo, no de ejemplos ficticios.

## 7. Datos: estrategia y fase de viabilidad

El principal riesgo del producto es la calidad, cobertura, actualidad y costo de los datos regionales. La existencia de una fuente nacional no demuestra cobertura local suficiente. No se ha ejecutado una extracción real ni validado licencias, cuotas o costos actuales para este documento.

| Fuente candidata | Uso | Evaluación pendiente |
|---|---|---|
| [INEGI DENUE](https://www.inegi.org.mx/app/mapa/denue/) | Establecimientos, coordenadas y categorías económicas | Descargas/API, licencia, vigencia y filtrado local |
| [OpenStreetMap](https://www.openstreetmap.org/) | Parques, playas, lugares turísticos, espacios recreativos | ODbL, atribución, política de consulta y obligaciones de bases derivadas |
| [Sistema de Información Cultural](https://sic.cultura.gob.mx/) | Museos, teatros y centros culturales | Formatos, licencia, actualización y cobertura |
| [Ticketmaster Discovery](https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2/) | Conciertos y espectáculos | Cobertura regional, cuotas, derechos de almacenamiento |
| Carteleras municipales y recintos oficiales | Eventos regionales, fechas y tarifas | Accesibilidad, autorización de reutilización, estabilidad |
| Carteleras de cine | Funciones y horarios | Condiciones de acceso y reutilización |
| Google Places | Enriquecimiento comercial opcional | Costos y restricciones de almacenamiento y visualización |
| JamBase | Música en vivo opcional | Acceso, cobertura y costos |
| IA con búsqueda web | Descubrimiento o extracción complementaria | Evidencia verificable, términos de fuente y costo |
| OpenRouteService u otro proveedor | Rutas y tiempos aproximados | Cobertura por modo, cuotas, términos y costos |

No asumir que datos accesibles públicamente son de libre reutilización. Respetar licencias, atribución, condiciones de API, políticas de acceso y derechos sobre imágenes. No eludir controles de acceso ni automatizar extracción de redes sociales sin autorización. Mantener separados los datos cuyos términos exijan separación; para proveedores que no permitan persistencia, consultar en vivo o no integrarlos.

### 7.1 Importación

Crear scripts independientes por fuente, en TypeScript con Bun. Cada script obtiene los datos autorizados, valida, normaliza, limita a municipios soportados y actualiza registros de manera idempotente mediante identificadores externos estables. Registrar conteos de altas, cambios, errores y elementos descartados. No borrar el catálogo completo si una descarga falla. Distinguir registro no observado, cierre confirmado y error de sincronización.

Deduplicar primero por fuente e identificador; luego por nombre normalizado, ubicación y categoría. Para eventos, incorporar fecha, recinto y organizador si se conoce. No fusionar automáticamente coincidencias ambiguas; revisarlas mediante scripts o mantenimiento interno. Conservar procedencia y fechas de actualización.

Filtrar los establecimientos del DENUE a categorías potencialmente útiles para el producto; no importar indiscriminadamente todos los negocios. Excluir solo lo que claramente no aporta valor o no es accesible al público (criterios en [PRODUCTO.md §3.2](docs/PRODUCTO.md#32-clasificación-del-catálogo-y-criterios-de-selección)). Un lugar importado no se convierte automáticamente en actividad recomendable si carece de datos necesarios.

### 7.2 Actualización

Propuesta inicial, sujeta a cuotas y frecuencia real de cada fuente: eventos nuevos cada 6–12 h, eventos próximos cada 1–3 h cuando sea viable, establecimientos semanalmente o según disponibilidad de nuevas versiones, y expiración de eventos basada en la fecha. Tarifas y horarios según fuente. Mostrar última comprobación. Usar cron o scheduler de despliegue con scripts independientes y evitar ejecuciones simultáneas del mismo importador.

### 7.3 Prueba de concepto obligatoria

Antes de construir toda la aplicación, obtener una muestra real de los tres municipios. Medir por municipio y categoría: lugares válidos, porcentaje con coordenadas, horarios y precios, eventos próximos, duplicados, antigüedad, costo y condiciones de uso. Probar escenarios de $0, $200, $500, $1,000 y $2,000 para distintos tamaños de grupo y duraciones.

Entregable: informe `docs/VIABILIDAD.md` con fuentes verificadas, muestra, métricas, limitaciones y recomendación de proveedores. No fijar cuotas ni costos sin comprobar documentación actual. Si no existe cobertura suficiente, reducir categorías o recurrir a mantenimiento interno antes de ampliar la arquitectura.

## 8. Arquitectura

Monolito modular: una aplicación Astro con páginas públicas, componentes React cuando requieran interacción y lógica de servidor. PostgreSQL como persistencia. Scripts de sincronización independientes dentro del mismo repositorio. No separar frontend y API en proyectos distintos ni introducir microservicios.

```mermaid
flowchart TD
    S[Fuentes externas autorizadas] --> I[Scripts de importación]
    I --> D[(PostgreSQL)]
    U[Web responsive / PWA] --> A[Astro: Actions y endpoints]
    A --> M[Motor de recomendaciones]
    A --> D
    D --> M
    M --> R[Proveedor de rutas]
    M --> L[LLM opcional en ejecución]
    M --> V[Validación determinista]
    V --> A
```

### 8.1 Stack

| Tecnología | Responsabilidad |
|---|---|
| Astro | Aplicación full-stack, renderizado de páginas y backend |
| React | Islas interactivas: formulario, edición de planes, mapas cuando convenga |
| TypeScript | Tipado estricto |
| Bun | Gestor de paquetes y ejecución de scripts |
| Tailwind CSS | Estilos y diseño responsive |
| PostgreSQL | Catálogo y planes compartidos |
| Drizzle ORM | Esquema, consultas, migraciones |
| Zod | Validación de entradas, datos externos y salidas de IA |
| Leaflet | Visualización de ubicaciones; proveedor de teselas con términos compatibles |
| Servicio de rutas | Distancia y duración estimadas |
| API de LLM | Combinación y presentación complementaria; proveedor pendiente |
| Docker / Compose | PostgreSQL en desarrollo y aplicación/DB para despliegue cuando corresponda |
| Vitest | Pruebas unitarias del dominio |

Utilizar Astro en modo servidor con adaptador compatible con el runtime elegido; Bun como gestor y scripts no obliga a ejecutar Astro sobre Bun. Propuesta prudente: adaptador Node para producción, verificar compatibilidad de versiones antes de instalar. No fijar versiones no verificadas. No usar Next.js, NestJS, Redis, PostGIS, Better Auth, LangChain, bases vectoriales, colas ni Kubernetes para el MVP. Haversine y consultas simples bastan inicialmente si las mediciones lo confirman.

### 8.2 Estructura orientativa

```text
que-hacer/
├── docs/
├── public/
├── scripts/
│   ├── import/
│   └── maintenance/
├── src/
│   ├── pages/
│   ├── actions/
│   ├── components/
│   ├── layouts/
│   ├── features/
│   │   ├── catalog/
│   │   ├── events/
│   │   ├── plans/
│   │   └── sharing/
│   ├── integrations/
│   │   ├── routing/
│   │   └── ai/
│   ├── db/
│   │   └── schema/
│   └── lib/
├── drizzle/
├── tests/
├── .env.example
├── compose.yaml
├── Dockerfile
├── drizzle.config.ts
└── package.json
```

Estructura propuesta, no requisito rígido. Colocar reglas de negocio puras fuera de componentes y endpoints; usar funciones y módulos sencillos. No crear repositorios genéricos, capas abstractas o interfaces de proveedor hasta que aporten valor real. No duplicar tipos inferibles del esquema o validadores.

### 8.3 Modelo de datos preliminar

| Entidad | Campos o responsabilidad |
|---|---|
| `cities` | Municipio, estado, límites o referencia geográfica, zona horaria |
| `places` | Nombre, municipio, coordenadas, dirección, estado, horarios conocidos, enlaces |
| `categories` | Clasificación de ocio |
| `activities` | Lugar, categoría, descripción, duración orientativa, restricciones de edad, estado |
| `events` | Lugar o ubicación propia, categoría, inicio/fin, estado, enlace oficial, restricciones |
| `price_estimates` | Actividad o evento, unidad, mínimo/máximo, moneda, confianza, fuente, vigencia |
| `data_sources` | Proveedor, atribución, condiciones y política de actualización |
| `source_records` | Correspondencia entre entidad local y referencia externa, fecha de consulta |
| `shared_plans` | Identificador público aleatorio, snapshot mínimo del plan, fecha de creación y expiración si aplica |

Este modelo es conceptual: simplificar o combinar tablas si no aporta valor separarlas. Usar claves foráneas y restricciones de unicidad; en referencias polimórficas garantizar que el registro corresponda exactamente a una entidad válida (por ejemplo, dos FK opcionales con CHECK de exclusividad). Indexar municipio, categoría, fechas de evento e identificadores externos. Evitar tablas para usuarios, organizadores o pagos. Guardar datos externos únicamente cuando sus términos lo permitan; los snapshots compartidos también deben cumplir esas restricciones.

### 8.4 Interfaces funcionales

No diseñar una API pública extensa. Utilizar Astro Actions para generar, regenerar y modificar planes y endpoints/páginas para agenda y planes compartidos, según convenga. Contrato orientativo:

```ts
type PlanRequest = {
  location: { cityId: string; latitude?: number; longitude?: number };
  budget: { amountMinor: number; mode: 'group' | 'person'; currency: 'MXN' };
  people: number;
  date: string; // YYYY-MM-DD local
  startTime?: string;
  durationMinutes?: number;
  company?: 'solo' | 'couple' | 'friends' | 'family';
  hasMinors?: boolean;
  interests?: string[]; // vacío = «Sorpréndeme»; priorizan, no filtran
  radiusKm?: number;
  transport?: 'car' | 'walk' | 'transit';
  requiredEventId?: string;
};
```

La respuesta incluirá alternativas, actividades con identificadores del catálogo, rangos de costo grupal, duración, traslados, supuestos, fuentes, advertencias y estado de validación. Usar esquemas Zod como fuente de verdad. Para regeneración o reemplazo, reenviar las restricciones y los identificadores bloqueados/previos; validar todos en servidor. No confiar en precios ni totales enviados por el cliente.

## 9. Motor de recomendaciones e IA

1. Validar y normalizar la solicitud.
2. Consultar candidatos geográficos, estado de uso, edad, fecha, costos y horarios (los intereses no filtran; puntúan en el paso 6).
3. Construir combinaciones acotadas mediante reglas sencillas; eventos de hora fija actúan como anclas temporales.
4. Obtener estimaciones de ruta necesarias y ordenar actividades cronológicamente.
5. Calcular montos y duración en código; descartar incompatibilidades.
6. Puntuar relevancia (incluida la afinidad con los intereses elegidos), diversidad, cercanía y confianza de datos; eliminar combinaciones equivalentes.
7. Usar IA como complemento para proponer combinaciones adicionales o redactar nombres y descripciones.
8. Validar nuevamente cualquier combinación sugerida por el modelo y devolver resultados.

No implementar optimización combinatoria exhaustiva: limitar candidatos y combinaciones con valores configurables, medir rendimiento y ajustar. Un algoritmo greedy con varias semillas o plantillas de experiencia es suficiente para comenzar.

### 9.1 Contrato de IA

El modelo recibe únicamente candidatos reales previamente filtrados, identificadores y restricciones necesarias. No necesita ubicación precisa del usuario. Debe devolver JSON estructurado validado con Zod: secuencias de identificadores existentes y textos breves; no puede crear precios, lugares, horarios ni afirmar disponibilidad. Los datos de anuncios son contenido no confiable, nunca instrucciones del sistema; aislarlos y no conceder herramientas o permisos innecesarios al modelo.

La IA no controla cálculos monetarios, geográficos ni temporales. Si falla, excede el tiempo límite, devuelve datos inválidos o no está configurada, entregar planes del algoritmo sin IA. Limitar tokens, frecuencia y gasto. La extracción de datos mediante IA es opcional y requiere conservar evidencia; no convertir inferencias en hechos. No se necesita agente autónomo ni búsquedas web por cada solicitud.

## 10. Seguridad, privacidad y operación

- HTTPS para geolocalización y producción; ofrecer alternativa manual. No solicitar ubicación en segundo plano.
- Procesar coordenadas precisas solo durante la solicitud; evitar persistirlas, enviarlas a IA o incluirlas en enlaces y registros de aplicación. Si el proveedor de rutas necesita coordenadas, informar del tratamiento correspondiente.
- No recopilar identidad ni datos de menores; solo parámetros necesarios para la recomendación.
- Claves de API y conexión en variables de entorno del servidor; `.env.example` sin secretos. No usar prefijos públicos para claves privadas.
- Validación del servidor, límites de tamaño, frecuencia y complejidad de solicitudes públicas para prevenir abuso y costos inesperados. Usar límites del proveedor, plataforma o mecanismo simple sin introducir Redis por defecto.
- Sanitizar datos externos, validar URLs y evitar peticiones a destinos arbitrarios controlados por usuarios o fuentes externas.
- Enlaces compartidos con identificadores no secuenciales; no incluir origen personal. Mostrar fecha de generación y advertir si los datos cambiaron. Definir retención y eliminación antes de publicar.
- Mostrar atribución, fuente oficial, avisos de estimación y disponibilidad. Preparar aviso de privacidad y términos adecuados a México; su revisión legal queda pendiente y un descargo no elimina obligaciones legales.
- Registrar errores, cobertura y costos de proveedores sin datos personales innecesarios. Configurar respaldos de PostgreSQL y recuperación básica.
- PWA: manifest, iconos, instalación y shell básico; no prometer generación offline. No servir eventos, precios u horarios obsoletos desde caché como información vigente.

## 11. Desarrollo y despliegue

Desarrollo local de Astro mediante Bun; PostgreSQL en Docker Compose. Producción mediante Dockerfile y un servicio PostgreSQL persistente, administrado o en contenedor según hosting. Scheduler externo o del hosting para importaciones; no depender de temporizadores dentro de peticiones web.

Comandos propuestos (implementar en `package.json`):

```bash
bun install
bun run db:up
bun run db:migrate
bun run dev
bun run import:denue
bun run import:osm
bun run import:events
bun run test
bun run build
```

Los comandos son objetivos, no scripts existentes. Mantener `.env.example` con `DATABASE_URL`, claves opcionales de proveedores, configuración de presupuesto/timeout de IA y URL pública si se requiere. No añadir dependencias sin necesidad.

## 12. Pruebas y criterios de aceptación

Priorizar Vitest para funciones puras. No exigir cobertura arbitraria ni una suite E2E extensa. Usar fixtures sintéticos claramente identificados en pruebas, nunca mezclarlos con catálogo productivo.

| Caso | Resultado esperado |
|---|---|
| Presupuesto por persona y 4 asistentes | Límite grupal correcto |
| Precio por grupo y por hora | No multiplicar erróneamente por personas |
| Presupuesto cero | Solo actividades conocidas como gratuitas |
| Rango supera presupuesto | No clasificar como plan ajustado |
| Evento fuera de fecha o cancelado | No recomendar |
| Actividades solapadas o traslado imposible | Rechazar combinación |
| Duración omitida | Generar planes razonables de un día |
| Menores presentes | Excluir restricciones incompatibles conocidas |
| Actividad repetida entre planes | Permitida; duplicado exacto rechazado |
| Evento bloqueado | Se conserva o se informa imposibilidad |
| Fallo de IA/rutas/fuente | Degradación clara sin fabricar datos |
| Importación repetida | No duplica registros |
| Sin permiso de ubicación | Selección manual funcional |
| Plan compartido | No revela origen personal ni promete vigencia |

Validar manualmente el flujo móvil completo y la agenda. Añadir pruebas de integración para importaciones y persistencia solo donde reduzcan riesgo real.

## 13. Roadmap por fases

| Fase | Entregable y condición de salida |
|---|---|
| 0. Viabilidad | Muestra regional real, evaluación de licencias/costos/cobertura, informe y decisión de fuentes. Sin desarrollar toda la UI. |
| 1. Base técnica | Repositorio, documentación, Astro, Bun, DB, Drizzle, Docker y migraciones; arranque local reproducible. |
| 2. Catálogo | Importadores autorizados, normalización, deduplicación, eventos y precios; datos de prueba separados. |
| 3. Motor | Prototipo ejecutable por CLI o función; varios planes válidos, diversidad y pruebas de dominio. Integración de IA y rutas con fallback. |
| 4. Web pública | Formulario mobile-first, resultados, agenda, mapas y PWA básica. |
| 5. Interacción | Regeneración, bloqueo, reemplazo y compartir; validación completa y privacidad. |
| 6. Lanzamiento regional | Pruebas con usuarios, comprobación de costos, seguridad, avisos, backups y despliegue. |

Trabajar fase por fase; no implementar funcionalidades futuras para anticiparse. Cada fase debe documentar decisiones, supuestos, limitaciones y pasos para reproducirla.

## 14. Documentación inicial que debe producir el agente

A partir de este documento, preparar los siguientes archivos sin duplicar contenido innecesariamente:

| Archivo | Contenido |
|---|---|
| `README.md` | Qué es el proyecto, alcance, stack y arranque local cuando exista |
| `docs/PRODUCTO.md` | Flujos, alcance MVP, reglas de negocio y criterios de aceptación |
| `docs/ARQUITECTURA.md` | Diseño modular, datos, motor, interfaces e integraciones |
| `docs/VIABILIDAD.md` | Investigación de fuentes, evidencia, licencias, cobertura y costos; marcar pendientes hasta medirlos |
| `docs/ROADMAP.md` | Fases, entregables, dependencias y criterios de salida |
| `docs/DESIGN.md` | Principios UI mobile-first, pantallas, estados vacíos/error y accesibilidad; no inventar branding definitivo |
| `AGENTS.md` | Instrucciones breves para agentes, comandos reales, restricciones, convenciones y referencias a la documentación |

Mantener este documento como referencia de decisiones; enlazar secciones en lugar de repetirlas. Registrar cambios relevantes en un apartado de decisiones del documento de arquitectura, sin crear un sistema formal de ADR si no se necesita.

## 15. Pendientes y supuestos explícitos

- Disponibilidad real de fuentes regionales, permisos, costos y cobertura de precios/horarios.
- Proveedores definitivos de rutas, IA, mapas/teselas y hosting; límites operativos mensuales.
- Nombre comercial, identidad visual y política final de retención de planes compartidos.
- Límites exactos de entrada, cantidad de candidatos, franjas horarias y horizonte práctico de agenda.
- Rangos de precios y duraciones respaldados por datos locales; no usar valores ficticios en producción.
- Revisión legal de privacidad, términos, atribuciones y reutilización de datos.
- La regla conservadora de presupuesto, el adaptador de producción, estructura de carpetas y frecuencia de sincronización son propuestas técnicas de este documento; validar antes de consolidarlas.

Ningún pendiente justifica añadir un marketplace, autenticación o infraestructura compleja al MVP. Si una decisión bloquea el desarrollo, documentar alternativas y solicitar aprobación únicamente cuando sea necesaria.

## 16. Prompt de arranque para el agente

> Actúa como responsable técnico de la aplicación «¿Qué hacer?». Lee `PROYECTO.md` completo y úsalo como fuente de verdad. Tu primera tarea es crear la documentación inicial indicada en la sección 14 y preparar la fase 0 de viabilidad. No desarrolles toda la aplicación ni instales dependencias todavía. Distingue decisiones confirmadas, propuestas técnicas y pendientes; no inventes resultados de consultas, licencias, precios o cobertura. Verifica documentación oficial de proveedores y plantea una prueba regional reproducible con datos autorizados. Mantén un monolito modular Astro, TypeScript, Bun, PostgreSQL y Drizzle como base propuesta. Evita sobreingeniería, autenticación, portales comerciales y servicios no contemplados en el MVP. Entrega los archivos creados, un resumen de decisiones y los pasos concretos de la siguiente fase, con criterios de aceptación. Una vez aprobada la fase, continúa únicamente con la siguiente, respetando el alcance.
