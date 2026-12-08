// Formatos es-MX compartidos (DESIGN, anexo): montos, fechas, horas, duraciones y distancias.

/** Pesos con separador de miles; centavos solo si los hay. */
export const pesos = (n: number) =>
  `$${n.toLocaleString("es-MX", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

const DIA = new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** «mar 8 dic» a partir de AAAA-MM-DD. */
export function dia(fecha: string) {
  const partes = Object.fromEntries(DIA.formatToParts(new Date(`${fecha}T00:00Z`)).map((p) => [p.type, p.value.replace(".", "")]));
  return `${partes.weekday} ${partes.day} ${partes.month}`;
}

const fechaEn = (formato: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("es-MX", { ...formato, timeZone: "UTC" });
  return (fecha: string) => f.format(new Date(`${fecha}T00:00Z`));
};

/** «miércoles, 9 de diciembre», para separar los días de un itinerario. */
export const diaLargo = fechaEn({ weekday: "long", day: "numeric", month: "long" });

const FECHA = fechaEn({ day: "numeric", month: "short", year: "numeric" });
/** «5 dic 2026». */
export const fechaCorta = (fecha: string) => FECHA(fecha).replace(".", "");

/** La fecha `dias` después de AAAA-MM-DD. */
export const diaDespues = (fecha: string, dias: number) => new Date(Date.parse(fecha) + dias * 864e5).toISOString().slice(0, 10);

/** Hora de reloj de un minuto del día; los de más de 1440 son del día siguiente. */
export const hora = (minuto: number) =>
  `${String(Math.floor(minuto / 60) % 24).padStart(2, "0")}:${String(minuto % 60).padStart(2, "0")}`;

/** «2 h 30 min». */
export const duracion = (minutos: number) =>
  [minutos >= 60 && `${Math.floor(minutos / 60)} h`, minutos % 60 && `${minutos % 60} min`].filter(Boolean).join(" ");

/** Redondeada a decenas de metros, o a décimas de kilómetro: no finge precisión. */
export function distancia(metros: number) {
  const m = Math.max(10, Math.round(metros / 10) * 10);
  return m < 1000 ? `${m} m` : `${(metros / 1000).toFixed(1)} km`;
}
