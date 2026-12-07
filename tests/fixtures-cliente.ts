// Datos sintéticos del cliente: condiciones, planes y respuestas de las Actions. No son del catálogo.
import type { Condiciones, Plan, Tanda } from "@components/busqueda";

export const FECHA = "2026-12-12";

export const condiciones = (o: Partial<Condiciones> = {}): Condiciones => ({
  presupuesto: { pesos: 600, modalidad: "total" }, personas: 2, origen: { tipo: "municipio", codigo: "038" },
  cuando: { modo: "indicada", fecha: FECHA, minuto: 720 }, ...o,
});

/** Una visita cultural con dos paradas; `n` distingue sus lugares. */
export const plan = (n: number) => ({
  plantilla: "visita_cultural",
  inicio: { fecha: FECHA, minuto: 720 },
  actividades: [
    { ranura: "exposicion", lugar: { ref: `denue:${n}1` } },
    { ranura: "cafe", lugar: { ref: `denue:${n}2` } },
  ],
}) as unknown as Plan;

const referencias = (p: Plan) => ({ plantilla: p.plantilla, actividades: p.actividades.map((a) => ({ ranura: a.ranura, ref: a.lugar.ref })) });

/** La respuesta de `generar`; la memoria es la que daría el servidor tras mostrar `mostrados`. */
export const tanda = (planes: Plan[], o: Partial<Tanda> = {}, mostrados = planes): Tanda => ({
  tipo: "tanda", planes, motivo: null, pocaVariedad: false,
  memoria: {
    semilla: "semilla-del-servidor", generacion: 1,
    experiencias: mostrados.map(referencias), anclas: mostrados.map((p) => p.actividades[0]!.lugar.ref),
  },
  ...o,
});
