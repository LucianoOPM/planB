// Fixtures de resultados: lugares, precios, horarios y referencias **ficticios**, pasados por el evaluador y el contrato
// reales. Cubren lo que hoy no sale con el catálogo. Solo los usan las pruebas y la muestra de desarrollo (`/muestra`):
// ninguna referencia de aquí está activa en la aplicación.
import type { ReferenciaEconomica } from "@config/referencias-economicas";
import { planPublico } from "@contratos/generar";
import type { Semana } from "@db/semana";
import type { Plan } from "@lib/busqueda";
import { evaluar } from "@plan/dominio/evaluar";
import type { Contexto, Ranura } from "@plan/dominio/experiencia";
import type { Lugar, PrecioObservado } from "@plan/dominio/lugar";

/** 2026-12-08 es martes. */
export const FECHA = "2026-12-08";

const CATEGORIAS: Record<string, string> = {
  restaurante: "comida", tacos_antojitos: "comida", cafeteria_neveria: "cafe_postres", bar: "vida_nocturna",
  museo: "cultura", parque: "aire_libre", cine: "entretenimiento", plaza: "aire_libre",
};

let n = 0;
export const lugarFicticio = (subcategoria: string, nombre: string, o: Partial<Lugar> = {}): Lugar => ({
  ref: `denue:f${++n}`, catalogo: "principal", nombre, categoria: CATEGORIAS[subcategoria]!, subcategoria,
  estado: "recomendable", lat: 22.25, lon: -97.86, municipio: "038", etiqueta: null, horarios: [], precios: [], ...o,
});

const publicado = (pesos: number, o: Partial<PrecioObservado> = {}): PrecioObservado => ({
  fuente: "sic", consultado: "2026-12-05", tipo: "publicado", minCentavos: pesos * 100, maxCentavos: pesos * 100,
  moneda: "MXN", unidad: "persona", condicion: null, ...o,
});

const referencia = (subcategoria: string, concepto: string, min: number, max: number): ReferenciaEconomica => ({
  categoria: CATEGORIAS[subcategoria]!, subcategoria, concepto, canal: "presencial", unidad: "persona",
  moneda: "MXN", minCents: min * 100, maxCents: max * 100, muestras: 5, estado: "validada", evidencia: "ficticia",
});
const REFERENCIAS = [
  referencia("restaurante", "comida y bebida", 150, 210),
  referencia("bar", "dos bebidas", 150, 265),
];

const abierto = (desde: number, hasta: number): Lugar["horarios"] =>
  [{ fuente: "sic", consultado: "2026-12-05", semana: Array.from({ length: 7 }, () => [[desde * 60, hasta * 60]]) as Semana }];

export const contextoFicticio = (o: Partial<Contexto> = {}): Contexto => ({
  inicio: { fecha: FECHA, minuto: 17 * 60 }, modo: "indicada", esFutura: false,
  origen: { tipo: "gps", lat: 22.2455, lon: -97.86, radioKm: 5 }, personas: 2, menores: null, limiteCentavos: 80_000,
  maxMinutos: null, caminando: false, referencias: REFERENCIAS, ...o,
});

/** Un plan tal como lo devolvería la Action: evaluado y traducido por el contrato real. */
export function planFicticio(plantilla: string, lugares: Lugar[], o: Partial<Contexto> = {}): Plan {
  const contexto = contextoFicticio(o);
  const ranuras = lugares.map((l, i): Ranura => ({ id: `r${i}`, obligatoria: true, subcategorias: [l.subcategoria!] }));
  const actividades = lugares.map((lugar, i) => ({ ranura: `r${i}`, lugar }));
  const evaluacion = evaluar({ plantilla: { id: plantilla, ranuras }, actividades }, contexto);
  return planPublico({ plantilla, inicio: contexto.inicio, actividades, evaluacion, ancla: lugares[0]!.ref }, new Map(
    lugares.map((l) => [l.ref, { direccion: null, contactos: [], fuentes: [{ id: l.catalogo === "osm" ? "osm" : "denue", consultado: "2026-12-05" }] }]),
  ));
}

/** Un ejemplo por cada cosa que puede afirmarse del costo, más horarios, adultos y medianoche. */
export const EJEMPLOS = {
  publicado: planFicticio("visita_cultural", [lugarFicticio("museo", "Museo de ejemplo", { precios: [publicado(90)], horarios: abierto(10, 20) })]),
  estimado: planFicticio("salir_a_comer", [lugarFicticio("restaurante", "Restaurante de ejemplo")]),
  puedePasar: planFicticio("noche_fuera", [lugarFicticio("restaurante", "Restaurante de ejemplo"), lugarFicticio("bar", "Bar de ejemplo")], {
    inicio: { fecha: FECHA, minuto: 22 * 60 }, menores: 1,
  }),
  gratis: planFicticio("paseo_aire_libre", [lugarFicticio("parque", "Parque de ejemplo", { precios: [publicado(0)] })]),
  sinCosto: planFicticio("paseo_aire_libre", [lugarFicticio("plaza", "Plaza de ejemplo", { catalogo: "osm", etiqueta: "OSM place=square" })]),
  publicadoYSinCosto: planFicticio("recorrido_ciudad", [
    lugarFicticio("museo", "Museo de ejemplo", { catalogo: "osm", precios: [publicado(90)] }),
    lugarFicticio("plaza", "Plaza de ejemplo", { catalogo: "osm", etiqueta: "OSM place=square" }),
  ]),
  parcial: planFicticio("salida_diversion", [
    lugarFicticio("cine", "Cine de ejemplo", { precios: [publicado(70)] }),
    lugarFicticio("tacos_antojitos", "Tacos de ejemplo"),
  ]),
  desconocido: planFicticio("cafe_y_dulce", [lugarFicticio("cafeteria_neveria", "Cafetería de ejemplo con un nombre bastante largo para partirse", { horarios: abierto(9, 18) })]),
};
