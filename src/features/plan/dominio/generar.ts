// Generación de planes (PRODUCTO §3.7). La validez la decide solo `evaluar`; aquí se eligen las combinaciones que se prueban.
import { evaluar } from "./evaluar";
import type { Contexto, Evaluacion, Experiencia, Ranura } from "./experiencia";
import type { Lugar } from "./lugar";

export type PlanGenerado = {
  plantilla: string;
  inicio: Contexto["inicio"];
  actividades: Experiencia["actividades"];
  evaluacion: Evaluacion;
};

const recortadaPorTiempo = (e: Evaluacion) => e.actividades.some((a) => a.tiempo?.reducidaPor === "tiempo_maximo");

/**
 * Primer plan válido de una plantilla con una ranura obligatoria y, después de ella, una opcional. La opcional entra solo
 * si no obliga a acortar nada por el tiempo máximo: se omite antes de recortar (PRODUCTO §3.6).
 */
// shortcut: sin topes ni orden por afinidad o proximidad, prueba los candidatos como llegan; se sustituye al generar tandas.
export function generarPlan(plantilla: Experiencia["plantilla"], lugares: Lugar[], contexto: Contexto): PlanGenerado | null {
  const [obligatoria, opcional] = plantilla.ranuras;
  const candidatos = (r: Ranura) =>
    lugares.filter((l) => r.subcategorias.includes(l.subcategoria ?? "")).map((lugar) => ({ ranura: r.id, lugar }));
  const armar = (actividades: Experiencia["actividades"]): PlanGenerado =>
    ({ plantilla: plantilla.id, inicio: contexto.inicio, actividades, evaluacion: evaluar({ plantilla, actividades }, contexto) });

  const complementos = candidatos(opcional!);
  for (const ancla of candidatos(obligatoria!)) {
    for (const complemento of complementos) {
      const plan = armar([ancla, complemento]);
      if (plan.evaluacion.valida && !recortadaPorTiempo(plan.evaluacion)) return plan;
    }
    const solo = armar([ancla]);
    if (solo.evaluacion.valida) return solo;
  }
  return null;
}
