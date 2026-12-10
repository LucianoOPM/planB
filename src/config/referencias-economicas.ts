// Referencias económicas generales por subcategoría (consumo de referencia de gastronomía). Configuración versionada y
// revisada, no datos del catálogo: distintas de los precios específicos de `prices`, y nunca se convierten en filas de esa
// tabla. Decisión [C] del 2026-12-05 (ROADMAP §0.1): en producción solo las `validada`; las `provisional`, solo en
// desarrollo y pruebas. Montos en centavos enteros.
//
// Estado a 2026-12-05: SIN ENTRADAS. Ninguna subcategoría alcanzó una muestra suficiente (VIABILIDAD §11.4); los seis
// consumos calculados son estimaciones de establecimientos concretos, de permiso sin confirmar, y no son referencias de
// subcategoría. No se añade una entrada sin evidencia, y cada cambio sube `version` y `revisadaEl`.

export type ReferenciaEconomica = {
  categoria: string;
  subcategoria: string;
  canal: "presencial" | "delivery"; // el consumo presencial y el de delivery se distinguen siempre
  minCents: number;
  maxCents: number;
  moneda: "MXN";
  unidad: "persona";
  concepto: string; // consumo de referencia, p. ej. «1 principal + 1 bebida»
  muestras: number; // establecimientos que respaldan el rango
  evidencia: string; // fuente y método; la justificación del rango
  estado: "validada" | "provisional";
};

export const REFERENCIAS_ECONOMICAS: { version: string; revisadaEl: string; entradas: ReferenciaEconomica[] } = {
  version: "2026-12-05.0",
  revisadaEl: "2026-12-05",
  entradas: [],
};

const esFecha = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);

/** Rechaza entradas mal formadas o repetidas; se llama al cargar la configuración y en las pruebas. */
export function validarReferencias(entradas: ReferenciaEconomica[], revisadaEl = REFERENCIAS_ECONOMICAS.revisadaEl): ReferenciaEconomica[] {
  if (!esFecha(revisadaEl)) throw new Error(`fecha de revisión inválida: «${revisadaEl}» (AAAA-MM-DD)`);
  const vistas = new Set<string>();
  for (const e of entradas) {
    const id = `${e.categoria}/${e.subcategoria}/${e.canal}`;
    if (vistas.has(id)) throw new Error(`${id}: referencia repetida`);
    vistas.add(id);
    if (!e.categoria.trim() || !e.subcategoria.trim() || !["presencial", "delivery"].includes(e.canal)
      || e.moneda !== "MXN" || e.unidad !== "persona" || !["validada", "provisional"].includes(e.estado))
      throw new Error(`${id}: estructura inválida`);
    if (![e.minCents, e.maxCents, e.muestras].every(Number.isInteger) || e.minCents <= 0 || e.minCents > e.maxCents)
      throw new Error(`${id}: rango inválido (centavos enteros, 0 < mínimo ≤ máximo)`);
    if (e.muestras <= 0 || !e.evidencia.trim() || !e.concepto.trim()) throw new Error(`${id}: sin muestras, evidencia o concepto de consumo`);
  }
  return entradas;
}

/** Referencias que pueden usarse en el entorno: producción solo con las validadas. */
export function referenciasUsables(entorno: "produccion" | "desarrollo", entradas = REFERENCIAS_ECONOMICAS.entradas) {
  return validarReferencias(entradas).filter((e) => entorno === "desarrollo" || e.estado === "validada");
}
