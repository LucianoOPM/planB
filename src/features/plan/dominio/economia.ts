// Costo grupal de una actividad (PRODUCTO §3.5), en centavos enteros. Prioridad: publicado, estimación específica,
// referencia por subcategoría, «Sin costo previsto» y desconocido. Primero se decide qué tarifas pueden aplicar al grupo;
// una que aplica y no se puede convertir (por hora, por mesa, otra moneda…) deja el costo sin tope conocido.
import { PARAMETROS, type Parametros } from "@config/parametros";
import { SIN_COSTO } from "@config/sin-costo";
import type { Contexto, Costo } from "./experiencia";
import type { Lugar, PrecioObservado } from "./lugar";

type Edades = [desde: number, hasta: number];
type Rango = { min: number; max: number | null };

const TODAS: Edades = [0, Infinity];
const SIN_DATO: Rango = { min: 0, max: null };

const esGeneral = (t: PrecioObservado) => t.condicion === null || t.condicion === "general";
/** null: condición no reconocida; no se interpreta, así que no se puede descartar que aplique. */
const edadesDe = (t: PrecioObservado, p: Parametros): Edades | null => (t.condicion === null ? TODAS : p.condiciones[t.condicion] ?? null);
const puedeAplicar = (t: PrecioObservado, edades: Edades, p: Parametros) => {
  const e = edadesDe(t, p);
  return !e || (e[0] <= edades[1] && edades[0] <= e[1]);
};
/** Cero por cualquier cantidad es cero: un $0 siempre se puede convertir. */
const convertible = (t: PrecioObservado) =>
  t.maxCentavos === 0 || (t.moneda === "MXN" && (t.unidad === "persona" || (t.unidad === "grupo" && esGeneral(t))));
const esDeGrupo = (t: PrecioObservado) => t.unidad === "grupo" && t.maxCentavos > 0;

function cubren(rangos: Edades[], [desde, hasta]: Edades): boolean {
  for (const [a, b] of [...rangos].sort((x, y) => x[0] - y[0])) {
    if (a > desde) return false;
    if (b >= hasta) return true;
    desde = Math.max(desde, b + 1);
  }
  return false;
}

const extremos = (rangos: Rango[]): Rango => ({
  min: Math.min(...rangos.map((r) => r.min)),
  max: rangos.some((r) => r.max === null) ? null : Math.max(...rangos.map((r) => r.max!)),
});
const montos = (t: PrecioObservado): Rango => ({ min: t.minCentavos, max: t.maxCentavos });

/** Lo que paga una persona de ese rango de edades con las tarifas de un mismo nivel. */
function porPersona(tarifas: PrecioObservado[], edades: Edades, p: Parametros): Rango {
  const reconocidas = tarifas.filter((t) => edadesDe(t, p));
  const desconocidas = tarifas.filter((t) => !edadesDe(t, p));
  const generales = reconocidas.filter(esGeneral);
  const especificas = reconocidas.filter((t) => !esGeneral(t));
  // Las que sin duda le aplican (cubren todo su rango) y las que quizá.
  const propias = especificas.filter((t) => { const [a, b] = edadesDe(t, p)!; return a <= edades[0] && b >= edades[1]; });
  const posibles = especificas.filter((t) => !propias.includes(t));

  let elegidas = propias;
  let completo = true;
  if (!propias.length && generales.length) {
    const gratis = generales.every((t) => t.maxCentavos === 0);
    // Sin composición conocida basta la general, salvo que sea $0 y otro cobro posible la contradiga.
    elegidas = [...generales, ...(gratis ? posibles.filter((t) => t.maxCentavos > 0) : edades === TODAS ? [] : posibles)];
  } else if (!propias.length) {
    elegidas = posibles;
    completo = cubren(posibles.map((t) => edadesDe(t, p)!), edades);
  }
  if (!elegidas.length) return SIN_DATO;
  const r = extremos(elegidas.map(montos));
  // Un $0 no se confirma si queda un cobro que no se puede descartar.
  if (r.max === 0 && desconocidas.some((t) => t.maxCentavos > 0)) completo = false;
  return completo ? r : { min: r.min, max: null };
}

function sinCostoPrevisto(l: Lugar): boolean {
  return l.catalogo === "osm" && l.estado === "recomendable" && !l.precios.length && !SIN_COSTO.excluidos.includes(l.ref)
    && !!SIN_COSTO.osm[l.subcategoria ?? ""]?.includes(l.etiqueta ?? "");
}

export function costoDe(lugar: Lugar, contexto: Contexto, p: Parametros = PARAMETROS): Costo & { discrepante: boolean } {
  const { personas, menores } = contexto;
  const grupos = menores === null
    ? [{ edades: TODAS, n: personas }]
    : [{ edades: [18, Infinity] as Edades, n: personas - menores }, { edades: [0, 17] as Edades, n: menores }].filter((g) => g.n > 0);

  const aplicables = lugar.precios.filter((t) => grupos.some((g) => puedeAplicar(t, g.edades, p)));
  const publicadas = aplicables.filter((t) => t.tipo === "publicado");
  const estimadas = aplicables.filter((t) => t.tipo === "estimado");
  const porGrupo = grupos.map((g) => ({
    ...g,
    nivel: [publicadas, estimadas].find((nivel) => nivel.some((t) => puedeAplicar(t, g.edades, p))),
  }));
  const discrepante = new Set(publicadas.map((t) => `${t.unidad}|${t.condicion ?? "general"}|${t.minCentavos}|${t.maxCentavos}`)).size
    > new Set(publicadas.map((t) => `${t.unidad}|${t.condicion ?? "general"}`)).size;
  let usada: Costo["referencia"] = null; // solo si llega a sumarse
  const resultado = (estado: Costo["estado"], r: Rango) =>
    ({ estado, minCentavos: r.min, maxCentavos: r.max, tarifas: lugar.precios, referencia: usada, discrepante });

  if (porGrupo.some((g) => g.nivel?.some((t) => !convertible(t)))) return resultado("desconocido", SIN_DATO);

  const referencia = contexto.referencias.find((r) => r.categoria === lugar.categoria && r.subcategoria === lugar.subcategoria && r.canal === "presencial");
  if (!referencia && sinCostoPrevisto(lugar)) return resultado("sin_costo_previsto", { min: 0, max: 0 });

  let estimado = false;
  let todosPorPersona = true;
  const planas: PrecioObservado[] = [];
  const suma = porGrupo.map(({ edades, n, nivel }) => {
    let r = SIN_DATO;
    if (nivel) {
      estimado ||= nivel === estimadas;
      const suyas = nivel.filter((t) => puedeAplicar(t, edades, p));
      planas.push(...suyas.filter(esDeGrupo));
      const individuales = suyas.filter((t) => !esDeGrupo(t));
      if (individuales.length) r = porPersona(individuales, edades, p);
      else todosPorPersona = false;
    } else if (referencia) {
      estimado = true;
      const { concepto, unidad, minCents, maxCents } = referencia;
      usada = { concepto, canal: "presencial", unidad, minCentavos: minCents, maxCentavos: maxCents };
      r = { min: minCents, max: maxCents };
    }
    return { min: r.min * n, max: r.max === null ? null : r.max * n };
  }).reduce<Rango>((a, b) => ({ min: a.min + b.min, max: a.max === null || b.max === null ? null : a.max + b.max }), { min: 0, max: 0 });

  // Una tarifa grupal es otra forma de pagar lo mismo: si además hay precio por persona, el costo es un rango.
  const total = planas.length ? extremos([...planas.map(montos), ...(todosPorPersona ? [suma] : [])]) : suma;
  return resultado(total.max === null ? "desconocido" : estimado ? "estimado" : total.max === 0 ? "gratuito_confirmado" : "publicado", total);
}
