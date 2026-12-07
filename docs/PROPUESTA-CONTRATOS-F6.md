# Contratos para F6

**Estado:** estructura aprobada [C] (2026-12-07) e **implementada en F6.1**, pendiente de revisión. Motor, esquema, datos, solicitudes y memoria no cambian.

## 1. Campos de salida

```ts
// generar y alternativas: planes[].actividades[]  (planPublico)
lugar: {
  ref, nombre, categoria, subcategoria, municipio, lat, lon, horarios, // como antes
  direccion: string | null,
  contactos: { tipo: "phone" | "website" | "facebook" | "instagram" | "twitter"; valor: string }[], // [] si no hay
  fuentes: { id: string; consultado: string | null }[], // id de data_sources; consultado: AAAA-MM-DD
};
costo: {
  estado, minCentavos, maxCentavos, tarifas, // como antes
  referencia: null | {
    concepto: string;        // consumo que cubre, p. ej. «1 principal + 1 bebida»
    canal: "presencial";
    unidad: "persona";
    minCentavos: number;     // por persona
    maxCentavos: number;
    revisadaEl: string;      // AAAA-MM-DD, de la configuración de referencias
  };
};

// puntosReferencia
puntos: { ref, nombre, subcategoria, municipio, lat: number, lon: number, direccion: string | null }[];
```

## 2. Reglas por campo

| Campo | Regla | Dónde está |
|---|---|---|
| `direccion` | `address_text` del catálogo principal o de OSM, sin marcadores inútiles (§3). La base conserva el original | `dominio/ficha.ts` |
| `contactos` | tipos del vocabulario sin `other` ni `source_records`; sin vacíos ni repetidos; sitio web principal primero (§4) | `dominio/ficha.ts` |
| `fuentes` | proveedores distintos de los registros del lugar. `consultado` es `data_sources.retrieved_on`: la fecha en que se consultó **la fuente**, no la de importación ni la de vigencia del dato; `null` si no consta | `CatalogoRepositorio.cargarFichas` |
| Fecha de consulta del lugar | no existe una por lugar (`place_sources` no tiene fecha) y no se inventa. La `update_time` de Overture no se expone | — |
| `costo.referencia` | distinto de `null` solo si la referencia entró en la suma, también cuando el total queda sin tope. Hoy no hay referencias activas: siempre `null` ([PROPUESTA-ECONOMIA](PROPUESTA-ECONOMIA.md)). La configuración se valida en estructura, importes, concepto y fecha de revisión | `costoDe`, `validarReferencias` |
| `puntos[].lat/lon/direccion` | distinguir homónimos y abrirlos en un mapa; sustituye la decisión de F5 de no enviar coordenadas. Son lugares públicos | `cargarPuntos`, `respuestaPuntosReferencia` |

Las fichas se leen solo para los lugares de los planes devueltos, con una consulta por catálogo (como mucho dos), después del motor. No hay Action nueva.

«Acerca de los datos» se renderiza en el servidor desde `data_sources` (nombre, licencia, atribución); no necesita Action, sí la revisión de licencias.

## 3. Direcciones con marcadores inútiles

La función separa por comas y trata cada tramo; nunca inventa texto.

| Marcador | Salida |
|---|---|
| `CALLE NINGUNO SN`, `OTRO(ESPECIFIQUE) NINGUNO SN` (y otros tipos de vialidad) | se retira el tramo |
| `CALLE NINGUNO 10` | «Número 10» |
| `PRIVADA NINGUNO 404 INT` (privada, avenida, andador, bulevar, callejón) | «PRIVADA, número 404 INT»: el tipo de vialidad orienta y se conserva |
| `COLONIA NINGUNO` | se retira |
| `Edificio EDIFICIO SIN NOMBRE` | se retira |
| «Sin nombre No. 83» | «No. 83» (un negocio llamado «Ropa sin Nombre» no se toca) |
| Valor sin letras ni números (`.`, `-`) o `S/N` | `null` |
| Tramos vacíos, comas finales o espacios dobles | se normalizan a «, » |

«SN» en cualquier otra posición significa «sin número» y se conserva. Medido sobre las 9,351 direcciones de lugares recomendables o contextuales de ambos catálogos: cambian 126, 4 quedan en `null` y no queda ningún «NINGUNO».

## 4. Contactos

`valor` es el texto declarado por la fuente. El enlace se obtiene con `enlaceDe(tipo, valor)`, que también usará el cliente; si devuelve `null`, el contacto se muestra como texto.

- **Teléfono:** diez dígitos son de México (`tel:+52…`); con «+» solo `+52` y `+1` con su longitud completa; se admite extensión (`;ext=`).
- **Web y redes:** solo `http` y `https`, con dominio con punto y sin usuario ni contraseña; un dominio sin esquema se completa con `https://`.
- **Repetidos:** el mismo destino (mismo número, o mismo dominio y ruta sin «www» ni barra final) cuenta una vez.

Medido: 13,564 contactos declarados y públicos (sin repetidos en los datos actuales); 39 quedan sin enlace: 37 teléfonos mal formados en la fuente (sobre todo con un prefijo de país que no corresponde) y 2 sitios web. No se corrigen.

## 5. Lo dibujado frente a lo que devuelve el motor

| Dibujado | Qué entrega | Cómo se resuelve |
|---|---|---|
| Dirección, contactos, fuentes | los campos de §1 | — |
| Homónimos y «Ver en otro mapa» en el selector | `lat`, `lon` y `direccion` de cada punto | — |
| «$X por persona» de una estimación | `costo.referencia` | — |
| Aviso «+18» ([PRODUCTO §2.5](PRODUCTO.md#25-resultados-y-detalle-c)) | **no se produce**: no hay dato ni código de hallazgo | pendiente hasta tener restricciones confirmadas [C] |
| «No está confirmado» con gratuidad inferida | `total.economia = "compatible"` con `costo.estado = "sin_costo_previsto"` | función de presentación del cliente; el evaluador no cambia |
| «Cabe según estimaciones» | `economia = "compatible"` con alguna actividad `estimado` | ídem |
| «Al menos $X» y paradas por confirmar | `total.minCentavos` y `costo.estado` de cada actividad | ya disponible |
| «a 90 m de Plaza Laguna» | `distanciaM` es desde la parada anterior (desde el origen en la primera; `null` en modo municipio) | el cliente nombra la referencia |
| Grupo «Misma actividad · comer» | solo `mismaActividad` | el cliente deriva el nombre de la subcategoría |
| Horario publicado del día | `lugar.horarios` por fuente | el cliente lo deriva del día de la parada |
| Cambio de día tras medianoche | minutos relativos a `inicio.fecha` (≥ 1440) | ya disponible |
| Hora «sugerida» o elegida | no se indica | el cliente lo sabe por su `cuando.modo` |
| Dos mensajes de expiración | `hora_expirada` en `generar` (la hora pedida pasó) y en `alternativas` (pasaron más de 12 h o terminó el plan) | un texto por Action |
| Radio por omisión «hasta 3 km» | el servidor lo completa | el cliente usa la misma constante de configuración |
| Búsqueda de puntos | la lista completa | filtro local en el cliente |

El mapa de desambiguación dentro del selector quedó aprobado como excepción a [PRODUCTO §2.7](PRODUCTO.md#27-mapa-complementario-c) [C].

## 6. Impacto medido

Equipo de desarrollo, catálogo real, sesiones de solo lectura (2026-12-07):

| Medida | Antes | Después |
|---|---|---|
| Consultas añadidas por tanda o alternativas | — | como mucho 2 |
| Tiempo de esas consultas (mediana; máximo) | — | 5–8 ms; 14 ms |
| Respuesta de `generar` (3 planes) | 3.6–5.3 KB | 4.3–6.8 KB |
| Respuesta de `puntosReferencia` (417 puntos, 212 con dirección) | 49 KB | 82 KB |
| `scripts/medir/medir-carga.ts`, en serie y bajo presión sostenida | — | sin diferencias fuera de la variación del equipo; ningún `plazo_agotado` |
