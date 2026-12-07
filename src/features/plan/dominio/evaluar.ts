// Evaluador de un plan ya armado (PRODUCTO §3): calcula itinerario, costos y hallazgos, y reúne todos los motivos en vez
// de detenerse en el primero. Elegir lugares, omitir opcionales y buscar alternativas es de quien genera (F4).
import { PARAMETROS, type NivelFranja, type Parametros } from "@config/parametros";
import { costoDe } from "./economia";
import { hallazgo, type Codigo, type Contexto, type Costo, type Evaluacion, type Experiencia, type Hallazgo, type Tiempo } from "./experiencia";
import { haversineKm } from "./geografia";
import { aperturas, cierres, consultarHorario } from "./horario";
import type { Lugar } from "./lugar";

type Punto = { lat: number; lon: number };
type Parada = { lugar: Lugar; min: number; tipica: number; trasladoMin: number };
type Programada = Tiempo & { discrepante: boolean };
type Marcar = (codigo: Codigo, donde?: Pick<Hallazgo, "actividad" | "tramo" | "ranura">) => void;

const CONSUMOS = ["comida", "cafe_postres"];

export function franjaDe(lugar: Lugar, minuto: number, p: Parametros): NivelFranja {
  const m = minuto % 1440;
  const { manana, tarde, noche } = p.franjas;
  const franja = m < manana ? "madrugada" : m < tarde ? "manana" : m < noche ? "tarde" : "noche";
  return p.nivelesPorCategoria[lugar.categoria ?? ""]?.[franja] ?? "admisible";
}

const puntoDe = ({ lat, lon }: Lugar): Punto | null => (lat === null || lon === null ? null : { lat, lon });

// Reglas que juzgan un lugar por sí solo, vaya donde vaya en el itinerario: la generación las usa también para no combinar
// lo que nunca sería válido. Lo que depende de las demás paradas (tramos, horas, totales) se calcula solo en `evaluar`.

/** Ubicación y datos que un lugar necesita para estar en cualquier plan de esta búsqueda. */
export function impedimentosDelLugar(lugar: Lugar, { origen }: Contexto, p: Parametros): Codigo[] {
  const aqui = puntoDe(lugar);
  const motivos: Codigo[] = [];
  if (!aqui) motivos.push("sin_coordenadas");
  if (!p.duraciones[lugar.subcategoria ?? ""]) motivos.push("sin_duracion");
  if (origen.tipo === "municipio") {
    if (lugar.municipio !== origen.codigo) motivos.push("fuera_de_municipio");
  } else if (aqui && haversineKm(origen, aqui) > origen.radioKm) motivos.push("fuera_de_radio");
  return motivos;
}

/** Con presupuesto $0 cada actividad necesita gratuidad confirmada o «Sin costo previsto». */
export const sinGratuidad = (costo: Costo, limiteCentavos: number) => limiteCentavos === 0 && costo.maxCentavos !== 0;

/** Una franja poco razonable solo la sostiene un horario publicado que cubra la estancia. */
const franjaImposible = (t: Tiempo) => t.franja === "poco_razonable" && t.horario !== "compatible";

/** Completa al llegar, acortada, tras esperar o ambas; si nada cabe, queda al llegar y resulta incompatible. */
function colocar(lugar: Lugar, fecha: string, llegada: number, objetivo: number, min: number, p: Parametros) {
  const cabe = (s: number, d: number) => consultarHorario(lugar.horarios, fecha, s, s + d).estado !== "incompatible";
  const completa = (s: number) => (cabe(s, objetivo) ? { inicio: s, duracion: objetivo } : undefined);
  const acortada = (s: number) => {
    const d = cierres(lugar.horarios, fecha, s).map((c) => c - s).find((d) => d >= min && d < objetivo && cabe(s, d));
    return d === undefined ? undefined : { inicio: s, duracion: d };
  };
  const abre = aperturas(lugar.horarios, fecha, llegada, llegada + p.esperaMaximaMin);
  return completa(llegada) ?? acortada(llegada) ?? abre.map(completa).find(Boolean) ?? abre.map(acortada).find(Boolean)
    ?? { inicio: llegada, duracion: objetivo };
}

function simular(paradas: Parada[], objetivos: number[], inicio: Contexto["inicio"], p: Parametros): Programada[] {
  let reloj = inicio.minuto;
  return paradas.map(({ lugar, min, tipica, trasladoMin }, i) => {
    const llegadaMin = reloj + trasladoMin;
    const objetivo = objetivos[i]!;
    const { inicio: desde, duracion } = colocar(lugar, inicio.fecha, llegadaMin, objetivo, min, p);
    reloj = desde + duracion;
    const horario = consultarHorario(lugar.horarios, inicio.fecha, desde, reloj);
    return {
      trasladoMin, llegadaMin, esperaMin: desde - llegadaMin, inicioMin: desde, duracionMin: duracion, finMin: reloj,
      reducidaPor: duracion < objetivo ? "cierre" : objetivo < tipica ? "tiempo_maximo" : null,
      cierraMin: horario.cierra, franja: franjaDe(lugar, desde, p), horario: horario.estado, discrepante: horario.discrepante,
    };
  });
}

/**
 * Itinerario con duraciones típicas; si excede el máximo, acorta de la última actividad flexible a la primera, volviendo a
 * simular cada recorte porque el tiempo ahorrado puede convertirse en espera. Los traslados no se acortan.
 */
// shortcut: recorte voraz, no prueba todas las combinaciones; cambiarlo si aparecen planes que sí cabían.
function programar(paradas: Parada[], inicio: Contexto["inicio"], maxMinutos: number | null, p: Parametros): Programada[] {
  let objetivos = paradas.map((x) => x.tipica);
  const base = simular(paradas, objetivos, inicio, p);
  const total = (t: Programada[]) => t.at(-1)!.finMin - inicio.minuto;
  if (maxMinutos === null || !base.length || total(base) <= maxMinutos) return base;

  let actual = base;
  for (let i = paradas.length - 1; i >= 0; i--) {
    let mejor: { objetivos: number[]; tiempos: Programada[] } | undefined;
    for (let d = objetivos[i]! - 1; d >= paradas[i]!.min; d--) {
      const prueba = objetivos.map((v, j) => (j === i ? d : v));
      const tiempos = simular(paradas, prueba, inicio, p);
      const empeora = tiempos.some((t, j) =>
        (t.horario === "incompatible" && actual[j]!.horario !== "incompatible") || (franjaImposible(t) && !franjaImposible(actual[j]!)));
      if (empeora) continue;
      if (total(tiempos) <= maxMinutos) return tiempos;
      if (total(tiempos) < total(mejor?.tiempos ?? actual)) mejor = { objetivos: prueba, tiempos };
    }
    if (mejor) ({ objetivos, tiempos: actual } = mejor);
  }
  return base;
}

/** Ranuras de la plantilla, elegibilidad y combinaciones que no se permiten. */
function revisarComposicion({ plantilla, actividades }: Experiencia, p: Parametros, marcar: Marcar) {
  if (!actividades.length) marcar("experiencia_vacia");
  for (const r of plantilla.ranuras) {
    if (r.obligatoria && !actividades.some((a) => a.ranura === r.id)) marcar("ranura_obligatoria_ausente", { ranura: r.id });
  }
  actividades.forEach(({ ranura: id, lugar }, i) => {
    const ranura = plantilla.ranuras.find((r) => r.id === id);
    if (!ranura) marcar("ranura_inexistente", { actividad: i, ranura: id });
    else if (actividades.findIndex((a) => a.ranura === id) < i) marcar("ranura_repetida", { actividad: i, ranura: id });

    const admitidas = lugar.estado === "recomendable" ? ranura?.subcategorias : ranura?.contextuales;
    const fueraDeRanura = ranura && (!admitidas?.includes(lugar.subcategoria ?? "") || ranura.catalogos?.includes(lugar.catalogo) === false);
    if (lugar.estado === "pendiente" || fueraDeRanura) marcar("lugar_no_elegible", { actividad: i });

    if (actividades.findIndex((a) => a.lugar.ref === lugar.ref) < i) marcar("lugar_repetido", { actividad: i });
    if (CONSUMOS.includes(lugar.categoria ?? "") && actividades.findIndex((a) => a.lugar.categoria === lugar.categoria) < i) {
      marcar("consumo_redundante", { actividad: i });
    }
  });
  if (!p.mezclarCatalogos && new Set(actividades.map((a) => a.lugar.catalogo)).size > 1) marcar("catalogos_mezclados");
}

export function evaluar(experiencia: Experiencia, contexto: Contexto, p: Parametros = PARAMETROS): Evaluacion {
  const { actividades } = experiencia;
  const { origen, inicio, limiteCentavos, maxMinutos } = contexto;
  const hallazgos: Hallazgo[] = [];
  const marcar: Marcar = (codigo, donde) => void hallazgos.push(hallazgo(codigo, donde));
  revisarComposicion(experiencia, p, marcar);

  // Ubicación y paradas programables: desde la primera sin coordenadas o sin duración ya no hay tiempos que calcular.
  const paradas: Parada[] = [];
  let anterior: Punto | null = origen.tipo === "municipio" ? null : origen;
  const distancias = actividades.map(({ lugar }, i) => {
    const aqui = puntoDe(lugar);
    const km = anterior && aqui ? haversineKm(anterior, aqui) : null;
    anterior = aqui;
    const duracion = p.duraciones[lugar.subcategoria ?? ""];
    for (const codigo of impedimentosDelLugar(lugar, contexto, p)) marcar(codigo, { actividad: i });
    if (paradas.length === i && aqui && duracion) {
      paradas.push({ lugar, ...duracion, trasladoMin: km === null ? 0 : p.reservas.find(([hasta]) => km <= hasta)![1] });
    }
    const maximoKm = contexto.caminando ? p.distanciaMaximaCaminandoKm : p.distanciaMaximaKm;
    if (i > 0 && km !== null && km > maximoKm) marcar("distancia_excesiva", { tramo: i });
    return km === null ? null : Math.round(km * 1000);
  });

  const completo = paradas.length === actividades.length;
  const tiempos = programar(paradas, inicio, completo ? maxMinutos : null, p);
  const minutos = completo && tiempos.length ? tiempos.at(-1)!.finMin - inicio.minuto : null;
  if (minutos !== null && maxMinutos !== null && minutos > maxMinutos) marcar("tiempo_excedido");
  tiempos.forEach((t, actividad) => {
    const donde = { actividad };
    if (t.horario === "incompatible") marcar("horario_incompatible", donde);
    if (t.horario === "desconocido") marcar(t.discrepante ? "horario_discrepante" : "horario_desconocido", donde);
    if (franjaImposible(t)) marcar("franja_poco_razonable", donde);
    if (t.esperaMin) marcar("espera", donde);
    if (t.reducidaPor) marcar("duracion_reducida", donde);
    if (t.horario === "compatible" && t.cierraMin !== null && t.cierraMin - t.finMin <= p.cierreProximoMin) marcar("cierre_proximo", donde);
    if (contexto.esFutura && t.horario !== "desconocido") marcar("horario_habitual", donde);
  });

  const costos = actividades.map((a) => costoDe(a.lugar, contexto, p));
  costos.forEach((c, actividad) => {
    const donde = { actividad };
    if (sinGratuidad(c, limiteCentavos)) marcar("sin_gratuidad", donde);
    else if (c.maxCentavos === null) marcar("costo_desconocido", donde);
    if (c.estado === "sin_costo_previsto") marcar("sin_costo_previsto", donde);
    if (c.discrepante) marcar("precio_discrepante", donde);
    if (p.orientadasAAdultos.includes(actividades[actividad]!.lugar.subcategoria ?? "")) {
      marcar("orientado_a_adultos", donde);
      if (contexto.menores) marcar("adultos_con_menores", donde);
    }
  });

  const minCentavos = costos.reduce((s, c) => s + c.minCentavos, 0);
  const topeConocido = costos.reduce((s, c) => s + (c.maxCentavos ?? 0), 0);
  const maxCentavos = costos.length && costos.every((c) => c.maxCentavos !== null) ? topeConocido : null;
  if (minCentavos > limiteCentavos) marcar("presupuesto_excedido");
  else if (limiteCentavos > 0 && topeConocido > limiteCentavos) marcar("posible_exceso");
  const economia = limiteCentavos === 0
    ? (maxCentavos === 0 ? "compatible" : "incompatible")
    : minCentavos > limiteCentavos ? "incompatible" : maxCentavos !== null && maxCentavos <= limiteCentavos ? "compatible" : "incierto";

  marcar("transporte_excluido");
  if (limiteCentavos === 0) marcar("llegar_puede_costar");
  if (origen.tipo === "municipio") marcar("traslado_inicial_no_incluido");

  return {
    valida: !hallazgos.some((h) => h.gravedad === "incompatible"),
    actividades: actividades.map(({ ranura, lugar }, i) => {
      const { discrepante: _, ...costo } = costos[i]!;
      const programada = tiempos[i];
      let tiempo: Tiempo | null = null;
      if (programada) {
        const { discrepante: _, ...resto } = programada;
        tiempo = resto;
      }
      return { ranura, ref: lugar.ref, distanciaM: distancias[i]!, tiempo, costo };
    }),
    total: { minutos, minCentavos, maxCentavos, economia },
    hallazgos,
  };
}
