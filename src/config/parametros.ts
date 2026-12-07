// Parámetros del evaluador de planes. Son hipótesis aprobadas como valores PROVISIONALES del MVP (2026-12-06), no
// requisitos: se calibran con pruebas y mediciones (PRODUCTO §5). Horas en minutos desde las 00:00 (America/Monterrey).

export type NivelFranja = "preferente" | "admisible" | "poco_razonable";
type Niveles = Record<"manana" | "tarde" | "noche" | "madrugada", NivelFranja>;

const P = "preferente", A = "admisible", X = "poco_razonable";
const niveles = (manana: NivelFranja, tarde: NivelFranja, noche: NivelFranja, madrugada: NivelFranja): Niveles => ({ manana, tarde, noche, madrugada });

const dura = (min: number, tipica: number, subcategorias: string[]) =>
  Object.fromEntries(subcategorias.map((s) => [s, { min, tipica }]));

export const PARAMETROS = {
  radioKmPredeterminado: 3,
  /** Tope para consultar alternativas de un plan ya empezado, aunque su final estimado sea posterior. */
  vigenciaMaximaMin: 12 * 60,
  /** Distancia máxima en línea recta entre actividades consecutivas. */
  distanciaMaximaKm: 3,
  distanciaMaximaCaminandoKm: 1,
  /** Margen de traslado según la distancia en línea recta: la primera banda cuyo tope la contiene. */
  reservas: [[0.5, 5], [1.5, 10], [3, 15], [5, 20], [Infinity, 30]] as [hastaKm: number, minutos: number][],
  esperaMaximaMin: 20,
  /** `cierre_proximo`: la actividad termina a esta distancia o menos del cierre publicado. */
  cierreProximoMin: 15,
  /** Inicio de cada franja; antes de `manana` es madrugada. */
  franjas: { manana: 6 * 60, tarde: 12 * 60, noche: 19 * 60 },
  nivelesPorCategoria: {
    comida: niveles(A, P, P, X),
    cafe_postres: niveles(P, P, A, X),
    vida_nocturna: niveles(X, A, P, A),
    cultura: niveles(P, P, X, X),
    entretenimiento: niveles(A, P, P, X),
    aire_libre: niveles(P, P, A, X),
    patrimonio: niveles(P, P, A, X),
    compras: niveles(A, P, A, X),
  } as Record<string, Niveles>,
  /** Duración mínima razonable y típica por subcategoría. Mínima menor que típica = actividad que se puede acortar. */
  duraciones: {
    ...dura(45, 75, ["restaurante", "mariscos", "tacos_antojitos", "comida_rapida"]),
    ...dura(20, 45, ["cafeteria_neveria", "heladeria"]),
    ...dura(45, 90, ["bar"]),
    ...dura(90, 150, ["antro"]),
    ...dura(45, 90, ["museo", "galeria", "centro_cultural"]),
    ...dura(30, 60, ["parque", "plaza", "malecon", "area_natural", "marina_muelle"]),
    ...dura(60, 120, ["playa"]),
    ...dura(20, 45, ["monumento", "sitio_historico", "zona_arqueologica", "templo"]),
    ...dura(30, 60, ["centro_comercial", "mercado"]),
    ...dura(150, 150, ["cine"]),
    ...dura(60, 90, ["boliche", "billar"]),
    ...dura(30, 60, ["arcade"]),
    ...dura(90, 180, ["parque_diversiones", "zoologico"]),
  } as Record<string, { min: number; tipica: number }>,
  /**
   * Condiciones de precio reconocidas (texto exacto) y las edades que cubren. Un texto que no esté aquí no se interpreta.
   * `niño` no declara edades: 0 a 12 es una convención provisional.
   */
  condiciones: {
    "general": [0, Infinity],
    "mayor de 12 años": [13, Infinity],
    "de 3 a 12 años": [3, 12],
    "menor de 3 años": [0, 2],
    "niño": [0, 12],
  } as Record<string, [desde: number, hasta: number]>,
  orientadasAAdultos: ["bar", "antro"],
  /** Política provisional hasta la revisión legal de los catálogos (PRODUCTO §3.4). */
  mezclarCatalogos: false,
  /** Una opcional que no añade un interés entra solo a esta distancia o menos y en esta proporción de las experiencias. Valores iniciales. */
  opcionales: { cercaKm: 0.5, probabilidad: 0.5 },
  /** Salidas en las que el orden nocturno actúa: desde `desde` hasta antes de `hasta`. */
  ordenNocturno: { desde: 19 * 60, hasta: 6 * 60 },
  /** Topes de la búsqueda, aprobados con las mediciones de docs/CALIBRACION-F4.md. */
  topes: {
    planesPorTanda: 3,
    /** Alternativas que se ofrecen para una parada. */
    alternativas: 3,
    /** Candidatos que se prueban en una ranura obligatoria distinta del ancla. */
    candidatosPorRanura: 20,
    candidatosPorOpcional: 5,
    /** Llamadas a `evaluar` por generación. */
    evaluaciones: 2000,
    /** Evaluaciones seguidas de una plantilla antes de pasar a la siguiente, para que una que falla no gaste todo. */
    evaluacionesPorTurno: 200,
    /** Límites de la memoria de «Generar más». */
    experienciasEnMemoria: 60,
    generaciones: 20,
  },
};

export type Parametros = typeof PARAMETROS;
