// Contrato de `places.conflicts` (JSONB): discrepancias entre los registros de un mismo lugar, como evidencia de revisión.
// Una discrepancia NO modifica la elegibilidad del lugar: esa la fijan solo `status` y `status_reasons`. No hay indicadores
// de calidad derivados ni lógica de resolución; el valor seleccionado ya está en las columnas del lugar.
//
//   [] → sin conflictos
//   [{ "campo": "subcategoria", "detalle": "…", "valores": [{ "registro": "denue:1", "valor": "comida/restaurante" }, …] }]
//
// `valor` depende del campo: texto («categoría/subcategoría» o URL) o, en `coordenadas`, un par [lat, lon].
import { CAMPOS_CONFLICTO, type CampoConflicto } from "./vocabularios";

export type Conflicto = { campo: CampoConflicto; detalle: string; valores: { registro: string; valor: string | [number, number] }[] };

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** Devuelve los conflictos si cumplen el contrato. `registros`: registros que pertenecen al lugar. */
export function validarConflictos(x: unknown, registros: ReadonlySet<string>): Conflicto[] {
  if (!Array.isArray(x)) throw new Error("conflicts debe ser una lista ([] si no hay conflictos)");
  x.forEach((c, i) => {
    const donde = `conflicts[${i}]`;
    if (!esObjeto(c)) throw new Error(`${donde}: debe ser un objeto`);
    if (!(CAMPOS_CONFLICTO as readonly string[]).includes(c.campo as string)) throw new Error(`${donde}: campo «${String(c.campo)}» no admitido`);
    if (typeof c.detalle !== "string" || !c.detalle.trim()) throw new Error(`${donde}: «detalle» debe ser un texto no vacío`);
    if (!Array.isArray(c.valores) || c.valores.length < 2) throw new Error(`${donde}: un conflicto necesita al menos dos valores`);
    const vistos = new Set<string>();
    for (const v of c.valores) {
      if (!esObjeto(v) || typeof v.registro !== "string") throw new Error(`${donde}: cada valor necesita «registro»`);
      if (!registros.has(v.registro)) throw new Error(`${donde}: el registro ${v.registro} no pertenece al lugar`);
      if (vistos.has(v.registro)) throw new Error(`${donde}: el registro ${v.registro} aparece dos veces`);
      vistos.add(v.registro);
      const par = Array.isArray(v.valor) && v.valor.length === 2 && v.valor.every((n) => typeof n === "number" && Number.isFinite(n));
      if (c.campo === "coordenadas" ? !par : typeof v.valor !== "string" || !v.valor)
        throw new Error(`${donde}: «valor» de ${String(c.campo)} inválido`);
    }
  });
  return x as Conflicto[];
}
