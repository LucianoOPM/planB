// Escenarios compartidos por los análisis de calibración de F4 (solo lectura sobre el catálogo real).
import { crearDbLectura } from "@db/lectura";
import type { PlanGenerado } from "@plan/dominio/generar";
import { CatalogoRepositorio } from "@plan/repositorio";
import { PlanServicio, type PeticionPlanes } from "@plan/servicio";

export const db = crearDbLectura();
export const repositorio = new CatalogoRepositorio(db);
export const servicio = new PlanServicio(repositorio);
export const AHORA = new Date("2026-12-06T18:00:00Z");
export const FECHA = "2026-12-12";

/** Sin puntos de referencia por `ref`: estos escenarios también evalúan el origen en el dominio, sin el servicio. */
type Origen = Exclude<PeticionPlanes["origen"], { tipo: "punto" }>;

export const ORIGENES: [string, Origen][] = [
  ["Tampico", { tipo: "municipio", codigo: "038" }],
  ["Madero", { tipo: "municipio", codigo: "009" }],
  ["Altamira", { tipo: "municipio", codigo: "003" }],
  ["Plaza de Armas", { tipo: "gps", lat: 22.2157, lon: -97.8578 }],
  ["Playa Miramar", { tipo: "gps", lat: 22.2898, lon: -97.8004 }],
  ["Centro de Altamira", { tipo: "gps", lat: 22.3915, lon: -97.9367 }],
];

export const peticion = (origen: Origen, o: Partial<Omit<PeticionPlanes, "origen">> = {}, minuto = 720): PeticionPlanes & { origen: Origen } => ({
  presupuesto: { pesos: 1000, modalidad: "total" }, personas: 2, menores: null, cuando: { modo: "indicada", fecha: FECHA, minuto },
  origen, maxMinutos: null, caminando: false, semilla: "demo", ...o,
});

export async function tanda(p: PeticionPlanes, s: PlanServicio = servicio) {
  const r = await s.generar(p, AHORA);
  if (r.tipo !== "tanda") throw new Error(r.tipo);
  return r;
}

export const nombrar = (p: PlanGenerado) =>
  p.actividades.map((a) => `${a.lugar.nombre} [${a.lugar.subcategoria}${a.lugar.catalogo === "osm" ? ", OSM" : ""}]`).join(" → ");
export const hora = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const pct = (n: number, de: number) => `${n} de ${de} (${de ? Math.round((100 * n) / de) : 0} %)`;
