// Lo que las Actions aceptan del cliente: límites aprobados (PRODUCTO §5). Los topes de la memoria viven en parametros.ts.

/** Intereses visibles (PRODUCTO §2.4). Deporte y eventos existen en el vocabulario, pero están ocultos. */
export const INTERESES = [
  "comer", "conocer_ciudad", "divertirse", "relajarse", "arte_cultura", "noche", "aire_libre", "compras",
] as const;

export const LIMITES = {
  personas: 20,
  /** El valor recibido, sea total o por persona. */
  pesos: 100_000,
  maxMinutos: 720,
  horizonteDias: 30,
  /** El radio acota candidatos; no cambia la cobertura. */
  radiosKm: [1, 3, 5, 10, 20, 50] as const,
  semilla: 64,
  /** record_id; el más largo del catálogo mide 45 (2026-12-06). */
  ref: 100,
};
