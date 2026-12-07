// Contrato de la Action `alternativas` (ARQUITECTURA §5): la búsqueda de `generar` sin memoria, más el plan y la parada que
// se quiere cambiar. El plan llega solo como referencias; todo se reevalúa en el servidor. Sin Astro.
import { z } from "zod";
import { PLANTILLAS } from "@config/plantillas";
import { horaLocal } from "@plan/dominio/experiencia";
import type { ConsultaAlternativas } from "@plan/servicio";
import { condiciones, experiencia, fecha, minuto, planPublico, rechazo, revisarMenores, semilla } from "./generar";

export const peticionAlternativas = z.strictObject({
  ...condiciones,
  /** La de la memoria de la búsqueda que generó el plan. */
  semilla,
  plan: experiencia,
  /** El del plan mostrado. Que siga vigente lo decide el servicio. */
  inicio: z.strictObject({ fecha, minuto }),
  ranura: z.string(),
}).superRefine((peticion, ctx) => {
  revisarMenores(peticion, ctx);
  const { plan, ranura, inicio, cuando } = peticion;
  const plantilla = PLANTILLAS.find((x) => x.id === plan.plantilla);
  if (!plantilla) return; // ya lo rechaza `experiencia`

  const puestas = plan.actividades.map((a) => a.ranura);
  const enOrden = plantilla.ranuras.map((r) => r.id).filter((id) => puestas.includes(id));
  if (plantilla.ranuras.some((r) => r.obligatoria && !puestas.includes(r.id))) {
    ctx.addIssue(rechazo(["plan", "actividades"], "falta_obligatoria"));
  } else if (enOrden.join() !== puestas.join()) ctx.addIssue(rechazo(["plan", "actividades"], "fuera_de_orden"));
  if (!puestas.includes(ranura)) ctx.addIssue(rechazo(["ranura"], "no_esta_en_el_plan"));

  if (cuando.modo === "hoy_ahora") {
    const hoy = horaLocal(new Date());
    const futuro = inicio.fecha > hoy.fecha || (inicio.fecha === hoy.fecha && inicio.minuto > hoy.minuto);
    if (futuro) ctx.addIssue(rechazo(["inicio"], "futuro"));
  } else if (inicio.fecha !== cuando.fecha || inicio.minuto !== (cuando.modo === "indicada" ? cuando.minuto : plantilla.hora)) {
    ctx.addIssue(rechazo(["inicio"], "no_concuerda"));
  }
});

export function respuestaAlternativas(consulta: ConsultaAlternativas) {
  if (consulta.tipo !== "alternativas") return consulta;
  const { tipo, alternativas, fichas, motivo } = consulta;
  return { tipo, alternativas: alternativas.map((a) => ({ ...planPublico(a, fichas), mismaActividad: a.mismaActividad })), motivo };
}

export type RespuestaAlternativas = ReturnType<typeof respuestaAlternativas>;
