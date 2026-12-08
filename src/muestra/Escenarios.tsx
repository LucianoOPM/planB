// Las pantallas de resultados y detalle con planes **ficticios** (`./resultados`), para ver los estados que no salen con el
// catálogo. Solo en la muestra de desarrollo; los botones que consultan o navegan no hacen nada.
import type { ComponentProps } from "react";
import Detalle from "@components/Detalle";
import Resultados, { type AccionesDeResultados } from "@components/Resultados";
import { type Condiciones, type Consulta, type Estado, estadoInicial, type Plan } from "@lib/busqueda";
import { EJEMPLOS, FECHA, lugarFicticio, planFicticio } from "./resultados";

type Activa = NonNullable<Estado["activa"]>;

const nada = () => {};
const acciones: AccionesDeResultados = {
  abrir: nada, editar: nada, cambiar: nada, generarMas: nada, reintentar: nada, descartar: nada, nueva: nada, ampliar: nada, salirAhora: nada,
};
const base: Condiciones = {
  presupuesto: { pesos: 800, modalidad: "total" }, personas: 2, origen: { tipo: "gps", lat: 22.2455, lon: -97.86, radioKm: 5 },
  cuando: { modo: "indicada", fecha: FECHA, minuto: 17 * 60 },
};
const municipio: Condiciones = { ...base, origen: { tipo: "municipio", codigo: "038" } };

function caso(activa: Partial<Activa> = {}, resto: Partial<Estado> = {}) {
  return {
    ...estadoInicial(1), ...resto,
    activa: {
      condiciones: base, memoria: { semilla: "muestra", generacion: 1, experiencias: [], anclas: [] },
      experiencias: Object.values(EJEMPLOS), cortes: [], motivo: null, pocaVariedad: false, ...activa,
    },
  };
}
const dos = { experiencias: [EJEMPLOS.estimado, EJEMPLOS.desconocido] };

const RESULTADOS = {
  "Todos los estados económicos": caso(),
  "Con tanda añadida": caso({ cortes: [3] }),
  "Fecha sin hora": caso({ ...dos, condiciones: { ...base, cuando: { modo: "propuesta", fecha: FECHA } } }),
  "Cargando más": caso(dos, { tanda: { estado: "cargando", id: 1 } }),
  "Falló pedir más": caso(dos, { tanda: { estado: "fallida", causa: "red" } }),
  "Saturado": caso(dos, { tanda: { estado: "saturada" } }),
  "Hora que ya pasó": caso(dos, { tanda: { estado: "rechazada", motivo: "hora_expirada" } }),
  "Falló la búsqueda nueva": caso(dos, { pendiente: municipio, tanda: { estado: "fallida", causa: "sin_respuesta" } }),
  "Agotada": caso({ ...dos, motivo: "agotado" }),
  "Acotada": caso({ ...dos, motivo: "limite_de_busqueda" }),
  "Límite de memoria": caso({ ...dos, motivo: "limite_de_memoria" }),
  "Sin resultados con radio": caso({ experiencias: [], motivo: "agotado" }),
  "Sin resultados en municipio": caso({ experiencias: [], motivo: "agotado", condiciones: municipio }),
  "Sin resultados, acotada": caso({ experiencias: [], motivo: "limite_de_busqueda" }),
};

const semana = (desde: number, hasta: number) => Array.from({ length: 7 }, () => [[desde * 60, hasta * 60]] as [number, number][]);
const plaza = lugarFicticio("plaza", "Plaza de ejemplo", { catalogo: "osm", etiqueta: "OSM place=square", lat: 22.249 });
const conPlaza = (otro: Parameters<typeof lugarFicticio>) => planFicticio("paseo_y_comida", [plaza, lugarFicticio(...otro)]);
const actual = conPlaza(["restaurante", "Restaurante de ejemplo", { lat: 22.253 }]);
const lista = (alternativas: [Plan, boolean][], motivo: "agotado" | "limite_de_busqueda" | null = null): Consulta => ({
  estado: "lista", motivo, alternativas: alternativas.map(([plan, mismaActividad]) => ({ ...plan, mismaActividad })),
});
const opciones = lista([
  [conPlaza(["restaurante", "Fonda de ejemplo", {
    lat: 22.2501, horarios: [{ fuente: "sic", consultado: "2026-12-05", semana: semana(9, 19) }],
    precios: [{ fuente: "sic", consultado: "2026-12-05", tipo: "publicado", minCentavos: 10000, maxCentavos: 10000, moneda: "MXN", unidad: "persona", condicion: null }],
  }]), true],
  [conPlaza(["restaurante", "Otro restaurante de ejemplo con un nombre bastante largo para partirse en varias líneas", { lat: 22.256 }]), true],
  [conPlaza(["cafeteria_neveria", "Café de ejemplo", { lat: 22.2515 }]), false],
]);

const conDatos = (plan: Plan): Plan => ({
  ...plan,
  actividades: plan.actividades.map((a, i) => (i ? a : {
    ...a,
    lugar: {
      ...a.lugar, direccion: "Calle de Ejemplo 123, Col. Centro",
      contactos: [{ tipo: "phone", valor: "8330000000" }, { tipo: "website", valor: "https://ejemplo.invalid" }, { tipo: "instagram", valor: "instagram.com/ejemplo" }],
      fuentes: [{ id: "overture", consultado: "2026-12-05" }, { id: "denue", consultado: "2026-12-05" }],
    },
  })),
});
const museo = planFicticio("visita_cultural", [
  lugarFicticio("museo", "Museo de ejemplo", {
    horarios: [{ fuente: "sic", consultado: "2026-12-01", semana: [[], ...semana(10, 20).slice(1)] }],
    precios: ([["general", 9000], ["de 3 a 12 años", 4500]] as const).map(([condicion, centavos]) =>
      ({ fuente: "sic", consultado: "2026-12-01", tipo: "publicado" as const, minCentavos: centavos, maxCentavos: centavos, moneda: "MXN", unidad: "persona" as const, condicion })),
  }),
  lugarFicticio("cafeteria_neveria", "Cafetería de ejemplo"),
]);

type Vista = Pick<ComponentProps<typeof Detalle>, "plan" | "condiciones" | "consultas">;
const detalle = (plan: Plan, consulta?: Consulta, condiciones = base): Vista => ({ plan, condiciones, consultas: () => consulta });

const DETALLES: Record<string, Vista> = {
  "Detalle: lugar con datos": detalle(conDatos(museo)),
  "Detalle: municipio y medianoche": detalle(planFicticio("noche_fuera", [
    lugarFicticio("restaurante", "Restaurante de ejemplo"),
    lugarFicticio("bar", "Bar de ejemplo", { horarios: [{ fuente: "sic", consultado: "2026-12-05", semana: semana(20, 26) }] }),
  ], { inicio: { fecha: FECHA, minuto: 23 * 60 }, origen: { tipo: "municipio", codigo: "038" }, menores: 1 }), undefined,
  { ...municipio, cuando: { modo: "propuesta", fecha: FECHA }, menores: 1 }),
  "Alternativas: tres opciones": detalle(actual, opciones),
  "Alternativas: agotada": detalle(actual, lista([], "agotado")),
  "Alternativas: acotada": detalle(actual, lista([], "limite_de_busqueda")),
  "Alternativas: cargando": detalle(actual, { estado: "cargando", id: 1 }),
  "Alternativas: sin conexión": detalle(actual, { estado: "fallida", causa: "red" }),
  "Alternativas: saturación": detalle(actual, { estado: "saturada" }),
  "Alternativas: plan vencido": detalle(actual, { estado: "rechazada", motivo: "hora_expirada" }),
  "Alternativas: lugar fuera del catálogo": detalle(actual, { estado: "rechazada", motivo: "plan_no_disponible" }),
};

export const ESCENARIOS: Record<string, unknown> = { ...RESULTADOS, ...DETALLES };

export default function Escenario({ nombre }: { nombre: string }) {
  const vista = DETALLES[nombre];
  return vista
    ? <Detalle key={nombre} {...vista} consultar={nada} volver={nada} editar={nada} elegirOtro={nada} />
    : <Resultados key={nombre} estado={RESULTADOS[nombre as keyof typeof RESULTADOS]} acciones={acciones} />;
}
