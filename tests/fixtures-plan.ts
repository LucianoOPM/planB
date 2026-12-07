// Fixtures sintéticos del evaluador de planes: lugares, plantillas y contextos inventados, nunca el catálogo real.
import type { Contexto, Experiencia, Ranura } from "@plan/dominio/experiencia";
import type { Lugar, PrecioObservado } from "@plan/dominio/lugar";
import type { Semana } from "@db/semana";

/** 2026-12-06 es domingo (posición 6 de la semana); el 7, lunes (0). */
export const DOMINGO = "2026-12-06";

const CATEGORIAS: Record<string, string> = {
  restaurante: "comida", mariscos: "comida", tacos_antojitos: "comida", cafeteria_neveria: "cafe_postres", bar: "vida_nocturna", antro: "vida_nocturna", billar: "entretenimiento",
  museo: "cultura", parque: "aire_libre", cine: "entretenimiento", boliche: "entretenimiento", biblioteca: "cultura",
  monumento: "patrimonio", centro_comercial: "compras", arcade: "entretenimiento",
};

let n = 0;
export const lugar = (subcategoria: string, o: Partial<Lugar> = {}): Lugar => ({
  ref: `denue:s${++n}`, catalogo: "principal", nombre: "Lugar sintético", categoria: CATEGORIAS[subcategoria] ?? "otra",
  subcategoria, estado: "recomendable", lat: 22.25, lon: -97.86, municipio: "038", etiqueta: null, horarios: [], precios: [], ...o,
});

export const precio = (o: Partial<PrecioObservado> = {}): PrecioObservado => ({
  fuente: "sic", consultado: "2026-12-05", tipo: "publicado", minCentavos: 8000, maxCentavos: 8000, moneda: "MXN",
  unidad: "persona", condicion: null, ...o,
});

/** Semana con todos los días desconocidos salvo los indicados (0 = lunes … 6 = domingo). */
export const semana = (dias: Record<number, [number, number][]>): Semana =>
  Array.from({ length: 7 }, (_, d) => dias[d] ?? null);
export const todosLosDias = (franjas: [number, number][]): Semana => Array.from({ length: 7 }, () => franjas);
export const horario = (s: Semana, fuente = "sic") => ({ fuente, consultado: "2026-12-05", semana: s });

/** Punto a `km` en línea recta hacia el norte del origen de los fixtures. */
export const alNorte = (km: number) => ({ lat: 22.25 + km / 111.195, lon: -97.86 });

export const hhmm = (h: number, m = 0) => h * 60 + m;

export const contexto = (o: Partial<Contexto> = {}): Contexto => ({
  inicio: { fecha: DOMINGO, minuto: hhmm(9) }, modo: "indicada", esFutura: false,
  origen: { tipo: "municipio", codigo: "038" }, personas: 2, menores: null, limiteCentavos: 60_000, maxMinutos: null,
  caminando: false, referencias: [], ...o,
});

/** Experiencia con una ranura obligatoria por actividad, que admite la subcategoría del lugar. */
export const experiencia = (...lugares: Lugar[]): Experiencia => ({
  plantilla: { id: "sintetica", ranuras: lugares.map((l, i): Ranura => ({ id: `r${i}`, obligatoria: true, subcategorias: [l.subcategoria!] })) },
  actividades: lugares.map((l, i) => ({ ranura: `r${i}`, lugar: l })),
});
