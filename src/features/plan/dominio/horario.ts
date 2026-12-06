// Horario semanal frente a una estancia, en minutos desde las 00:00 de `fecha`. Cada fuente se lee por separado: no se
// unen ni se intersectan sus horarios. Un día sin dato es desconocido, nunca cerrado (PRODUCTO §3.2).
import type { Intervalo, Semana } from "@db/semana";
import type { HorarioObservado } from "./lugar";

export type EstadoHorario = "compatible" | "desconocido" | "incompatible";
export type ConsultaHorario = { estado: EstadoHorario; cierra: number | null; discrepante: boolean };

const DIA = 1440;
/** Del día anterior (por lo que cruza la medianoche) a dos días después. */
const DIAS = [-1, 0, 1, 2];
/** Hasta esta hora puede seguir abierto lo del día anterior: sin saber ese día, no se afirma que esté cerrado. */
const FIN_MADRUGADA = 360;

const diaDe = (semana: Semana, fecha: string, k: number) =>
  semana[(new Date(`${fecha}T00:00:00Z`).getUTCDay() + 6 + k + 7) % 7] ?? null;

function abiertos(semana: Semana, fecha: string): Intervalo[] {
  const unidos: Intervalo[] = [];
  for (const k of DIAS) {
    for (const [abre, cierra] of diaDe(semana, fecha, k) ?? []) {
      const ultimo = unidos.at(-1);
      if (ultimo && k * DIA + abre <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], k * DIA + cierra);
      else unidos.push([k * DIA + abre, k * DIA + cierra]);
    }
  }
  return unidos;
}

function deUnaFuente(semana: Semana, fecha: string, desde: number, hasta: number): { estado: EstadoHorario; cierra: number | null } {
  const intervalos = abiertos(semana, fecha);
  const cubre = (x: number, y: number) => intervalos.find(([a, b]) => a <= x && b >= y);
  const abierto = cubre(desde, hasta);
  if (abierto) {
    const fin = abierto[1];
    // Sin cierre que afirmar: llega al borde de lo mirado, o a una medianoche seguida de un día sin dato.
    const sinDato = fin >= 3 * DIA || (fin % DIA === 0 && diaDe(semana, fecha, fin / DIA) === null);
    return { estado: "compatible", cierra: sinDato ? null : fin };
  }
  for (let k = Math.floor(desde / DIA); k * DIA < hasta; k++) {
    if (diaDe(semana, fecha, k) === null) continue;
    const x = Math.max(desde, k * DIA + (diaDe(semana, fecha, k - 1) === null ? FIN_MADRUGADA : 0));
    const y = Math.min(hasta, (k + 1) * DIA);
    if (x < y && !cubre(x, y)) return { estado: "incompatible", cierra: null };
  }
  return { estado: "desconocido", cierra: null };
}

export function consultarHorario(horarios: HorarioObservado[], fecha: string, desde: number, hasta: number): ConsultaHorario {
  const dicen = horarios.map((h) => deUnaFuente(h.semana, fecha, desde, hasta)).filter((r) => r.estado !== "desconocido");
  const estados = new Set(dicen.map((r) => r.estado));
  if (estados.size !== 1) return { estado: "desconocido", cierra: null, discrepante: estados.size > 1 };
  const finales = dicen.flatMap((r) => (r.cierra === null ? [] : [r.cierra]));
  return { estado: dicen[0]!.estado, cierra: finales.length ? Math.min(...finales) : null, discrepante: false };
}

const unicos = (x: number[]) => [...new Set(x)].sort((a, b) => a - b);

/** Aperturas en (desde, hasta], de la más temprana a la más tardía. */
export const aperturas = (horarios: HorarioObservado[], fecha: string, desde: number, hasta: number) =>
  unicos(horarios.flatMap((h) => abiertos(h.semana, fecha).map(([a]) => a))).filter((a) => a > desde && a <= hasta);

/** Cierres de lo que está abierto en `minuto`, del más tardío al más temprano. */
export const cierres = (horarios: HorarioObservado[], fecha: string, minuto: number) =>
  unicos(horarios.flatMap((h) => abiertos(h.semana, fecha).filter(([a, b]) => a <= minuto && b > minuto).map(([, b]) => b))).reverse();
