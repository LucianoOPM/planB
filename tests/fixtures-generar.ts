import { INTERESES, LIMITES } from "@config/entrada";
import { PARAMETROS } from "@config/parametros";
import { PLANTILLAS } from "@config/plantillas";

/** Cada campo en su valor más largo; la plantilla es la que más bytes ocupa. Las referencias no existen en ningún catálogo. */
export function solicitudMayor(experiencias: number = PARAMETROS.topes.experienciasEnMemoria) {
  const bytes = (p: (typeof PLANTILLAS)[number]) => JSON.stringify([p.id, p.ranuras.map((r) => r.id)]).length + p.ranuras.length * LIMITES.ref;
  const plantilla = [...PLANTILLAS].sort((a, b) => bytes(b) - bytes(a))[0]!;
  const ref = (i: number) => `overture:${String(i).padStart(LIMITES.ref - 9, "0")}`;
  const vistas = Array.from({ length: experiencias }, (_, i) => ({
    plantilla: plantilla.id,
    actividades: plantilla.ranuras.map((r, j) => ({ ranura: r.id, ref: ref(i * plantilla.ranuras.length + j) })),
  }));
  return {
    presupuesto: { pesos: LIMITES.pesos, modalidad: "persona" },
    personas: LIMITES.personas,
    menores: LIMITES.personas,
    origen: { tipo: "gps", lat: 22.255555555555556, lon: -97.86666666666667, radioKm: LIMITES.radiosKm.at(-1)! },
    maxMinutos: LIMITES.maxMinutos,
    caminando: false,
    intereses: [...INTERESES],
    memoria: {
      semilla: "s".repeat(LIMITES.semilla),
      generacion: PARAMETROS.topes.generaciones - 1,
      experiencias: vistas,
      anclas: vistas.flatMap((v) => v.actividades.map((a) => a.ref)).slice(0, PARAMETROS.topes.experienciasEnMemoria),
    },
  };
}
