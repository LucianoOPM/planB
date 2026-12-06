// Contrato de `opening_hours.match` y `prices.match` (JSONB): cómo se asoció la observación al registro del catálogo.
// Unión discriminada por `metodo`. PostgreSQL solo comprueba que sea un objeto con un `metodo` conocido; el resto lo valida
// este módulo al importar. Las enumeraciones coinciden con `Evidencia` y `Regla` de scripts/enriquecer/coincidencia.ts.
import { EVIDENCIA_DIRECCION, EVIDENCIA_TELEFONO, REGLAS_COINCIDENCIA } from "./vocabularios";

export type Match =
  | { metodo: "identificador" }
  | {
      metodo: "proximidad_nombre"; distancia_m: number; similitud: number;
      regla: (typeof REGLAS_COINCIDENCIA)[number];
      telefono: (typeof EVIDENCIA_TELEFONO)[number];
      direccion: (typeof EVIDENCIA_DIRECCION)[number];
    };

const CLAVES = ["metodo", "distancia_m", "similitud", "regla", "telefono", "direccion"];

/** Devuelve el `match` si cumple el contrato; si no, lanza un error que dice qué falla. */
export function validarMatch(x: unknown): Match {
  if (typeof x !== "object" || x === null || Array.isArray(x)) throw new Error("match debe ser un objeto");
  const m = x as Record<string, unknown>;
  if (m.metodo === "identificador") {
    if (Object.keys(m).length !== 1) throw new Error("match por identificador no lleva más propiedades");
    return x as Match;
  }
  if (m.metodo !== "proximidad_nombre") throw new Error(`match.metodo «${String(m.metodo)}» no admitido`);
  for (const k of Object.keys(m)) if (!CLAVES.includes(k)) throw new Error(`match: propiedad «${k}» no admitida`);
  const num = (k: string, min: number, max: number) => {
    const v = m[k];
    if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw new Error(`match.${k} debe ser un número entre ${min} y ${max}`);
  };
  num("distancia_m", 0, Infinity); num("similitud", 0, 1);
  const en = (k: string, vocab: readonly string[]) => { if (!vocab.includes(m[k] as string)) throw new Error(`match.${k} «${String(m[k])}» no admitido`); };
  en("regla", REGLAS_COINCIDENCIA); en("telefono", EVIDENCIA_TELEFONO); en("direccion", EVIDENCIA_DIRECCION);
  return x as Match;
}
