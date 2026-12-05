# Diseño de interfaz

Base: [PROYECTO.md §5](../PROYECTO.md#5-experiencia-de-usuario). Sin branding definitivo: nombre, logotipo, paleta y tipografía comercial están pendientes. Usar los valores por defecto de Tailwind y una sola fuente del sistema hasta que se decidan.

## 1. Principios

- **Mobile-first.** Diseñar para 360 px de ancho y ampliar. Una columna en móvil.
- **Resultado rápido.** Solo ubicación, presupuesto y personas antes del primer resultado; lo demás plegado en «Opciones avanzadas».
- **Honestidad visible.** Plan B recomienda, no garantiza. Cada costo dice si es publicado, estimado o desconocido; cada horario, si es publicado o sugerido; cada plan muestra supuestos (transporte excluido, modo de traslado supuesto, disponibilidad no verificada) y fecha de última comprobación.
- **Alternativas a mano.** Las alternativas de cada actividad son visibles sin rehacer el plan, para cuando algo esté cerrado, lleno o no convenza.
- **Poca carga visual.** Pocas tarjetas por pantalla, jerarquía tipográfica clara, sin carruseles ni efectos innecesarios.
- **Nada de urgencia artificial.** Sin «¡últimos lugares!» ni conteos que la fuente no confirme.

## 2. Pantallas

| Pantalla | Contenido mínimo | Fase |
|---|---|---|
| Inicio / formulario | Ubicación (botón de permiso + selector manual), presupuesto con conmutador total/por persona y explicación de ambos, personas, fecha (hoy por defecto), opciones avanzadas plegadas | 4 |
| Resultados | Lista de planes: título, costo estimado del grupo (rango si aplica), duración total, actividades en orden, indicadores de confianza; planes que «pueden exceder el presupuesto» separados | 4 |
| Detalle de plan | Línea de tiempo con horarios sugeridos, costo desglosado por actividad, alternativas compatibles de cada actividad, traslados aproximados, mapa, fuentes y enlaces oficiales, avisos | 4 |
| Agenda | Pospuesta fuera del MVP; los eventos aparecen dentro de los planes | — |
| Acciones sobre el plan | Regenerar, bloquear, reemplazar actividad, compartir | 5 |
| Plan compartido | Snapshot de solo lectura con fecha de generación y aviso de posible desactualización; botón para generar uno propio | 5 |
| Avisos legales | Privacidad, términos, atribuciones de datos y mapas | 6 |

## 3. Estados

Toda vista con datos remotos debe contemplar:

| Estado | Comportamiento |
|---|---|
| Cargando | Indicador sin bloquear el formulario; la generación puede tardar, mostrar texto, no solo spinner |
| Sin resultados | Explicar qué restricción lo impide (presupuesto, horario, distancia, menores); los intereses no restringen, así que nunca son la causa y ofrecer ajustarla; nunca ajustar en silencio |
| Menos planes de lo habitual | Mostrar los que haya sin rellenar; indicar que no hay más alternativas fiables |
| Permiso de ubicación denegado | Pasar directamente al selector manual sin mensaje de error alarmante |
| Error del servidor | Mensaje breve y opción de reintentar; conservar lo que el usuario escribió |
| IA o rutas no disponibles | Resultados normales; si cambian las estimaciones de traslado, indicarlo |
| Actividad sin alternativas compatibles | Decirlo; no rellenar con opciones incompatibles |
| Plan compartido caducado o inexistente | Página clara con enlace al formulario |
| Presupuesto $0 | Recordar que el traslado puede costar |

## 4. Componentes y contenido

- Montos siempre en MXN con formato `es-MX` (`$1,500`); rangos como `$400 – $650`.
- Etiquetas de confianza consistentes: «Precio publicado», «Estimado», «Precio desconocido», «Horario no confirmado», «Disponibilidad no verificada». Textos propuestos [P]; se fijan en la fase 4.
- Duraciones en horas y minutos legibles («2 h 30 min»).
- Islas React solo para el formulario, la edición del plan y el mapa; el resto, HTML renderizado en servidor.

## 5. Accesibilidad

Objetivo: WCAG 2.2 nivel AA en lo aplicable.

- Contraste mínimo 4.5:1 en texto normal.
- Áreas táctiles de al menos 44 × 44 px.
- Todos los controles con etiqueta visible y asociada; errores de validación junto al campo y anunciados (`aria-live`).
- Navegación completa con teclado y foco visible.
- El mapa es complementario: toda la información también aparece en texto.
- No depender solo del color para indicar confianza o estado.
- Respetar `prefers-reduced-motion`.
- `lang="es-MX"` en el documento.
