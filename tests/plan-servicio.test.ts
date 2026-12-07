// Generación de planes (PlanServicio) con un repositorio falso inyectado y fixtures sintéticos: sin base de datos.
import { describe, expect, test } from "bun:test";
import { evaluar } from "@plan/dominio/evaluar";
import { crearContexto } from "@plan/dominio/experiencia";
import { haversineKm } from "@plan/dominio/geografia";
import type { Lugar } from "@plan/dominio/lugar";
import type { Filtro } from "@plan/repositorio";
import { PlanServicio, type Memoria, type PeticionAlternativas, type PeticionPlanes } from "@plan/servicio";
import { PLANTILLAS } from "@config/plantillas";
import { DOMINGO, hhmm, horario, lugar, precio, semana, todosLosDias } from "./fixtures-plan";

/** 09:00 en Monterrey del domingo de los fixtures. */
const AHORA = new Date(`${DOMINGO}T15:00:00Z`);
const peticion = (o: Partial<PeticionPlanes> = {}): PeticionPlanes => ({
  presupuesto: { pesos: 1000, modalidad: "total" }, personas: 2, menores: null,
  cuando: { modo: "indicada", fecha: DOMINGO, minuto: hhmm(12) },
  origen: { tipo: "municipio", codigo: "038" }, maxMinutos: null, caminando: false, semilla: "s", ...o,
});

/** record_id secundarios del repositorio falso: otro registro de un lugar → su ancla. */
const OTROS_REGISTROS = new Map<string, string>();

function preparar(...lugares: Lugar[]) {
  const pedidos: Filtro[] = [];
  const consultas = { intereses: 0 };
  const fichasPedidas: string[][] = [];
  const servicio = new PlanServicio({
    cargarFichas: async (pedidas) => {
      fichasPedidas.push(pedidas.map((l) => l.ref).sort());
      return new Map(pedidas.map((l) => [l.ref, FICHA]));
    },
    cargarActividades: async () => new Map([["museo", ["visitar_exposicion"]], ["cafeteria_neveria", ["tomar_cafe_o_postre"]]]),
    cargarCandidatos: async (f) => (pedidos.push(f), lugares),
    cargarPorRef: async (refs) => new Map(refs.flatMap((ref) => {
      const suyo = lugares.find((l) => l.ref === (OTROS_REGISTROS.get(ref) ?? ref));
      return suyo ? [[ref, suyo] as const] : [];
    })),
    cargarIntereses: async () => (consultas.intereses++, new Map([["museo", ["arte_cultura"]], ["restaurante", ["comer"]], ["cafeteria_neveria", ["comer"]]])),
  });
  return { servicio, pedidos, consultas, fichasPedidas };
}

const FICHA = {
  direccion: "CALLE NINGUNO SN, ZONA CENTRO", contactos: { phone: [{ value: "8330000001" }], other: [{ value: "x" }] },
  fuentes: [{ id: "denue", consultado: "2026-12-01" }],
};
const FICHA_PUBLICA = { direccion: "ZONA CENTRO", contactos: [{ tipo: "phone" as const, valor: "8330000001" }], fuentes: FICHA.fuentes };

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
    ["un municipio que no está cubierto", { tipo: "municipio" as const, codigo: "999" }],
    ["una ubicación junto a la zona que el radio alcanzaría", { tipo: "gps" as const, lat: 22.18, lon: -97.84, radioKm: 50 }],
  ])("con %s responde fuera de cobertura sin consultar la base", async (_, origen) => {
    const { servicio, pedidos, consultas } = preparar();
    expect(await servicio.generar(peticion({ origen, intereses: ["comer"] }), AHORA)).toEqual({ tipo: "fuera_de_cobertura" });
    expect([pedidos.length, consultas.intereses]).toEqual([0, 0]);
  });

  test("un punto de referencia aporta las coordenadas del catálogo", async () => {
    const parque = lugar("parque", { estado: "contextual", lat: 22.26, lon: -97.87 });
    const { servicio, pedidos } = preparar(parque);
    await servicio.generar(peticion({ origen: { tipo: "punto", ref: parque.ref, radioKm: 3 } }), AHORA);
    const { caja } = pedidos[0]!;
    expect((caja!.norte + caja!.sur) / 2).toBeCloseTo(22.26, 6);
    expect((caja!.este + caja!.oeste) / 2).toBeCloseTo(-97.87, 6);
  });

  test.each([
    ["pendiente", { estado: "pendiente" as const }, "parque"],
    ["de una subcategoría que no orienta", {}, "restaurante"],
    ["sin coordenadas", { lat: null, lon: null }, "parque"],
  ])("un punto %s no sirve de origen y no se consultan candidatos", async (_, o, subcategoria) => {
    const punto = lugar(subcategoria, o);
    const { servicio, pedidos } = preparar(punto);
    expect(await servicio.generar(peticion({ origen: { tipo: "punto", ref: punto.ref } }), AHORA)).toEqual({ tipo: "punto_no_disponible" });
    expect(pedidos).toHaveLength(0);
  });

  test("un punto fuera de la zona está fuera de cobertura; las alternativas resuelven el punto igual", async () => {
    const lejos = lugar("parque", { lat: 19.43, lon: -99.13 });
    const origen = { tipo: "punto" as const, ref: lejos.ref };
    const { servicio } = preparar(lejos);
    expect(await servicio.generar(peticion({ origen }), AHORA)).toEqual({ tipo: "fuera_de_cobertura" });
    const alternativas = (o: PeticionPlanes["origen"]) => servicio.alternativas(
      { ...peticion({ origen: o }), plan: { plantilla: "salir_a_comer", actividades: [] }, inicio: { fecha: DOMINGO, minuto: 720 }, ranura: "comida" },
      AHORA,
    );
    expect(await alternativas(origen)).toEqual({ tipo: "fuera_de_cobertura" });
    expect(await alternativas({ tipo: "punto", ref: "denue:no" })).toEqual({ tipo: "punto_no_disponible" });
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

describe("fecha u hora ya transcurrida", () => {
  const memoria: Memoria = { semilla: "s", generacion: 1, experiencias: [], anclas: [] };

  test.each([
    ["el minuto anterior", { modo: "indicada" as const, fecha: DOMINGO, minuto: hhmm(9) - 1 }],
    ["una hora de ayer", { modo: "indicada" as const, fecha: "2026-12-05", minuto: hhmm(23, 59) }],
    ["una fecha sin hora de ayer", { modo: "propuesta" as const, fecha: "2026-12-05" }],
    ["una fecha sin hora de hoy", { modo: "propuesta" as const, fecha: DOMINGO }],
  ])("%s: hora_expirada, sin consultar ni devolver otra hora o memoria", async (_, cuando) => {
    const { servicio, pedidos } = preparar();
    const origen = { tipo: "punto" as const, ref: "denue:no" }; // si se resolviera antes, sería punto_no_disponible
    expect(await servicio.generar(peticion({ cuando, origen, memoria }), AHORA)).toEqual({ tipo: "hora_expirada" });
    expect(pedidos).toHaveLength(0);
  });

  test.each([
    ["el minuto actual", { modo: "indicada" as const, fecha: DOMINGO, minuto: hhmm(9) }],
    ["una fecha sin hora de mañana", { modo: "propuesta" as const, fecha: "2026-12-07" }],
  ])("%s todavía sirve", async (_, cuando) => {
    expect((await preparar().servicio.generar(peticion({ cuando }), AHORA)).tipo).toBe("tanda");
  });

  test("el día cambia a medianoche de America/Monterrey, no de UTC", async () => {
    const cuando = { modo: "propuesta" as const, fecha: "2026-12-07" };
    const a = async (ahora: string) => (await preparar().servicio.generar(peticion({ cuando }), new Date(ahora))).tipo;
    expect(await a("2026-12-07T05:59:00Z")).toBe("tanda"); // 23:59 del día 6
    expect(await a("2026-12-07T06:00:00Z")).toBe("hora_expirada"); // 00:00 del día 7
  });
});

describe("tanda", () => {
  const museo = lugar("museo");
  const cafe = lugar("cafeteria_neveria");
  const restaurante = lugar("restaurante");

  test("cada plan lleva la evaluación de F3 sobre el itinerario completo", async () => {
    const t = await tanda([museo, cafe, restaurante]);
    expect(t.planes).toHaveLength(3);
    const contexto = crearContexto({ ...peticion(), origen: { tipo: "municipio", codigo: "038" }, cuando: { modo: "indicada", fecha: DOMINGO, minuto: hhmm(12) } }, AHORA);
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

describe("generar más", () => {
  const catalogo = () => ["museo", "cafeteria_neveria", "restaurante", "parque", "bar"].flatMap((s) => [lugar(s), lugar(s)]);
  const conjuntos = (t: { planes: { actividades: { lugar: Lugar }[] }[] }) =>
    t.planes.map((p) => p.actividades.map((a) => a.lugar.ref).sort().join());
  const memoria = (o: Partial<Memoria> = {}): Memoria => ({ semilla: "s", generacion: 1, experiencias: [], anclas: [], ...o });
  const vista = (...lugares: Lugar[]) => ({ plantilla: "salir_a_comer", actividades: lugares.map((l) => ({ ranura: "comida", ref: l.ref })) });

  test("la memoria acumula experiencias y anclas, y la segunda tanda no repite", async () => {
    const lugares = catalogo();
    const primera = await tanda(lugares);
    expect(primera.memoria).toMatchObject({ semilla: "s", generacion: 1 });
    expect(primera.memoria.experiencias).toEqual(primera.planes.map((p) => ({
      plantilla: p.plantilla, actividades: p.actividades.map((a) => ({ ranura: a.ranura, ref: a.lugar.ref })),
    })));
    expect(primera.memoria.anclas).toEqual([...new Set(primera.planes.map((p) => p.ancla))]);
    const segunda = await tanda(lugares, { memoria: primera.memoria });
    expect(segunda.planes).toHaveLength(3);
    expect(conjuntos(segunda).filter((c) => conjuntos(primera).includes(c))).toEqual([]);
    expect(segunda.memoria.generacion).toBe(2);
    expect(segunda.memoria.experiencias).toHaveLength(6);
    expect(segunda.memoria.experiencias.slice(0, 3)).toEqual(primera.memoria.experiencias);
  });

  test("la misma solicitud, semilla y memoria reproducen el resultado", async () => {
    const lugares = catalogo();
    const { memoria: previa } = await tanda(lugares);
    const una = await tanda(lugares, { memoria: previa });
    expect(await tanda([...lugares].reverse(), { memoria: previa })).toEqual(una);
  });

  test("manda la semilla de la memoria, no la de la petición", async () => {
    expect((await tanda(catalogo(), { semilla: "otra", memoria: memoria() })).semilla).toBe("s");
  });

  test("es la misma experiencia con otro orden y con otro registro del mismo lugar", async () => {
    const [museo, cafe] = [lugar("museo"), lugar("cafeteria_neveria")];
    OTROS_REGISTROS.set("overture:cafe", cafe.ref);
    const previa = memoria({
      experiencias: [{ plantilla: "visita_cultural", actividades: [{ ranura: "cafe", ref: "overture:cafe" }, { ranura: "exposicion", ref: museo.ref }] }],
      anclas: [museo.ref],
    });
    // Con interés en comer, el café siempre acompaña al museo: sin deduplicar, volvería la pareja.
    const t = await tanda([museo, cafe], { memoria: previa, intereses: ["comer"] });
    expect(conjuntos(t)).toEqual([cafe.ref]);
    // La referencia recibida se conserva tal cual.
    expect(t.memoria.experiencias[0]).toEqual(previa.experiencias[0]!);
  });

  test("una referencia que ya no está en el catálogo se conserva", async () => {
    const previa = memoria({ experiencias: [vista(lugar("restaurante"))], anclas: ["denue:desaparecido"] });
    const t = await tanda([lugar("restaurante")], { memoria: previa });
    expect(t.memoria.experiencias[0]).toEqual(previa.experiencias[0]!);
    expect(t.memoria.anclas[0]).toBe("denue:desaparecido");
  });

  test("agotado: se mostró todo lo que había", async () => {
    const lugares = [lugar("restaurante"), lugar("restaurante")];
    const primera = await tanda(lugares);
    expect(primera.planes).toHaveLength(2);
    expect(await tanda(lugares, { memoria: primera.memoria })).toMatchObject({ planes: [], motivo: "agotado" });
  });

  test("limite_de_busqueda: un tope dejó candidatos sin probar", async () => {
    const cerrados = Array.from({ length: 6 }, () => lugar("cafeteria_neveria", { horarios: [horario(semana({ 6: [] }))] }));
    // Los cafés cubren el interés: todos se prueban como opcional, sin depender del sorteo.
    expect((await tanda([lugar("museo"), ...cerrados], { intereses: ["comer"] })).motivo).toBe("limite_de_busqueda");
  });

  test.each([
    ["generaciones", { generacion: 20 }],
    ["experiencias", { experiencias: Array.from({ length: 60 }, () => vista(lugar("restaurante"))) }],
  ])("limite_de_memoria por %s: no consulta ni cambia la memoria", async (_, llena) => {
    const { servicio, pedidos, fichasPedidas } = preparar(lugar("restaurante"));
    const previa = memoria(llena);
    const r = await servicio.generar(peticion({ memoria: previa }), AHORA);
    expect(r).toMatchObject({ tipo: "tanda", planes: [], motivo: "limite_de_memoria", memoria: previa, fichas: new Map() });
    expect(pedidos).toHaveLength(0);
    expect(fichasPedidas).toHaveLength(0);
  });

  test("limite_de_memoria: la última tanda se recorta a lo que cabe", async () => {
    const previa = memoria({ experiencias: Array.from({ length: 59 }, () => vista(lugar("restaurante"))) });
    const t = await tanda(catalogo(), { memoria: previa });
    expect(t.planes).toHaveLength(1);
    expect(t.motivo).toBe("limite_de_memoria");
    expect(t.memoria.experiencias).toHaveLength(60);
  });
});

describe("alternativas", () => {
  const museo = lugar("museo");
  const cafe = lugar("cafeteria_neveria");
  const otroCafe = lugar("cafeteria_neveria");
  const pedir = (o: Partial<PeticionAlternativas> = {}): PeticionAlternativas => ({
    ...peticion(), inicio: { fecha: DOMINGO, minuto: hhmm(12) }, ranura: "cafe",
    plan: { plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: museo.ref }, { ranura: "cafe", ref: cafe.ref }] },
    ...o,
  });
  async function consultar(lugares: Lugar[], o: Partial<PeticionAlternativas> = {}, ahora = AHORA) {
    const r = await preparar(...lugares).servicio.alternativas(pedir(o), ahora);
    if (r.tipo !== "alternativas") throw new Error(r.tipo);
    return r;
  }
  const refsDe = (r: { alternativas: { actividades: { lugar: Lugar }[] }[] }) => r.alternativas.map((a) => a.actividades.map((x) => x.lugar.ref));

  test("excluye el lugar actual y el resto del itinerario aunque vengan con otro registro", async () => {
    OTROS_REGISTROS.set("overture:museo", museo.ref).set("overture:otro-cafe", cafe.ref);
    const plan = { plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: "overture:museo" }, { ranura: "cafe", ref: "overture:otro-cafe" }] };
    const r = await consultar([museo, cafe, otroCafe], { plan });
    expect(refsDe(r)).toEqual([[museo.ref, otroCafe.ref]]);
  });

  test("consulta solo las subcategorías de la ranura", async () => {
    const { servicio, pedidos } = preparar(museo, cafe);
    await servicio.alternativas(pedir(), AHORA);
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]).toMatchObject({ subcategorias: ["cafeteria_neveria", "heladeria"], contextuales: [], municipio: "038" });
  });

  describe("vigencia: hasta el final estimado, con un tope de 12 horas desde el inicio", () => {
    /** Museo 90 min, 5 de traslado y café 45: el plan de las 12:00 termina a las 14:20. Monterrey = UTC − 6. */
    const a = (utc: string) => new Date(`${utc}:00Z`);
    const consultarA = (ahora: Date, o: Partial<PeticionAlternativas> = {}, lugares = [museo, cafe, otroCafe]) =>
      preparar(...lugares).servicio.alternativas(pedir(o), ahora);

    test.each([
      ["antes de empezar", "2026-12-06T15:00"],
      ["en curso", "2026-12-06T19:00"],
      ["en su minuto final", "2026-12-06T20:20"],
    ])("%s se consulta a la hora original, sin reajustarla", async (_, ahora) => {
      const r = await consultarA(a(ahora));
      if (r.tipo !== "alternativas") throw new Error(r.tipo);
      expect(r.alternativas[0]!.inicio).toEqual({ fecha: DOMINGO, minuto: hhmm(12) });
      expect(r.alternativas[0]!.evaluacion.actividades[0]!.tiempo!.inicioMin).toBe(hhmm(12));
    });

    test("un plan de «hoy, desde ahora» tampoco se mueve a la hora de la consulta", async () => {
      const r = await consultarA(a("2026-12-06T19:00"), { cuando: { modo: "hoy_ahora" } });
      expect(r).toMatchObject({ tipo: "alternativas", alternativas: [{ inicio: { fecha: DOMINGO, minuto: hhmm(12) } }] });
    });

    test("un plan de otro día se puede consultar", async () => {
      const inicio = { fecha: "2026-12-12", minuto: hhmm(11) };
      const r = await consultarA(AHORA, { cuando: { modo: "propuesta", fecha: inicio.fecha }, inicio });
      expect(r).toMatchObject({ tipo: "alternativas", alternativas: [{ inicio }] });
    });

    test("un minuto después de su final: hora_expirada, sin buscar candidatos", async () => {
      const { servicio, pedidos } = preparar(museo, cafe, otroCafe);
      expect(await servicio.alternativas(pedir(), a("2026-12-06T20:21"))).toEqual({ tipo: "hora_expirada" });
      expect(pedidos).toHaveLength(0);
    });

    test("un plan que cruza la medianoche sigue vigente al día siguiente hasta su final", async () => {
      const bar = lugar("bar");
      const inicio = { fecha: DOMINGO, minuto: hhmm(23, 30) };
      const o = {
        cuando: { modo: "indicada" as const, ...inicio }, inicio, ranura: "bar",
        plan: { plantilla: "noche_fuera", actividades: [{ ranura: "bar", ref: bar.ref }] },
      };
      const lugares = [bar, lugar("bar")];
      expect((await consultarA(a("2026-12-07T07:00"), o, lugares)).tipo).toBe("alternativas"); // 01:00 del día 7
      expect(await consultarA(a("2026-12-07T07:01"), o, lugares)).toEqual({ tipo: "hora_expirada" });
    });

    test("pasadas 12 horas desde el inicio no se consulta nada", async () => {
      const origen = { tipo: "punto" as const, ref: "denue:no" }; // si se resolviera, sería punto_no_disponible
      expect(await consultarA(a("2026-12-07T06:01"), { origen })).toEqual({ tipo: "hora_expirada" });
    });

    test("si el final no se puede calcular, vale el tope de 12 horas", async () => {
      const sinSitio = lugar("cafeteria_neveria", { lat: null, lon: null });
      const plan = { plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: museo.ref }, { ranura: "cafe", ref: sinSitio.ref }] };
      const lugares = [museo, sinSitio, otroCafe];
      expect((await consultarA(a("2026-12-07T06:00"), { plan }, lugares)).tipo).toBe("alternativas"); // 12 h justas
      expect(await consultarA(a("2026-12-07T06:01"), { plan }, lugares)).toEqual({ tipo: "hora_expirada" });
    });
  });

  test("no ofrece lo que incumple presupuesto, horario, municipio, propósito o estado", async () => {
    const incumplen = [
      lugar("cafeteria_neveria", { precios: [precio({ minCentavos: 200_000, maxCentavos: 200_000 })] }),
      lugar("cafeteria_neveria", { horarios: [horario(todosLosDias([[hhmm(18), hhmm(22)]]))] }),
      lugar("cafeteria_neveria", { municipio: "003" }),
      lugar("restaurante"),
      lugar("cafeteria_neveria", { estado: "pendiente" }),
    ];
    expect(refsDe(await consultar([museo, cafe, otroCafe, ...incumplen]))).toEqual([[museo.ref, otroCafe.ref]]);
    expect(await consultar([museo, cafe, ...incumplen])).toMatchObject({ alternativas: [], motivo: "agotado" });
  });

  test("una parada que dejó de ser elegible se puede reemplazar; si es una que se conserva, no hay alternativas", async () => {
    const cerrado = lugar("cafeteria_neveria", { estado: "pendiente" });
    const plan = { plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: museo.ref }, { ranura: "cafe", ref: cerrado.ref }] };
    expect(refsDe(await consultar([museo, cerrado, otroCafe], { plan }))).toEqual([[museo.ref, otroCafe.ref]]);
    const r = await consultar([museo, cerrado, lugar("museo")], { plan, ranura: "exposicion" });
    expect(r.alternativas).toEqual([]);
  });

  test("un plan manipulado, con una parada que no es de su ranura, no produce alternativas", async () => {
    const comida = lugar("restaurante");
    const plan = { plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: comida.ref }, { ranura: "cafe", ref: cafe.ref }] };
    expect((await consultar([comida, cafe, otroCafe], { plan })).alternativas).toEqual([]);
  });

  test("misma semilla y mismo catálogo, misma respuesta; la semilla decide entre equivalentes", async () => {
    const cafes = Array.from({ length: 12 }, () => lugar("cafeteria_neveria"));
    const con = async (semilla: string, lugares: Lugar[]) => refsDe(await consultar(lugares, { semilla }));
    const a = await con("a", [museo, cafe, ...cafes]);
    expect(await con("a", [...cafes].reverse().concat(museo, cafe))).toEqual(a);
    expect(await con("b", [museo, cafe, ...cafes])).not.toEqual(a);
  });

  test("no toca la memoria y ofrece también lugares ya mostrados", async () => {
    const lugares = [museo, cafe, otroCafe];
    const primera = await tanda(lugares);
    const copia = structuredClone(primera.memoria);
    const r = await consultar(lugares);
    expect(refsDe(r)).toEqual([[museo.ref, otroCafe.ref]]);
    expect(primera.memoria.experiencias.flatMap((e) => e.actividades.map((a) => a.ref))).toContain(otroCafe.ref);
    expect(primera.memoria).toEqual(copia);
    expect(r).not.toHaveProperty("memoria");
  });

  test.each([
    ["una parada que ya no está en el catálogo", { plan: { plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: "denue:no" }, { ranura: "cafe", ref: cafe.ref }] } }],
    ["una plantilla desconocida", { plan: { plantilla: "otra", actividades: [{ ranura: "cafe", ref: cafe.ref }] } }],
    ["una ranura que el plan no tiene", { ranura: "comida" }],
  ])("con %s responde plan_no_disponible", async (_, o) => {
    expect(await preparar(museo, cafe).servicio.alternativas(pedir(o), AHORA)).toEqual({ tipo: "plan_no_disponible" });
  });

  test("fuera de cobertura no consulta la base", async () => {
    const { servicio, pedidos } = preparar(museo, cafe);
    const origen = { tipo: "gps" as const, lat: 19.43, lon: -99.13 };
    expect(await servicio.alternativas(pedir({ origen }), AHORA)).toEqual({ tipo: "fuera_de_cobertura" });
    expect(pedidos).toHaveLength(0);
  });
});

describe("fichas: solo de los lugares que se devuelven", () => {
  const museo = lugar("museo");
  const cafe = lugar("cafeteria_neveria");
  const otroCafe = lugar("cafeteria_neveria");
  const catalogo = [museo, cafe, otroCafe, lugar("biblioteca")]; // la biblioteca no entra en ninguna plantilla
  const devueltos = (planes: { actividades: { lugar: Lugar }[] }[]) =>
    [...new Set(planes.flatMap((p) => p.actividades.map((a) => a.lugar.ref)))].sort();

  test("generar las pide una vez, ya limpias y por la referencia de cada lugar", async () => {
    const { servicio, fichasPedidas } = preparar(...catalogo);
    const r = await servicio.generar(peticion(), AHORA);
    if (r.tipo !== "tanda") throw new Error(r.tipo);
    expect(devueltos(r.planes)).toContain(museo.ref);
    expect(fichasPedidas).toEqual([devueltos(r.planes)]);
    expect(r.fichas.get(museo.ref)).toEqual(FICHA_PUBLICA);
  });

  test("alternativas pide las de sus planes", async () => {
    const { servicio, fichasPedidas } = preparar(...catalogo);
    const r = await servicio.alternativas({
      ...peticion(), inicio: { fecha: DOMINGO, minuto: hhmm(12) }, ranura: "cafe",
      plan: { plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: museo.ref }, { ranura: "cafe", ref: cafe.ref }] },
    }, AHORA);
    if (r.tipo !== "alternativas") throw new Error(r.tipo);
    expect(fichasPedidas).toEqual([[museo.ref, otroCafe.ref].sort()]);
    expect(r.fichas.get(otroCafe.ref)).toEqual(FICHA_PUBLICA);
  });
});

describe("fallo del repositorio frente a catálogo sin candidatos (AC-11)", () => {
  const memoria: Memoria = {
    semilla: "s", generacion: 1, anclas: [], experiencias: [{ plantilla: "salir_a_comer", actividades: [{ ranura: "comida", ref: "denue:x" }] }],
  };
  const fallo = async () => { throw new Error("base caída"); };

  test.each(["cargarCandidatos", "cargarIntereses", "cargarPorRef", "cargarFichas"] as const)("si falla %s, generar propaga el error", async (metodo) => {
    const servicio = new PlanServicio({
      cargarActividades: async () => new Map(),
      cargarFichas: async () => new Map(),
      cargarCandidatos: async () => [],
      cargarIntereses: async () => new Map(),
      cargarPorRef: async () => new Map(),
      [metodo]: fallo,
    });
    await expect(servicio.generar(peticion({ intereses: ["comer"], memoria }), AHORA)).rejects.toThrow("base caída");
  });

  test("una consulta que responde sin candidatos da una tanda vacía, no un error", async () => {
    const { servicio, pedidos } = preparar();
    expect(await servicio.generar(peticion(), AHORA)).toMatchObject({ tipo: "tanda", planes: [], motivo: "agotado" });
    expect(pedidos).toHaveLength(1);
  });
});
