// Generación de planes (PlanServicio) con un repositorio falso inyectado y fixtures sintéticos: sin base de datos.
import { describe, expect, test } from "bun:test";
import { evaluar } from "@plan/dominio/evaluar";
import { crearContexto } from "@plan/dominio/experiencia";
import { haversineKm } from "@plan/dominio/geografia";
import type { Lugar } from "@plan/dominio/lugar";
import type { Filtro } from "@plan/repositorio";
import { PlanServicio, type PeticionPlanes } from "@plan/servicio";
import { PLANTILLAS } from "@config/plantillas";
import { DOMINGO, hhmm, lugar } from "./fixtures-plan";

/** 09:00 en Monterrey del domingo de los fixtures. */
const AHORA = new Date(`${DOMINGO}T15:00:00Z`);
const peticion = (o: Partial<PeticionPlanes> = {}): PeticionPlanes => ({
  presupuesto: { pesos: 1000, modalidad: "total" }, personas: 2, menores: null,
  cuando: { modo: "indicada", fecha: DOMINGO, minuto: hhmm(12) },
  origen: { tipo: "municipio", codigo: "038" }, maxMinutos: null, caminando: false, semilla: "s", ...o,
});

function preparar(...lugares: Lugar[]) {
  const pedidos: Filtro[] = [];
  const consultas = { intereses: 0 };
  const servicio = new PlanServicio({
    cargarCandidatos: async (f) => (pedidos.push(f), lugares),
    cargarIntereses: async () => (consultas.intereses++, new Map([["museo", ["arte_cultura"]], ["restaurante", ["comer"]]])),
  });
  return { servicio, pedidos, consultas };
}

async function tanda(lugares: Lugar[], o: Partial<PeticionPlanes> = {}) {
  const respuesta = await preparar(...lugares).servicio.generar(peticion(o), AHORA);
  if (respuesta.tipo !== "tanda") throw new Error(respuesta.tipo);
  return respuesta;
}

describe("consulta al catálogo", () => {
  test("una sola carga con las subcategorías de todas las plantillas, sin repetir", async () => {
    const { servicio, pedidos } = preparar();
    await servicio.generar(peticion(), AHORA);
    expect(pedidos).toHaveLength(1);
    const { subcategorias, contextuales, municipio } = pedidos[0]!;
    expect([...subcategorias].sort()).toEqual([
      "antro", "area_natural", "bar", "billar", "boliche", "cafeteria_neveria", "centro_comercial", "centro_cultural", "cine",
      "comida_rapida", "galeria", "heladeria", "malecon", "marina_muelle", "mariscos", "mercado", "monumento", "museo",
      "parque", "parque_diversiones", "playa", "plaza", "restaurante", "sitio_historico", "tacos_antojitos", "templo",
      "zona_arqueologica", "zoologico",
    ]);
    expect(contextuales).toEqual(["arcade"]);
    expect(municipio).toBe("038");
  });

  test("con origen preciso preselecciona una caja que contiene todo el radio", async () => {
    const { servicio, pedidos } = preparar();
    const origen = { tipo: "gps" as const, lat: 22.25, lon: -97.86, radioKm: 3 };
    await servicio.generar(peticion({ origen }), AHORA);
    const { caja, municipio } = pedidos[0]!;
    expect(municipio).toBeUndefined();
    // Los cuatro bordes quedan a 3 km o más, y no mucho más.
    for (const borde of [
      { lat: caja!.norte, lon: origen.lon }, { lat: caja!.sur, lon: origen.lon },
      { lat: origen.lat, lon: caja!.este }, { lat: origen.lat, lon: caja!.oeste },
    ]) {
      expect(haversineKm(origen, borde)).toBeGreaterThanOrEqual(3);
      expect(haversineKm(origen, borde)).toBeLessThan(3.1);
    }
  });

  test.each([
    ["una ubicación fuera de la zona", { tipo: "gps" as const, lat: 19.43, lon: -99.13 }],
    ["un punto fuera de la zona", { tipo: "punto" as const, lat: 19.43, lon: -99.13 }],
    ["un municipio que no está cubierto", { tipo: "municipio" as const, codigo: "999" }],
  ])("con %s responde fuera de cobertura sin consultar la base", async (_, origen) => {
    const { servicio, pedidos, consultas } = preparar();
    expect(await servicio.generar(peticion({ origen, intereses: ["comer"] }), AHORA)).toEqual({ tipo: "fuera_de_cobertura" });
    expect([pedidos.length, consultas.intereses]).toEqual([0, 0]);
  });

  test("los intereses solo se consultan si se piden", async () => {
    const sin = preparar();
    await sin.servicio.generar(peticion(), AHORA);
    expect(sin.consultas.intereses).toBe(0);
    const con = preparar();
    await con.servicio.generar(peticion({ intereses: ["comer"] }), AHORA);
    expect(con.consultas.intereses).toBe(1);
  });
});

describe("tanda", () => {
  const museo = lugar("museo");
  const cafe = lugar("cafeteria_neveria");
  const restaurante = lugar("restaurante");

  test("cada plan lleva la evaluación de F3 sobre el itinerario completo", async () => {
    const t = await tanda([museo, cafe, restaurante]);
    expect(t.planes).toHaveLength(3);
    const contexto = crearContexto({ ...peticion(), cuando: { modo: "indicada", fecha: DOMINGO, minuto: hhmm(12) } }, AHORA);
    for (const plan of t.planes) {
      const plantilla = PLANTILLAS.find((p) => p.id === plan.plantilla)!;
      expect(plan.evaluacion).toEqual(evaluar({ plantilla, actividades: plan.actividades }, contexto));
      expect(plan.evaluacion.valida).toBe(true);
    }
  });

  test("los intereses ordenan por la clasificación del catálogo", async () => {
    const t = await tanda([cafe, restaurante, museo], { intereses: ["arte_cultura"] });
    expect(t.planes[0]!.plantilla).toBe("visita_cultural");
  });

  test("devuelve la semilla usada, o crea una", async () => {
    expect((await tanda([museo])).semilla).toBe("s");
    const una = await tanda([museo], { semilla: undefined });
    expect(una.semilla).toBeString();
    expect(una.semilla).not.toBe((await tanda([museo], { semilla: undefined })).semilla);
  });

  test("la hora de la plantilla se aplica solo sin hora indicada", async () => {
    const propuesta = await tanda([museo], { cuando: { modo: "propuesta", fecha: "2026-12-12" } });
    expect(propuesta.planes[0]!.inicio).toEqual({ fecha: "2026-12-12", minuto: hhmm(11) });
    const indicada = await tanda([cafe], { cuando: { modo: "indicada", fecha: DOMINGO, minuto: hhmm(23, 30) } });
    expect(indicada.planes[0]!.inicio).toEqual({ fecha: DOMINGO, minuto: hhmm(23, 30) });
  });
});
