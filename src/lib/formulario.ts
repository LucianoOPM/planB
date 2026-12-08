// El borrador del formulario (PRODUCTO §2.1), sin React: cómo se vuelve una solicitud y qué se avisa junto a cada campo.
// Las reglas de negocio las decide el servidor; aquí solo lo necesario para poder armar la solicitud, con sus límites.
import { INTERESES, LIMITES } from "@config/entrada";
import { PARAMETROS } from "@config/parametros";
import type { Condiciones } from "./busqueda";
import type { Ubicacion } from "./ubicacion";

export type Interes = (typeof INTERESES)[number];

export const ETIQUETA_INTERES: Record<Interes, string> = {
  comer: "Comer", conocer_ciudad: "Conocer la ciudad", divertirse: "Divertirse", relajarse: "Relajarse",
  arte_cultura: "Arte y cultura", noche: "Salir de noche", aire_libre: "Aire libre", compras: "Compras",
};

export type Borrador = {
  /** Como se escribió: vacío no es $0. */
  presupuesto: string;
  modalidad: "total" | "persona";
  personas: number;
  /** Vacío es «Sorpréndeme». */
  intereses: Interes[];
  cuando: "hoy_ahora" | "indicada" | "propuesta";
  fecha: string;
  hora: string;
  /** Minutos de una opción rápida, `null` sin especificar, u «otra». */
  tiempo: number | null | "otra";
  horas: string;
  minutos: string;
  menores: "sin" | "no" | "si";
  cuantosMenores: number;
  radioKm: (typeof LIMITES.radiosKm)[number];
  caminando: boolean;
};

export const BORRADOR_INICIAL: Borrador = {
  presupuesto: "", modalidad: "total", personas: 1, intereses: [], cuando: "hoy_ahora", fecha: "", hora: "",
  tiempo: null, horas: "", minutos: "", menores: "sin", cuantosMenores: 1,
  radioKm: PARAMETROS.radioKmPredeterminado as Borrador["radioKm"], caminando: false,
};

export type Errores = Partial<Record<"presupuesto" | "menores" | "fecha" | "hora" | "tiempo" | "general", string>>;

const pesos = (n: number) => `$${n.toLocaleString("es-MX", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

/** Pesos enteros, con o sin separadores de miles; `null` si no lo es. */
export function leerPesos(texto: string): number | null {
  const limpio = texto.replace(/[\s,$]/g, "");
  return /^\d+$/.test(limpio) ? Number(limpio) : null;
}

export function avisoPresupuesto(texto: string): string | undefined {
  if (!texto.trim()) return "Escribe un monto o toca «Busco algo sin gastar».";
  const n = leerPesos(texto);
  if (n === null) return "Escribe pesos enteros, sin centavos.";
  if (n > LIMITES.pesos) return `El máximo es ${pesos(LIMITES.pesos)}.`;
}

export const avisoMenores = ({ menores, cuantosMenores, personas }: Borrador) =>
  menores === "si" && cuantosMenores > personas
    ? `Hay ${cuantosMenores} menores y solo ${personas} ${personas === 1 ? "persona" : "personas"}.`
    : undefined;

function leerTiempo({ tiempo, horas, minutos }: Borrador): { valor: number | null } | { aviso: string } {
  if (tiempo !== "otra") return { valor: tiempo };
  if (![horas, minutos].every((x) => /^\d*$/.test(x.trim()))) return { aviso: "Escribe horas y minutos en números enteros." };
  const total = Number(horas) * 60 + Number(minutos);
  if (!total) return { aviso: "Escribe cuánto tiempo tienen." };
  if (total > LIMITES.maxMinutos) return { aviso: `El máximo son ${LIMITES.maxMinutos / 60} horas.` };
  return { valor: total };
}

function origen(u: Ubicacion, radioKm: Borrador["radioKm"]): Condiciones["origen"] {
  if (u.tipo === "gps") return { tipo: "gps", lat: u.lat, lon: u.lon, radioKm };
  if (u.tipo === "punto") return { tipo: "punto", ref: u.ref, radioKm };
  return { tipo: "municipio", codigo: u.codigo };
}

function cuando({ cuando: modo, fecha, hora }: Borrador): Condiciones["cuando"] {
  if (modo === "hoy_ahora") return { modo };
  if (modo === "propuesta") return { modo, fecha };
  const [h, m] = hora.split(":").map(Number);
  return { modo, fecha, minuto: h! * 60 + m! };
}

export function componer(b: Borrador, ubicacion: Ubicacion): { condiciones?: Condiciones; errores: Errores } {
  const tiempo = leerTiempo(b);
  const errores: Errores = Object.fromEntries(Object.entries({
    presupuesto: avisoPresupuesto(b.presupuesto),
    menores: avisoMenores(b),
    fecha: b.cuando !== "hoy_ahora" && !b.fecha ? "Elige un día." : undefined,
    hora: b.cuando === "indicada" && !b.hora ? "Elige una hora." : undefined,
    tiempo: "aviso" in tiempo ? tiempo.aviso : undefined,
  }).filter(([, aviso]) => aviso));
  if (Object.keys(errores).length || "aviso" in tiempo) return { errores };
  return {
    errores,
    condiciones: {
      presupuesto: { pesos: leerPesos(b.presupuesto)!, modalidad: b.modalidad },
      personas: b.personas,
      menores: b.menores === "sin" ? null : b.menores === "no" ? 0 : b.cuantosMenores,
      origen: origen(ubicacion, b.radioKm),
      cuando: cuando(b),
      maxMinutos: tiempo.valor,
      caminando: b.caminando,
      intereses: b.intereses,
    },
  };
}

/** Lo que significa el monto en la otra modalidad; nada con una sola persona. */
export function equivalencia(presupuesto: string, modalidad: Borrador["modalidad"], personas: number): string {
  const n = leerPesos(presupuesto);
  if (n === null || personas === 1) return "";
  if (modalidad === "persona") return `${pesos(n * personas)} en total`;
  return `${Number.isInteger((n * 100) / personas) ? "" : "≈ "}${pesos(n / personas)} c/u`;
}

const DIA = new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** «mar 8 dic» a partir de AAAA-MM-DD. */
function dia(fecha: string) {
  const partes = Object.fromEntries(DIA.formatToParts(new Date(`${fecha}T00:00Z`)).map((p) => [p.type, p.value.replace(".", "")]));
  return `${partes.weekday} ${partes.day} ${partes.month}`;
}

/** La línea bajo «Más opciones»: lo que está puesto aunque no se vea. */
export function resumenOpciones(b: Borrador, ubicacion: Ubicacion | null): string {
  const momento = b.cuando === "hoy_ahora" || !b.fecha
    ? (b.cuando === "hoy_ahora" ? "hoy, desde ahora" : "falta el día")
    : `${dia(b.fecha)}${b.cuando === "indicada" && b.hora ? `, ${b.hora}` : ""}`;
  const tiempo = leerTiempo(b);
  const maximo = "valor" in tiempo ? tiempo.valor : null;
  const texto = [
    momento,
    maximo && `máx. ${[maximo >= 60 && `${Math.floor(maximo / 60)} h`, maximo % 60 && `${maximo % 60} min`].filter(Boolean).join(" ")}`,
    b.menores === "si" && `${b.cuantosMenores} ${b.cuantosMenores === 1 ? "menor" : "menores"}`,
    ubicacion && ubicacion.tipo !== "municipio" && `hasta ${b.radioKm} km`,
    b.caminando && "caminando",
  ].filter(Boolean).join(" · ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

type Issue = { path?: (string | number)[] };

/** Los rechazos de la Action, asignados por ruta (ARQUITECTURA §5.1), nunca por el texto de Zod. */
export function erroresDelServidor(issues: unknown[]): Errores {
  const errores: Errores = {};
  for (const issue of issues) {
    const [campo, parte] = (issue as Issue | null)?.path ?? [];
    if (campo === "presupuesto") errores.presupuesto = `Revisa el monto: hasta ${pesos(LIMITES.pesos)}.`;
    else if (campo === "menores") errores.menores = "No pueden ser más que las personas.";
    else if (campo === "cuando" && parte === "fecha") errores.fecha = `Puedes buscar hasta ${LIMITES.horizonteDias} días adelante.`;
    else if (campo === "cuando") errores.fecha = "Revisa la fecha y la hora.";
    else if (campo === "maxMinutos") errores.tiempo = `El máximo son ${LIMITES.maxMinutos / 60} horas.`;
    else if (campo === "origen") errores.general = "Vuelve a elegir desde dónde salen.";
  }
  return Object.keys(errores).length ? errores : { general: "No pudimos revisar tu búsqueda. Revisa los datos." };
}
