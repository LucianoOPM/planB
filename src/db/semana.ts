// Contrato del horario semanal recurrente: la `Semana` del NDJSON de enriquecimiento (data/enrichment/opening_hours.ndjson)
// y su representación relacional (opening_hour_days y opening_hour_slots). Se valida al normalizar y al importar; la base
// garantiza lo que declarativamente puede (franja bien formada, ninguna franja en un día cerrado) y deja al validador lo
// demás (traslapes entre franjas, al menos un día conocido).
//
// Siete posiciones, lunes (0) a domingo (6):
//   null            → día desconocido (la fuente no dice nada de ese día)
//   []              → cerrado ese día (la fuente lo declara)
//   [[abre, cierra]] → intervalos en minutos desde las 00:00 de ese día; `cierra` puede pasar de 1440 si cruza la
//                      medianoche (22:00-02:00 = [1320, 1560]); [0, 1440] es el día completo.
//
// Representación relacional (weekday ISO: lunes = 1 … domingo = 7):
//   - un día desconocido no tiene fila en opening_hour_days; uno cerrado tiene fila con is_closed = true y sin franjas;
//   - cada intervalo es una franja del día en que abre: `opens_at`, `closes_at` (time) y `closes_next_day` si cruza la
//     medianoche. Cerrar justo a medianoche es 24:00 del mismo día (nunca 00:00 del siguiente): una sola forma canónica.
export type Intervalo = [abre: number, cierra: number];
export type Semana = (Intervalo[] | null)[];

const MIN_DIA = 1440;

/** Devuelve la semana si cumple el contrato; si no, lanza un error que dice qué día y por qué. */
export function validarSemana(x: unknown): Semana {
  if (!Array.isArray(x) || x.length !== 7) throw new Error("la semana debe tener 7 días (lunes a domingo)");
  x.forEach((dia, d) => {
    if (dia === null) return;
    if (!Array.isArray(dia)) throw new Error(`día ${d}: debe ser null (desconocido) o una lista de intervalos`);
    let anterior = -1;
    for (const iv of dia) {
      if (!Array.isArray(iv) || iv.length !== 2 || !iv.every(Number.isInteger)) throw new Error(`día ${d}: intervalo inválido (se esperaba [abre, cierra] en minutos enteros)`);
      const [abre, cierra] = iv as Intervalo;
      if (abre < 0 || abre >= MIN_DIA) throw new Error(`día ${d}: la apertura ${abre} está fuera de 0–1439`);
      if (cierra <= abre || cierra > abre + MIN_DIA) throw new Error(`día ${d}: el cierre ${cierra} debe ser posterior a la apertura y a menos de 24 h`);
      if (abre < anterior) throw new Error(`día ${d}: intervalos desordenados o traslapados`);
      anterior = cierra;
    }
  });
  // Lo que un intervalo nocturno invade del día siguiente no puede traslapar las franjas de ese día (el domingo invade el lunes).
  (x as Semana).forEach((dia, d) => {
    const sig = (x as Semana)[(d + 1) % 7];
    if (!dia || !sig) return;
    for (const [, cierra] of dia) {
      if (cierra <= MIN_DIA) continue;
      const primera = sig[0];
      if (primera && primera[0] < cierra - MIN_DIA) throw new Error(`día ${d}: el cierre ${cierra} invade el día siguiente y traslapa su primera franja`);
    }
  });
  if (x.every((d) => d === null)) throw new Error("la semana no tiene ningún día conocido: sin información no se guarda un horario");
  return x as Semana;
}

// ---------- Semana ↔ filas ----------

export type FilaDia = { weekday: number; is_closed: boolean };
export type FilaFranja = { weekday: number; opens_at: string; closes_at: string; closes_next_day: boolean };

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}:00`;
const minutos = (t: string) => {
  const m = /^(\d{2}):(\d{2})(?::00(?:\.0+)?)?$/.exec(t);
  if (!m) throw new Error(`hora «${t}» inválida (se esperaba HH:MM[:00])`);
  return Number(m[1]) * 60 + Number(m[2]);
};

/** Semana válida → filas de días y franjas. El orden de las franjas es el del día. */
export function semanaAFilas(semana: Semana): { dias: FilaDia[]; franjas: FilaFranja[] } {
  validarSemana(semana);
  const dias: FilaDia[] = [], franjas: FilaFranja[] = [];
  semana.forEach((dia, d) => {
    if (dia === null) return;
    dias.push({ weekday: d + 1, is_closed: dia.length === 0 });
    for (const [abre, cierra] of dia) {
      const siguiente = cierra > MIN_DIA;
      franjas.push({ weekday: d + 1, opens_at: hhmm(abre), closes_at: hhmm(siguiente ? cierra - MIN_DIA : cierra), closes_next_day: siguiente });
    }
  });
  return { dias, franjas };
}

/** Filas de días y franjas → semana. Es la inversa exacta de `semanaAFilas` (días sin fila = desconocidos). */
export function filasASemana(dias: FilaDia[], franjas: FilaFranja[]): Semana {
  const semana: Semana = Array.from({ length: 7 }, () => null);
  for (const { weekday, is_closed } of dias) {
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) throw new Error(`día ${weekday} fuera de 1–7`);
    if (semana[weekday - 1] !== null) throw new Error(`día ${weekday} repetido`);
    semana[weekday - 1] = [];
  }
  const porDia = franjas.map((f) => ({ ...f, abre: minutos(f.opens_at) })).sort((a, b) => a.weekday - b.weekday || a.abre - b.abre);
  for (const f of porDia) {
    const dia = semana[f.weekday - 1];
    if (!dia) throw new Error(`franja en el día ${f.weekday}, que no tiene fila de día`);
    dia.push([f.abre, minutos(f.closes_at) + (f.closes_next_day ? MIN_DIA : 0)]);
  }
  const incoherente = dias.find(({ weekday, is_closed }) => is_closed !== (semana[weekday - 1]!.length === 0));
  if (incoherente) throw new Error(`día ${incoherente.weekday}: is_closed no concuerda con sus franjas`);
  return validarSemana(semana);
}
