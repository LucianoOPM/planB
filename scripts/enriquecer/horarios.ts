// Conversión de horarios publicados a la semana de `opening_hours.week` (contrato en src/db/semana.ts). Funciones puras.
// Dos entradas: texto en sintaxis `opening_hours` (All The Places, OSM) y texto libre en español (fichas del SIC).
// Solo se interpreta lo que se entiende por completo: ante cualquier sintaxis no soportada se lanza un error y el dato se
// descarta; nunca se guarda un horario parcial ni se supone nada que la fuente no diga.
import { validarSemana, type Intervalo, type Semana } from "../../src/db/semana";

const DIAS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const RE_HORA = /^(\d{1,2}):(\d{2})$/;

const minutos = (h: string, esFin: boolean) => {
  const m = RE_HORA.exec(h);
  if (!m) throw new Error(`hora «${h}» no soportada`);
  const total = Number(m[1]) * 60 + Number(m[2]);
  if (Number(m[2]) > 59 || total > (esFin ? 1440 : 1439)) throw new Error(`hora «${h}» fuera de rango`);
  return total;
};

function dias(spec: string): number[] {
  const res = new Set<number>();
  for (const parte of spec.split(",")) {
    const m = /^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/.exec(parte.trim());
    if (!m) throw new Error(`días «${spec}» no soportados`);
    const a = DIAS.indexOf(m[1]!), b = m[2] ? DIAS.indexOf(m[2]) : a;
    for (let d = a; ; d = (d + 1) % 7) { res.add(d); if (d === b) break; } // «Sa-Mo» da la vuelta a la semana
  }
  return [...res];
}

function intervalos(spec: string): Intervalo[] {
  const res: Intervalo[] = [];
  for (const parte of spec.split(",")) {
    const m = /^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/.exec(parte.trim());
    if (!m) throw new Error(`horas «${spec}» no soportadas`);
    const abre = minutos(m[1]!, false), fin = minutos(m[2]!, true);
    if (fin === abre) throw new Error(`intervalo «${parte}» sin duración`);
    res.push([abre, fin < abre ? fin + 1440 : fin]); // cierre menor que apertura: cruza la medianoche
  }
  return res.sort((x, y) => x[0] - y[0]);
}

/**
 * Texto `opening_hours` → semana. Soporta reglas separadas por «;», días (`Mo`, `Mo-Fr`, `Mo,We`), intervalos con coma,
 * `off`, `24/7` y cierres después de medianoche; una regla posterior reemplaza los días que nombra. No soporta feriados,
 * meses, semanas, amanecer/atardecer, `+`, comentarios ni alternativas (`||`): lanza un error.
 * `noMencionados`: qué son los días que el texto no nombra. En la sintaxis `opening_hours` quedan cerrados (así la define
 * el estándar); en texto libre que solo nombra algunos días, desconocidos.
 */
export function parsearOpeningHours(texto: string, noMencionados: "cerrado" | "desconocido"): Semana {
  const semana: (Intervalo[] | null)[] = Array.from({ length: 7 }, () => (noMencionados === "cerrado" ? [] : null));
  const reglas = texto.split(";").map((r) => r.trim()).filter(Boolean);
  if (!reglas.length) throw new Error("horario vacío");
  for (const regla of reglas) {
    if (regla === "24/7") { for (let d = 0; d < 7; d++) semana[d] = [[0, 1440]]; continue; }
    const m = /^(?:([A-Za-z,-]+)\s+)?(off|\d{1,2}:\d{2}-\d{1,2}:\d{2}(?:\s*,\s*\d{1,2}:\d{2}-\d{1,2}:\d{2})*)$/.exec(regla);
    if (!m) throw new Error(`regla «${regla}» no soportada`);
    const lista = m[1] ? dias(m[1]) : [0, 1, 2, 3, 4, 5, 6];
    for (const d of lista) semana[d] = m[2] === "off" ? [] : intervalos(m[2]!);
  }
  if (semana.every((d) => d?.length === 0)) throw new Error("cerrado todos los días: los cierres no se representan");
  return validarSemana(semana);
}

// ---------- Texto libre en español (fichas del SIC) ----------

const DIAS_ES: Record<string, string> = { lunes: "Mo", martes: "Tu", miercoles: "We", jueves: "Th", viernes: "Fr", sabado: "Sa", sabados: "Sa", domingo: "Su", domingos: "Su" };
const sinAcentos = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const RE_DIA = "(lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)";
const RE_HORA_ES = String.raw`(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?|h(?:rs?|oras)?\.?)?`;
const RE_TRAMO = new RegExp(String.raw`${RE_DIA}(?:\s*(?:a|-|al)\s*${RE_DIA})?\s*(?:,|:)?\s*(?:de|desde)?\s*${RE_HORA_ES}\s*(?:a|-|hasta)\s*(?:las\s*)?${RE_HORA_ES}`, "g");

function hora(h: string, m: string | undefined, sufijo: string | undefined) {
  let n = Number(h); const s = (sufijo ?? "").replace(/[\s.]/g, "");
  if (s === "pm" && n < 12) n += 12;
  if (s === "am" && n === 12) n = 0;
  return n > 24 || Number(m ?? 0) > 59 ? null : `${String(n).padStart(2, "0")}:${m ?? "00"}`;
}

/**
 * «Martes a domingo de 10 a 18 h» → `Tu-Su 10:00-18:00`. `completo` solo si cada hora mencionada quedó en un tramo
 * interpretado; si no, el llamador debe descartar el horario (no se guarda un horario a medias).
 */
export function horarioEsAOpeningHours(texto: string | null): { osm: string | null; completo: boolean } {
  if (!texto) return { osm: null, completo: false };
  const t = sinAcentos(texto);
  const tramos: string[] = [];
  for (const m of t.matchAll(RE_TRAMO)) {
    const [, d1, d2, h1, m1, s1, h2, m2, s2] = m;
    const a = hora(h1!, m1, s1 ?? (s2?.startsWith("p") && Number(h1) < Number(h2!) ? s2 : undefined)), b = hora(h2!, m2, s2);
    if (!a || !b) continue;
    tramos.push(`${DIAS_ES[d1!]}${d2 ? "-" + DIAS_ES[d2] : ""} ${a}-${b}`);
  }
  const horasEnTexto = (t.match(/\d{1,2}(?:[:.]\d{2})?\s*(?:h|hrs|horas|am|pm|a\.m|p\.m)/g) ?? []).length;
  return { osm: tramos.length ? tramos.join("; ") : null, completo: tramos.length > 0 && tramos.length * 2 >= horasEnTexto };
}
