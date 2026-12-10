// Presentación de la economía (PRODUCTO §3.5), la misma en resultados, detalle y alternativas. No evalúa ni calcula
// importes: pone en palabras lo que ya trae el plan. Solo cuenta paradas.
import type { Plan } from "./busqueda";
import { pesos } from "./formatos";

type Costo = Plan["actividades"][number]["costo"];

/** Qué dibujo acompaña al texto; el significado lo da siempre el texto. */
export type Sello = "publicado" | "estimado" | "gratis" | "sin_costo" | "desconocido";
/** Lo único que puede afirmarse del presupuesto. */
export type Cabe = "si" | "segun_estimaciones" | "alcanzaria" | "puede_pasar" | "no_se_sabe" | "pasa";

const monto = (centavos: number) => pesos(centavos / 100);

/** `null` si no se conoce ni un mínimo: un desconocido nunca es $0. */
function cifra({ minCentavos: min, maxCentavos: max }: Pick<Costo, "minCentavos" | "maxCentavos">) {
  if (max === null) return min ? `Al menos ${monto(min)}` : null;
  return min === max ? monto(max) : `${monto(min)} – ${monto(max)}`;
}

function importe(costo: Pick<Costo, "minCentavos" | "maxCentavos">, personas: number) {
  const valor = cifra(costo);
  return valor && `${valor} ${personas === 1 ? "por persona" : `para ${personas}`}`;
}

/** «Estimado», con lo que cubre cuando todas las referencias usadas son la misma. */
function estimacion(costos: Costo[]) {
  const conceptos = [...new Set(costos.flatMap((c) => c.referencia?.concepto ?? []))];
  return conceptos.length === 1 ? `Estimado: ${conceptos[0]} por persona` : "Estimado";
}

export function costoDeParada(costo: Costo, personas: number): { sello: Sello; titulo: string; detalle: string } {
  switch (costo.estado) {
    case "publicado":
      return { sello: "publicado", titulo: importe(costo, personas)!, detalle: "Precio publicado" };
    case "estimado":
      return { sello: "estimado", titulo: importe(costo, personas)!, detalle: estimacion([costo]) };
    case "gratuito_confirmado":
      return { sello: "gratis", titulo: "Gratis", detalle: "Gratuidad publicada" };
    case "sin_costo_previsto":
      return { sello: "sin_costo", titulo: "Sin costo previsto", detalle: "No está confirmado" };
    case "desconocido": {
      const minimo = importe(costo, personas);
      return {
        sello: "desconocido",
        titulo: minimo ?? "Costo por confirmar",
        // «Costo por confirmar» ya dice que no se conoce: debajo no se repite.
        detalle: costo.tarifas.length ? "Hay tarifas publicadas que no dan el total del grupo" : minimo ? "Sin precio conocido" : "",
      };
    }
  }
}

const paradas = (n: number) => `${n} ${n === 1 ? "parada" : "paradas"}`;

/** El costo del plan bajo un encabezado que ya dice que es el costo y para cuántos: la cifra no lo repite. */
export function resumenDeCosto(plan: Parameters<typeof costoDelPlan>[0], personas: number, limiteCentavos: number) {
  const costo = costoDelPlan(plan, personas, limiteCentavos);
  return {
    ...costo,
    rotulo: `Costo para ${personas} ${personas === 1 ? "persona" : "personas"}`,
    titulo: plan.total.maxCentavos === 0 ? costo.titulo : cifra(plan.total) ?? "Por confirmar",
  };
}

export function costoDelPlan(
  { actividades, total, hallazgos }: Pick<Plan, "actividades" | "total" | "hallazgos">,
  personas: number,
  limiteCentavos: number,
): { sello: Sello; titulo: string; detalle: string; cabe: Cabe } {
  const costos = actividades.map((a) => a.costo);
  const { minCentavos: min, maxCentavos: max } = total;
  const inferidas = costos.filter((c) => c.estado === "sin_costo_previsto").length;
  const estimado = costos.some((c) => c.estado === "estimado" || c.referencia !== null);
  const faltan = costos.filter((c) => c.maxCentavos === null).length;
  const limite = monto(limiteCentavos);

  const cabe: Cabe = min > limiteCentavos ? "pasa"
    : max !== null && max <= limiteCentavos ? (inferidas ? "alcanzaria" : estimado ? "segun_estimaciones" : "si")
    : (max !== null || hallazgos.some((h) => h.codigo === "posible_exceso")) ? "puede_pasar"
    : "no_se_sabe";

  const sello: Sello = max === null ? "desconocido"
    : inferidas ? "sin_costo"
    : estimado ? "estimado"
    : max === 0 ? "gratis" : "publicado";

  const titulo = max === 0 ? (inferidas ? "Sin costo previsto" : "Gratis") : importe(total, personas) ?? "Costo por confirmar";

  return { sello, titulo, detalle: detalle(), cabe };

  function detalle() {
    if (max === 0 && cabe !== "pasa") {
      if (!limiteCentavos) return inferidas ? "No está confirmado" : "Gratuidad publicada";
      return inferidas ? "No esperamos ningún gasto; no está confirmado" : `Gratuidad publicada · cabe en tus ${limite}`;
    }
    const base = estimado ? estimacion(costos) : null;
    const pendientes = max === null && faltan ? `${paradas(faltan)} por confirmar` : null;
    const conclusion = {
      si: `Precio publicado · cabe en tus ${limite}`,
      segun_estimaciones: `cabe en tus ${limite} según estimaciones`,
      alcanzaria: `alcanzaría en tus ${limite} solo si ${inferidas === 1 ? "la parada sin costo previsto resulta gratis" : `las ${inferidas} paradas sin costo previsto resultan gratis`}`,
      puede_pasar: `puede pasar de tus ${limite}`,
      no_se_sabe: `no sabemos si cabe en tus ${limite}`,
      pasa: `pasa de tus ${limite}`,
    }[cabe];
    // Sin ningún dato, «1 parada por confirmar» no añade nada al título.
    const partes = [base, min ? pendientes : null, conclusion].filter(Boolean).join(" · ");
    return partes.charAt(0).toUpperCase() + partes.slice(1);
  }
}
