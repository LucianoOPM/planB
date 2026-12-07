// Alternativas para una parada de un plan (PRODUCTO §3.7): misma selección por ranura que la generación y `evaluar` sobre el
// itinerario completo. Sin admisión ni memoria: consultarlas no consume novedad.
import { PARAMETROS, type Parametros } from "@config/parametros";
import type { Plantilla } from "@config/plantillas";
import { evaluar } from "./evaluar";
import type { Contexto, Evaluacion, Experiencia } from "./experiencia";
import { admite, bandaDe, ordenarCandidatos, puedeEntrar, ranuraAncla, type PlanGenerado } from "./generar";
import { haversineKm } from "./geografia";
import type { Lugar } from "./lugar";

export type Alternativas = {
  /** El plan completo con la parada cambiada y reevaluado; `mismaActividad` distingue los dos niveles de equivalencia. */
  alternativas: (PlanGenerado & { mismaActividad: boolean })[];
  /** Por qué hay menos del máximo. `agotado` solo si se probó todo lo admisible. */
  motivo: null | "agotado" | "limite_de_busqueda";
  evaluaciones: number;
};

type Consulta = {
  plantilla: Plantilla;
  /** El plan actual, en orden de itinerario, con cada lugar resuelto a su identidad vigente. */
  actividades: Experiencia["actividades"];
  /** Ranura de la parada que se quiere cambiar. */
  ranura: string;
  lugares: Lugar[];
  contexto: Contexto;
  /** Subcategoría → actividades que se pueden hacer ahí, según el vocabulario del catálogo. */
  actividadesDe: ReadonlyMap<string, readonly string[]>;
  intereses?: ReadonlyMap<string, readonly string[]>;
  semilla: string;
};

export function buscarAlternativas(
  { plantilla, actividades, ranura, lugares, contexto, actividadesDe, intereses = new Map(), semilla }: Consulta,
  p: Parametros = PARAMETROS,
): Alternativas {
  const { topes } = p;
  const i = actividades.findIndex((a) => a.ranura === ranura);
  const suRanura = plantilla.ranuras.find((r) => r.id === ranura)!;
  const hacia = new Set(actividadesDe.get(actividades[i]!.lugar.subcategoria ?? ""));
  const misma = (l: Lugar) => !!actividadesDe.get(l.subcategoria ?? "")?.some((a) => hacia.has(a));

  const enElPlan = new Set(actividades.map((a) => a.lugar.ref));
  const otras = actividades.toSpliced(i, 1);
  const candidatos = lugares.filter((l) => !enElPlan.has(l.ref) && admite(suRanura, l) && puedeEntrar(l, contexto, p)
    && (p.mezclarCatalogos || otras.every((a) => a.lugar.catalogo === l.catalogo)));

  // Proximidad según el efecto en el plan: el tramo desde la parada anterior (o el origen) y el que va a la siguiente.
  const { origen } = contexto;
  const previa = i > 0 ? actividades[i - 1]!.lugar : origen.tipo === "municipio" ? undefined : origen;
  const vecinos = [previa, actividades[i + 1]?.lugar]
    .flatMap((v) => (v && v.lat !== null && v.lon !== null ? [{ lat: v.lat, lon: v.lon }] : []));
  const banda = (l: Lugar) => bandaDe(Math.max(0, ...vecinos.map((v) => haversineKm(v, { lat: l.lat!, lon: l.lon! }))), p);

  const ordenados = ordenarCandidatos(candidatos, semilla, ranura, (l) => [
    Number(!misma(l)), Number(l.estado !== "recomendable"), Number(!intereses.has(l.subcategoria ?? "")), banda(l),
  ]);

  // Una parada que se conserva puede cambiar de hora, no durar menos que en el plan actual. Si el plan actual ya no permite
  // calcular su duración, se compara con la típica.
  const actuales = evaluar({ plantilla, actividades }, contexto, p).actividades;
  const acortaOtra = (e: Evaluacion) => e.actividades.some((a, j) => j !== i
    && a.tiempo!.duracionMin < (actuales[j]!.tiempo?.duracionMin ?? p.duraciones[actividades[j]!.lugar.subcategoria!]!.tipica));

  const alternativas: Alternativas["alternativas"] = [];
  let evaluaciones = 0;
  for (const lugar of ordenados) {
    if (alternativas.length >= topes.alternativas || evaluaciones >= topes.evaluaciones) break;
    const cambiadas = actividades.with(i, { ranura, lugar });
    const evaluacion = evaluar({ plantilla, actividades: cambiadas }, contexto, p);
    evaluaciones++;
    if (!evaluacion.valida || acortaOtra(evaluacion)) continue;
    const ancla = cambiadas.find((a) => a.ranura === ranuraAncla(plantilla))!.lugar.ref;
    alternativas.push({ plantilla: plantilla.id, ancla, inicio: contexto.inicio, actividades: cambiadas, evaluacion, mismaActividad: misma(lugar) });
  }

  return {
    alternativas,
    motivo: alternativas.length >= topes.alternativas ? null : evaluaciones < ordenados.length ? "limite_de_busqueda" : "agotado",
    evaluaciones,
  };
}
