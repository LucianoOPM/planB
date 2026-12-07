// Control de carga de las Actions, por proceso (ARQUITECTURA §7). Aprobados con las mediciones de scripts/db/medir-carga.ts.
// `puntosReferencia` no tiene cupo ni plazo de carga (dos consultas, sin motor): nada acota su tiempo total.
export const CARGA = {
  /** Solicitudes en curso por Action, cada una con su contador. */
  simultaneas: { generar: 4, alternativas: 8 },
  /** Pasado este tiempo no empieza otra consulta ni el motor; no acota la respuesta completa. */
  plazoCargaMs: 10_000,
};
