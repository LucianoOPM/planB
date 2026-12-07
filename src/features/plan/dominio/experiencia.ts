// Contrato del evaluador de planes y contexto de la solicitud. Todo es serializable: el dominio no usa objetos Date; las
// horas son minutos desde las 00:00 locales de `inicio.fecha` (1470 = 00:30 del día siguiente).
import { PARAMETROS, type NivelFranja, type Parametros } from "@config/parametros";
import type { ReferenciaEconomica } from "@config/referencias-economicas";
import type { Catalogo, Lugar, PrecioObservado } from "./lugar";

export type Ranura = {
  id: string;
  obligatoria: boolean;
  /** Entran sus lugares recomendables. */
  subcategorias: string[];
  /** Entran además sus lugares contextuales. */
  contextuales?: string[];
  catalogos?: Catalogo[];
};
export type Experiencia = {
  plantilla: { id: string; ranuras: Ranura[] };
  /** En orden de itinerario. */
  actividades: { ranura: string; lugar: Lugar }[];
};

export type Origen =
  | { tipo: "gps" | "punto"; lat: number; lon: number; radioKm: number }
  | { tipo: "municipio"; codigo: string };

export type Modo = "hoy_ahora" | "indicada" | "propuesta";

export type Contexto = {
  inicio: { fecha: string; minuto: number };
  modo: Modo;
  esFutura: boolean;
  origen: Origen;
  personas: number;
  /** null = composición no especificada. */
  menores: number | null;
  limiteCentavos: number;
  maxMinutos: number | null;
  caminando: boolean;
  /** Ya filtradas por entorno (`referenciasUsables`). */
  referencias: ReferenciaEconomica[];
};

const GRAVEDADES = {
  incompatible: [
    "experiencia_vacia", "ranura_obligatoria_ausente", "ranura_repetida", "ranura_inexistente", "lugar_no_elegible",
    "lugar_repetido", "consumo_redundante", "catalogos_mezclados", "sin_coordenadas", "sin_duracion", "fuera_de_radio",
    "fuera_de_municipio", "distancia_excesiva", "horario_incompatible", "franja_poco_razonable", "tiempo_excedido",
    "presupuesto_excedido", "sin_gratuidad",
  ],
  incierto: ["costo_desconocido", "posible_exceso", "horario_desconocido", "horario_discrepante"],
  advertencia: ["cierre_proximo", "duracion_reducida", "precio_discrepante", "orientado_a_adultos", "adultos_con_menores"],
  info: ["espera", "horario_habitual", "sin_costo_previsto", "transporte_excluido", "llegar_puede_costar", "traslado_inicial_no_incluido"],
} as const;

export type Gravedad = keyof typeof GRAVEDADES;
export type Codigo = (typeof GRAVEDADES)[Gravedad][number];

/** `tramo: i` es el que llega a la actividad i (0 = desde el origen). Sin índices, afecta a toda la experiencia. */
export type Hallazgo = { codigo: Codigo; gravedad: Gravedad; actividad?: number; tramo?: number; ranura?: string };

export function hallazgo(codigo: Codigo, donde: Pick<Hallazgo, "actividad" | "tramo" | "ranura"> = {}): Hallazgo {
  const gravedad = (Object.keys(GRAVEDADES) as Gravedad[]).find((g) => (GRAVEDADES[g] as readonly string[]).includes(codigo))!;
  return { codigo, gravedad, ...donde };
}

export type Costo = {
  estado: "publicado" | "estimado" | "gratuito_confirmado" | "sin_costo_previsto" | "desconocido";
  minCentavos: number;
  /** null = sin tope conocido. */
  maxCentavos: number | null;
  /** Observaciones del lugar, tal como se publicaron. */
  tarifas: PrecioObservado[];
  /** Referencia por subcategoría que aportó al monto (por persona); null si el costo no la usa. */
  referencia: null | { concepto: string; canal: "presencial"; unidad: "persona"; minCentavos: number; maxCentavos: number };
};

export type Tiempo = {
  trasladoMin: number;
  llegadaMin: number;
  esperaMin: number;
  inicioMin: number;
  duracionMin: number;
  finMin: number;
  reducidaPor: null | "cierre" | "tiempo_maximo";
  cierraMin: number | null;
  franja: NivelFranja;
  horario: "compatible" | "desconocido" | "incompatible";
};

export type ActividadEvaluada = {
  ranura: string;
  ref: string;
  /** Línea recta del tramo de llegada; null sin origen preciso o sin coordenadas. */
  distanciaM: number | null;
  /** null si un fallo anterior o propio impide calcular el itinerario. */
  tiempo: Tiempo | null;
  costo: Costo;
};

export type Evaluacion = {
  valida: boolean;
  actividades: ActividadEvaluada[];
  total: { minutos: number | null; minCentavos: number; maxCentavos: number | null; economia: "compatible" | "incierto" | "incompatible" };
  hallazgos: Hallazgo[];
};

export type Solicitud = {
  presupuesto: { pesos: number; modalidad: "total" | "persona" };
  personas: number;
  menores: number | null;
  /** `propuesta`: fecha futura sin hora; el minuto lo propone quien genera. */
  cuando: { modo: "hoy_ahora" } | { modo: "indicada" | "propuesta"; fecha: string; minuto: number };
  origen: { tipo: "gps" | "punto"; lat: number; lon: number; radioKm?: number } | { tipo: "municipio"; codigo: string };
  maxMinutos: number | null;
  caminando: boolean;
};

const FORMATO_LOCAL = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Monterrey", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/** Fecha y minuto de un instante en America/Monterrey. */
export function horaLocal(instante: Date) {
  const p = Object.fromEntries(FORMATO_LOCAL.formatToParts(instante).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, minuto: Number(p.hour) * 60 + Number(p.minute) };
}

const entero = (n: number, desde: number) => Number.isSafeInteger(n) && n >= desde;

/**
 * Normaliza la solicitud con el reloj del servidor. Lanza ante datos imposibles (es un contrato de programación); la
 * validación de lo que envía el usuario, con sus mensajes y límites, es del contrato del servidor (F5).
 */
export function crearContexto(s: Solicitud, ahora: Date, referencias: ReferenciaEconomica[] = [], parametros: Parametros = PARAMETROS): Contexto {
  const { pesos, modalidad } = s.presupuesto;
  const limiteCentavos = pesos * 100 * (modalidad === "persona" ? s.personas : 1);
  if (!entero(pesos, 0) || !entero(s.personas, 1) || !entero(limiteCentavos, 0)) throw new Error("presupuesto o personas inválidos");
  if (s.menores !== null && (!entero(s.menores, 0) || s.menores > s.personas)) throw new Error("cantidad de menores inválida");
  const hoy = horaLocal(ahora);
  const inicio = s.cuando.modo === "hoy_ahora" ? hoy : { fecha: s.cuando.fecha, minuto: s.cuando.minuto };
  return {
    inicio,
    modo: s.cuando.modo,
    esFutura: inicio.fecha > hoy.fecha,
    origen: s.origen.tipo === "municipio" ? s.origen : { ...s.origen, radioKm: s.origen.radioKm ?? parametros.radioKmPredeterminado },
    personas: s.personas,
    menores: s.menores,
    limiteCentavos,
    maxMinutos: s.maxMinutos,
    caminando: s.caminando,
    referencias,
  };
}
