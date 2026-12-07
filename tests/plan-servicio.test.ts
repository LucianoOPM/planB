// Generación de planes (PlanServicio) con un repositorio falso inyectado y fixtures sintéticos: sin base de datos.
import { describe, expect, test } from "bun:test";
import { evaluar } from "@plan/dominio/evaluar";
import { crearContexto, type Solicitud } from "@plan/dominio/experiencia";
import { haversineKm } from "@plan/dominio/geografia";
import type { Lugar } from "@plan/dominio/lugar";
import type { Filtro } from "@plan/repositorio";
import { PlanServicio } from "@plan/servicio";
import { VISITA_CULTURAL } from "@config/plantillas";
import { DOMINGO, alNorte, hhmm, lugar } from "./fixtures-plan";

/** 09:00 en Monterrey del domingo de los fixtures. */
const AHORA = new Date(`${DOMINGO}T15:00:00Z`);
const solicitud = (o: Partial<Solicitud> = {}): Solicitud => ({
  presupuesto: { pesos: 1000, modalidad: "total" }, personas: 2, menores: null,
  cuando: { modo: "indicada", fecha: DOMINGO, minuto: hhmm(12) },
  origen: { tipo: "municipio", codigo: "038" }, maxMinutos: null, caminando: false, ...o,
});

function preparar(...lugares: Lugar[]) {
  const pedidos: Filtro[] = [];
  const servicio = new PlanServicio({ cargarCandidatos: async (f) => (pedidos.push(f), lugares) });
  return { servicio, pedidos };
}

async function planes(lugares: Lugar[], o: Partial<Solicitud> = {}) {
  const respuesta = await preparar(...lugares).servicio.generar(solicitud(o), AHORA);
  if (respuesta.tipo !== "tanda") throw new Error(respuesta.tipo);
  return respuesta.planes;
}

const refs = (p: { actividades: { lugar: Lugar }[] }) => p.actividades.map((a) => a.lugar.ref);

describe("consulta al catálogo", () => {
  test("pide las subcategorías de la plantilla dentro del municipio", async () => {
    const { servicio, pedidos } = preparar();
    await servicio.generar(solicitud(), AHORA);
    expect(pedidos).toEqual([{
      subcategorias: ["museo", "galeria", "centro_cultural", "cafeteria_neveria", "heladeria"], contextuales: [], municipio: "038",
    }]);
  });

  test("con origen preciso preselecciona una caja que contiene todo el radio", async () => {
    const { servicio, pedidos } = preparar();
    const origen = { tipo: "gps" as const, lat: 22.25, lon: -97.86, radioKm: 3 };
    await servicio.generar(solicitud({ origen }), AHORA);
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
    const { servicio, pedidos } = preparar();
    expect(await servicio.generar(solicitud({ origen }), AHORA)).toEqual({ tipo: "fuera_de_cobertura" });
    expect(pedidos).toEqual([]);
  });
});

describe("visita cultural", () => {
  const museo = lugar("museo");
  const cafe = lugar("cafeteria_neveria");

  test("devuelve el museo y el café, con la evaluación de F3", async () => {
    const [plan, ...resto] = await planes([cafe, museo]);
    expect(resto).toEqual([]);
    expect(plan).toMatchObject({ plantilla: "visita_cultural", inicio: { fecha: DOMINGO, minuto: hhmm(12) } });
    expect(refs(plan!)).toEqual([museo.ref, cafe.ref]);
    expect(plan!.evaluacion).toEqual(evaluar({ plantilla: VISITA_CULTURAL, actividades: plan!.actividades }, crearContexto(solicitud(), AHORA)));
    expect(plan!.evaluacion.valida).toBe(true);
  });

  test("con 100 minutos gana el museo completo, aunque museo y café quepan recortados", async () => {
    const recortada = evaluar(
      { plantilla: VISITA_CULTURAL, actividades: [{ ranura: "exposicion", lugar: museo }, { ranura: "cafe", lugar: cafe }] },
      crearContexto(solicitud({ maxMinutos: 100 }), AHORA),
    );
    expect(recortada.valida).toBe(true);
    expect(recortada.actividades.map((a) => a.tiempo?.duracionMin)).toEqual([75, 20]);

    const [plan] = await planes([museo, cafe], { maxMinutos: 100 });
    expect(refs(plan!)).toEqual([museo.ref]);
    expect(plan!.evaluacion.actividades[0]!.tiempo).toMatchObject({ duracionMin: 90, reducidaPor: null });
  });

  test.each([
    [140, [[90, 45]]],
    [60, [[60]]],
    [30, []],
  ])("con %i minutos las duraciones son %j", async (maxMinutos, esperadas) => {
    const resultado = await planes([museo, cafe], { maxMinutos });
    expect(resultado.map((p) => p.evaluacion.actividades.map((a) => a.tiempo!.duracionMin))).toEqual(esperadas);
  });

  test("antes de omitir el café prueba otro que sí cabe", async () => {
    const lejano = lugar("cafeteria_neveria", alNorte(1));
    const [plan] = await planes([museo, lejano, cafe], { maxMinutos: 140 });
    expect(refs(plan!)).toEqual([museo.ref, cafe.ref]);
  });

  test("si ningún café es válido, queda el museo solo", async () => {
    const [plan] = await planes([museo, lugar("cafeteria_neveria", alNorte(5))]);
    expect(refs(plan!)).toEqual([museo.ref]);
  });

  test("si un museo no es válido, prueba el siguiente", async () => {
    const pendiente = lugar("museo", { estado: "pendiente" });
    const [plan] = await planes([pendiente, museo]);
    expect(refs(plan!)).toEqual([museo.ref]);
  });

  test("sin museos no hay plan: el café no basta", async () => {
    expect(await planes([cafe])).toEqual([]);
  });
});
