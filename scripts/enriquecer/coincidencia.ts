// Asociación de un punto externo (p. ej. una sucursal de All The Places) con un lugar del catálogo. Funciones puras.
// Prioriza la precisión: sin evidencia independiente del nombre y la cercanía, o ante dudas, NO se asocia. El nombre solo
// nunca basta, ni la cercanía sola; los umbrales se calibraron contra las coincidencias reales del catálogo actual
// (docs/VIABILIDAD.md, fase 3) y reemplazan a los experimentales de la investigación (150 m y similitud 0.6).
import { compararDireccion, distanciaM, normalizarTelefono, similitudNombre } from "../deduplicar/comparar";

export const UMBRALES = {
  radioCandidatosM: 500, // más allá, el punto no es candidato
  similitudMinima: 0.75, // nombre de la marca frente al del lugar; por debajo no es candidato
  similitudProximidad: 0.9, // nombre prácticamente idéntico, para la regla de proximidad
  telefonoYDireccionM: 500, // teléfono y dirección coinciden: las coordenadas del catálogo pueden estar corridas
  telefonoM: 300, // teléfono coincide y la dirección no contradice ni confirma
  direccionM: 150, // calle y número coinciden
  proximidadM: 25, // solo nombre casi idéntico y cercanía extrema, sin ninguna contradicción
} as const;

export type Punto = { lat: number; lon: number; nombre: string; marca?: string | null; telefonos: string[]; direccion: string | null; cp: string | null };
export type LugarCatalogo = {
  id: string; nombre: string | null; subcategoria: string | null; lat: number | null; lon: number | null;
  telefonos: { valor: string }[]; direccion: { texto: string | null; calle: string | null; numero: string | null; cp: string | null } | null;
  ancla: string; // registro de origen al que se asociará el dato
};

export type Evidencia = {
  distancia_m: number; similitud: number;
  telefono: "coincide" | "distinto" | "sin_dato";
  direccion: "coincide" | "numero_distinto" | "calle_distinta" | "sin_datos";
  cp: "igual" | "distinto" | "sin_dato";
};
export type Regla = "telefono_y_direccion" | "telefono" | "direccion" | "proximidad";
export type Candidato = { lugar: LugarCatalogo; evidencia: Evidencia; regla: Regla | null; contradicho: boolean };

export type Resultado =
  | { estado: "confiable"; lugar: LugarCatalogo; regla: Regla; evidencia: Evidencia; alternativas: Candidato[] }
  | { estado: "ambigua"; motivo: "varios_candidatos" | "evidencia_insuficiente" | "conflicto_entre_puntos"; candidatos: Candidato[] }
  | { estado: "sin_coincidencia"; motivo: "sin_candidatos" | "solo_contradichos"; candidatos: Candidato[] };

const telefonos = (l: string[]) => new Set(l.flatMap((t) => t.split(/[;,/]/)).map((t) => normalizarTelefono(t)).filter((t): t is string => !!t));

export function evidenciaDe(p: Punto, l: LugarCatalogo): Evidencia {
  const tp = telefonos(p.telefonos), tl = telefonos(l.telefonos.map((t) => t.valor));
  const telefono = !tp.size || !tl.size ? "sin_dato" : [...tp].some((t) => tl.has(t)) ? "coincide" : "distinto";
  const direccion = l.direccion && p.direccion ? compararDireccion({ texto: p.direccion, calle: null, numero: null, cp: null }, l.direccion) : "sin_datos";
  const cp = p.cp && l.direccion?.cp ? (p.cp === l.direccion.cp ? "igual" : "distinto") : "sin_dato";
  const similitud = Math.max(similitudNombre(p.marca ?? p.nombre, l.nombre).similitud, similitudNombre(p.nombre, l.nombre).similitud);
  return { distancia_m: Math.round(distanciaM(p, { lat: l.lat!, lon: l.lon! })), similitud, telefono, direccion, cp };
}

const contradice = (e: Evidencia) => e.telefono === "distinto" || e.direccion === "numero_distinto" || e.direccion === "calle_distinta";

/** Regla que respalda la asociación, o null si la evidencia no basta. Una evidencia contradictoria nunca asocia. */
export function reglaDe(e: Evidencia): Regla | null {
  if (contradice(e)) return null;
  const U = UMBRALES;
  if (e.telefono === "coincide" && e.direccion === "coincide" && e.distancia_m <= U.telefonoYDireccionM) return "telefono_y_direccion";
  if (e.telefono === "coincide" && e.direccion === "sin_datos" && e.distancia_m <= U.telefonoM) return "telefono";
  if (e.direccion === "coincide" && e.cp !== "distinto" && e.distancia_m <= U.direccionM) return "direccion";
  if (e.distancia_m <= U.proximidadM && e.similitud >= U.similitudProximidad && e.cp !== "distinto") return "proximidad";
  return null;
}

/**
 * Evalúa un punto contra el catálogo. `compatibles`: subcategorías admitidas para el giro del punto.
 * Confiable solo si exactamente un candidato cumple una regla; más de uno, o un candidato sin contradicciones que no
 * llega a cumplirla, es ambigua. Los empates entre puntos se resuelven fuera (ver `resolverConflictos`).
 */
export function evaluarPunto(p: Punto, catalogo: LugarCatalogo[], compatibles: string[]): Resultado {
  const U = UMBRALES;
  const candidatos: Candidato[] = [];
  for (const l of catalogo) {
    if (l.lat == null || l.lon == null || !l.subcategoria || !compatibles.includes(l.subcategoria)) continue;
    if (Math.abs(l.lat - p.lat) > 0.006 || Math.abs(l.lon - p.lon) > 0.006) continue; // ~650 m: descarta sin calcular
    const evidencia = evidenciaDe(p, l);
    if (evidencia.distancia_m > U.radioCandidatosM || evidencia.similitud < U.similitudMinima) continue;
    candidatos.push({ lugar: l, evidencia, regla: reglaDe(evidencia), contradicho: contradice(evidencia) });
  }
  candidatos.sort((a, b) => a.evidencia.distancia_m - b.evidencia.distancia_m);
  if (!candidatos.length) return { estado: "sin_coincidencia", motivo: "sin_candidatos", candidatos };
  const aceptables = candidatos.filter((c) => c.regla);
  if (aceptables.length > 1) return { estado: "ambigua", motivo: "varios_candidatos", candidatos };
  if (aceptables.length === 1) {
    const [a] = aceptables;
    // Un competidor sin contradicciones que tampoco cumple una regla deja la duda: solo se resuelve con teléfono.
    const duda = candidatos.some((c) => c !== a && !c.contradicho && !c.regla);
    if (duda && !a!.regla!.startsWith("telefono")) return { estado: "ambigua", motivo: "varios_candidatos", candidatos };
    return { estado: "confiable", lugar: a!.lugar, regla: a!.regla!, evidencia: a!.evidencia, alternativas: candidatos.filter((c) => c !== a) };
  }
  return candidatos.some((c) => !c.contradicho)
    ? { estado: "ambigua", motivo: "evidencia_insuficiente", candidatos }
    : { estado: "sin_coincidencia", motivo: "solo_contradichos", candidatos };
}

/** Si dos puntos distintos se asocian al mismo lugar, ninguno es fiable: ambos pasan a ambiguos. */
export function resolverConflictos<T extends { resultado: Resultado }>(filas: T[]): T[] {
  const porLugar = new Map<string, T[]>();
  for (const f of filas) if (f.resultado.estado === "confiable") porLugar.set(f.resultado.lugar.id, [...(porLugar.get(f.resultado.lugar.id) ?? []), f]);
  for (const grupo of porLugar.values()) if (grupo.length > 1) for (const f of grupo) {
    const r = f.resultado as Extract<Resultado, { estado: "confiable" }>;
    f.resultado = { estado: "ambigua", motivo: "conflicto_entre_puntos", candidatos: [{ lugar: r.lugar, evidencia: r.evidencia, regla: r.regla, contradicho: false }, ...r.alternativas] };
  }
  return filas;
}
