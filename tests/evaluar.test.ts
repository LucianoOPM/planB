// Evaluador de planes: itinerario, horarios, distancias, ranuras, dinero y hallazgos sobre fixtures sintéticos.
import { describe, expect, test } from "bun:test";
import { PARAMETROS } from "@config/parametros";
import { evaluar } from "@plan/dominio/evaluar";
import type { Contexto, Evaluacion, Experiencia } from "@plan/dominio/experiencia";
import type { Lugar } from "@plan/dominio/lugar";
import { DOMINGO, alNorte, contexto, experiencia, hhmm, horario, lugar, precio, semana, todosLosDias } from "./fixtures-plan";

const evaluarCon = (lugares: Lugar[], c: Partial<Contexto> = {}) => evaluar(experiencia(...lugares), contexto(c));
const codigos = (e: Evaluacion) => e.hallazgos.map((h) => (h.actividad === undefined ? h.codigo : `${h.codigo}:${h.actividad}`)).sort();
const incompatibles = (e: Evaluacion) => e.hallazgos.filter((h) => h.gravedad === "incompatible").map((h) => h.codigo);
const duraciones = (e: Evaluacion) => e.actividades.map((a) => a.tiempo?.duracionMin);
const diario = (abre: number, cierra: number, fuente = "a") => horario(todosLosDias([[abre, cierra]]), fuente);

const gps = { tipo: "gps" as const, lat: 22.25, lon: -97.86, radioKm: 3 };
const parqueOsm = (o: Partial<Lugar> = {}) =>
  lugar("parque", { catalogo: "osm", ref: "osm:node/1", etiqueta: "OSM leisure=park", ...o });

describe("itinerario", () => {
  test("cada actividad empieza tras el margen de traslado y el total va de la salida al último fin", () => {
    const e = evaluarCon([lugar("museo"), lugar("cafeteria_neveria", alNorte(1.2))]);
    expect(e.actividades.map((a) => [a.distanciaM, a.tiempo?.trasladoMin, a.tiempo?.llegadaMin, a.tiempo?.finMin]))
      .toEqual([[null, 0, hhmm(9), hhmm(10, 30)], [1200, 10, hhmm(10, 40), hhmm(11, 25)]]);
    expect(e.total.minutos).toBe(145);
    expect(e.valida).toBe(true);
  });
  test("acorta ante un cierre y espera una apertura cercana", () => {
    const cafe = lugar("cafeteria_neveria", { horarios: [diario(hhmm(8), hhmm(9, 30))] });
    const museo = lugar("museo", { horarios: [diario(hhmm(9, 45), hhmm(18))] });
    const e = evaluarCon([cafe, museo]);
    expect(e.actividades[0]!.tiempo).toMatchObject({ duracionMin: 30, reducidaPor: "cierre", cierraMin: hhmm(9, 30) });
    expect(e.actividades[1]!.tiempo).toMatchObject({ llegadaMin: hhmm(9, 35), esperaMin: 10, inicioMin: hhmm(9, 45), duracionMin: 90 });
    expect(codigos(e)).toEqual(expect.arrayContaining(["duracion_reducida:0", "cierre_proximo:0", "espera:1"]));
    expect(e.valida).toBe(true);
  });
  test("espera como máximo 20 minutos", () => {
    const abre = (m: number) => evaluarCon([lugar("museo", { horarios: [diario(m, hhmm(18))] })]);
    expect(abre(hhmm(9, 20)).valida).toBe(true);
    expect(incompatibles(abre(hhmm(9, 21)))).toEqual(["horario_incompatible"]);
  });
  test("un horario incompatible no detiene el itinerario", () => {
    const cerrado = lugar("museo", { horarios: [horario(semana({ 6: [] }))] });
    const e = evaluarCon([cerrado, lugar("cafeteria_neveria")]);
    expect(e.actividades[1]!.tiempo?.llegadaMin).toBe(hhmm(10, 35));
    expect(incompatibles(e)).toEqual(["horario_incompatible"]);
  });
  test("avisa del cierre a 15 minutos del fin, no a 16", () => {
    const cierraA = (m: number) => codigos(evaluarCon([lugar("museo", { horarios: [diario(hhmm(8), m)] })]));
    expect(cierraA(hhmm(10, 45))).toContain("cierre_proximo:0");
    expect(cierraA(hhmm(10, 46))).not.toContain("cierre_proximo:0");
  });
  test("una franja poco razonable se rechaza salvo que un horario publicado la sostenga", () => {
    const noche = { inicio: { fecha: DOMINGO, minuto: hhmm(20) } };
    expect(incompatibles(evaluarCon([lugar("museo")], noche))).toEqual(["franja_poco_razonable"]);
    expect(evaluarCon([lugar("museo", { horarios: [diario(hhmm(10), hhmm(23))] })], noche).valida).toBe(true);
  });
});

describe("duración máxima", () => {
  const museoYCafe = [lugar("museo"), lugar("cafeteria_neveria")];

  test("recorta de la última actividad a la primera, con el menor recorte que basta", () => {
    const e = evaluarCon(museoYCafe, { maxMinutos: 110 });
    expect(duraciones(e)).toEqual([85, 20]);
    expect(e.actividades.map((a) => a.tiempo?.reducidaPor)).toEqual(["tiempo_maximo", "tiempo_maximo"]);
    expect(e.total.minutos).toBe(110);
    expect(e.valida).toBe(true);
  });
  test("si no alcanza, devuelve el itinerario sin recortes y tiempo_excedido", () => {
    const e = evaluarCon(museoYCafe, { maxMinutos: 65 });
    expect(duraciones(e)).toEqual([90, 45]);
    expect(e.total.minutos).toBe(140);
    expect(incompatibles(e)).toEqual(["tiempo_excedido"]);
  });

  const parqueYCine = (apertura: number) => [lugar("parque"), lugar("cine", { horarios: [diario(apertura, hhmm(24))] })];

  test("recorta solo hasta donde el ahorro no se convierte en espera", () => {
    const e = evaluarCon(parqueYCine(hhmm(9, 55)), { maxMinutos: 205 });
    expect(duraciones(e)).toEqual([50, 150]);
    expect(e.actividades[1]!.tiempo?.esperaMin).toBe(0);
    expect(e.valida).toBe(true);
  });
  test("cuando el ahorro se vuelve espera, no recorta de más", () => {
    const e = evaluarCon(parqueYCine(hhmm(9, 55)), { maxMinutos: 195 });
    expect(duraciones(e)).toEqual([60, 150]);
    expect(incompatibles(e)).toEqual(["tiempo_excedido"]);
    expect(incompatibles(evaluarCon(parqueYCine(hhmm(10, 10)), { maxMinutos: 219 }))).toEqual(["tiempo_excedido"]);
  });
});

describe("salida de domingo a las 23:30", () => {
  const noche = { inicio: { fecha: DOMINGO, minuto: hhmm(23, 30) }, modo: "hoy_ahora" as const, origen: gps };
  const bar = lugar("bar", alNorte(1.6));
  const taqueria = (s: ReturnType<typeof semana>) => lugar("tacos_antojitos", { ...alNorte(1.2), horarios: [horario(s)] });

  test("cruza la medianoche, con la incertidumbre visible", () => {
    const e = evaluarCon([taqueria(semana({ 6: [[hhmm(18), hhmm(25)]] })), bar], noche);
    expect(e.actividades[0]!.tiempo).toMatchObject({ llegadaMin: hhmm(23, 40), finMin: hhmm(24, 55), cierraMin: hhmm(25), horario: "compatible" });
    expect(e.actividades[1]!.tiempo).toMatchObject({ llegadaMin: hhmm(25), finMin: hhmm(26, 30), horario: "desconocido" });
    expect(e.total).toEqual({ minutos: 180, minCentavos: 0, maxCentavos: null, economia: "incierto" });
    expect(codigos(e)).toEqual([
      "cierre_proximo:0", "costo_desconocido:0", "costo_desconocido:1", "horario_desconocido:1", "orientado_a_adultos:1", "transporte_excluido",
    ]);
    expect(e.valida).toBe(true);
  });
  test("si la taquería cierra a medianoche, es incompatible", () => {
    const e = evaluarCon([taqueria(semana({ 6: [[hhmm(12), hhmm(24)]], 0: [[hhmm(12), hhmm(24)]] })), bar], noche);
    expect(e.hallazgos).toContainEqual({ codigo: "horario_incompatible", gravedad: "incompatible", actividad: 0 });
  });
});

describe("horarios de la fecha", () => {
  test("una fecha futura usa su día de la semana y avisa que es el horario habitual", () => {
    const lunes = lugar("museo", { horarios: [horario(semana({ 0: [[hhmm(9), hhmm(18)]] }))] });
    const e = evaluarCon([lunes], { inicio: { fecha: "2026-12-07", minuto: hhmm(9) }, esFutura: true });
    expect(e.actividades[0]!.tiempo?.horario).toBe("compatible");
    expect(codigos(e)).toContain("horario_habitual:0");
  });
  test("fuentes que discrepan no descartan el lugar; si todas lo contradicen, sí", () => {
    const mixto = evaluarCon([lugar("museo", { horarios: [diario(hhmm(9), hhmm(18)), diario(hhmm(14), hhmm(18), "b")] })]);
    expect(codigos(mixto)).toContain("horario_discrepante:0");
    expect(mixto.valida).toBe(true);
    const contra = evaluarCon([lugar("museo", { horarios: [diario(hhmm(14), hhmm(18)), diario(hhmm(15), hhmm(18), "b")] })]);
    expect(incompatibles(contra)).toEqual(["horario_incompatible"]);
  });
});

describe("ubicación", () => {
  test("con origen preciso, cada actividad queda dentro del radio", () => {
    const e = evaluarCon([lugar("museo", alNorte(3.2))], { origen: gps });
    expect(incompatibles(e)).toEqual(["fuera_de_radio"]);
    expect(e.actividades[0]).toMatchObject({ distanciaM: 3200, tiempo: { trasladoMin: 20 } });
    expect(codigos(e)).not.toContain("traslado_inicial_no_incluido");
  });
  test("con municipio, cada actividad pertenece a él y se advierte que falta el traslado inicial", () => {
    const e = evaluarCon([lugar("museo", { municipio: "009" })]);
    expect(incompatibles(e)).toEqual(["fuera_de_municipio"]);
    expect(codigos(e)).toContain("traslado_inicial_no_incluido");
  });
  test("distancia máxima entre actividades, menor si van caminando", () => {
    const par = [lugar("museo"), lugar("cafeteria_neveria", alNorte(1.2))];
    expect(evaluarCon(par).valida).toBe(true);
    expect(evaluarCon(par, { caminando: true }).hallazgos).toContainEqual({ codigo: "distancia_excesiva", gravedad: "incompatible", tramo: 1 });
    expect(incompatibles(evaluarCon([lugar("museo"), lugar("cafeteria_neveria", alNorte(3.2))]))).toEqual(["distancia_excesiva"]);
  });
});

describe("ranuras y elegibilidad", () => {
  const ranura = (id: string, obligatoria: boolean, subcategorias: string[], o = {}) => ({ id, obligatoria, subcategorias, ...o });
  const con = (ranuras: Experiencia["plantilla"]["ranuras"], actividades: [string, Lugar][]) =>
    evaluar({ plantilla: { id: "p", ranuras }, actividades: actividades.map(([r, l]) => ({ ranura: r, lugar: l })) }, contexto());

  test("una experiencia vacía es incompatible, aunque todas las ranuras sean opcionales", () => {
    const e = con([ranura("a", false, ["museo"])], []);
    expect(incompatibles(e)).toEqual(["experiencia_vacia"]);
    expect(e.total).toMatchObject({ minutos: null, minCentavos: 0, maxCentavos: null });
    expect(incompatibles(con([ranura("a", true, ["museo"])], [])).sort()).toEqual(["experiencia_vacia", "ranura_obligatoria_ausente"]);
  });
  test("ranura obligatoria ausente, repetida e inexistente", () => {
    const e = con(
      [ranura("a", true, ["museo"]), ranura("b", true, ["parque"])],
      [["a", lugar("museo")], ["a", lugar("museo")], ["x", lugar("museo")]],
    );
    expect(e.hallazgos).toEqual(expect.arrayContaining([
      { codigo: "ranura_repetida", gravedad: "incompatible", actividad: 1, ranura: "a" },
      { codigo: "ranura_inexistente", gravedad: "incompatible", actividad: 2, ranura: "x" },
      { codigo: "ranura_obligatoria_ausente", gravedad: "incompatible", ranura: "b" },
    ]));
  });
  test("pendiente nunca; contextual solo donde la ranura lo pide; catálogo y subcategoría de la ranura", () => {
    const una = (l: Lugar, o = {}) => incompatibles(con([ranura("a", true, ["museo"], o)], [["a", l]]));
    expect(una(lugar("museo", { estado: "pendiente" }))).toEqual(["lugar_no_elegible"]);
    expect(una(lugar("museo", { estado: "contextual" }))).toEqual(["lugar_no_elegible"]);
    expect(una(lugar("museo", { estado: "contextual" }), { contextuales: ["museo"] })).toEqual([]);
    expect(una(lugar("parque"))).toEqual(["lugar_no_elegible"]);
    expect(una(lugar("museo"), { catalogos: ["osm"] })).toEqual(["lugar_no_elegible"]);
  });
  test("lugar repetido y dos consumos del mismo tipo", () => {
    const museo = lugar("museo");
    expect(incompatibles(evaluarCon([museo, museo]))).toEqual(["lugar_repetido"]);
    expect(evaluarCon([lugar("restaurante"), lugar("tacos_antojitos")], { inicio: { fecha: DOMINGO, minuto: hhmm(13) } }).hallazgos)
      .toContainEqual({ codigo: "consumo_redundante", gravedad: "incompatible", actividad: 1 });
  });
  test("mezclar catálogos se rechaza según la política vigente", () => {
    const mixta = experiencia(lugar("museo"), parqueOsm());
    expect(incompatibles(evaluar(mixta, contexto()))).toEqual(["catalogos_mezclados"]);
    expect(evaluar(mixta, contexto(), { ...PARAMETROS, mezclarCatalogos: true }).valida).toBe(true);
  });
});

describe("resultado parcial", () => {
  test("sin coordenadas, desde esa actividad no hay tiempos; el resto se evalúa", () => {
    const e = evaluarCon(
      [lugar("museo"), lugar("cafeteria_neveria", { lat: null, lon: null, precios: [precio()] }), lugar("parque", { horarios: [horario(semana({ 6: [] }))] })],
      { maxMinutos: 60 },
    );
    expect(e.actividades.map((a) => a.tiempo !== null)).toEqual([true, false, false]);
    expect(e.actividades[1]!.costo).toMatchObject({ estado: "publicado", maxCentavos: 16000 });
    expect(e.total.minutos).toBeNull();
    expect(incompatibles(e)).toEqual(["sin_coordenadas"]);
  });
  test("una subcategoría sin duración conocida tampoco se programa", () => {
    const e = evaluarCon([lugar("biblioteca")]);
    expect(incompatibles(e)).toEqual(["sin_duracion"]);
    expect(e.actividades[0]!.tiempo).toBeNull();
  });
});

describe("dinero", () => {
  const rango = precio({ minCentavos: 20000, maxCentavos: 40000 });

  test("compatible, posible exceso y exceso", () => {
    const museo = lugar("museo", { precios: [rango] }); // 400 a 800 para dos
    expect(evaluarCon([museo], { limiteCentavos: 80000 }).total).toMatchObject({ minCentavos: 40000, maxCentavos: 80000, economia: "compatible" });
    const posible = evaluarCon([museo], { limiteCentavos: 60000 });
    expect([posible.total.economia, posible.valida, codigos(posible).includes("posible_exceso")]).toEqual(["incierto", true, true]);
    const excede = evaluarCon([museo], { limiteCentavos: 30000 });
    expect([excede.total.economia, incompatibles(excede)]).toEqual(["incompatible", ["presupuesto_excedido"]]);
  });
  test("con $0 entra lo que no tiene costo previsto, avisando que llegar puede costar", () => {
    const e = evaluarCon([parqueOsm()], { limiteCentavos: 0 });
    expect(e.total).toMatchObject({ maxCentavos: 0, economia: "compatible" });
    expect(codigos(e)).toEqual(["horario_desconocido:0", "llegar_puede_costar", "sin_costo_previsto:0", "transporte_excluido", "traslado_inicial_no_incluido"]);
    expect(e.valida).toBe(true);
  });
  test("con $0, una estimación positiva anula la inferencia por etiqueta", () => {
    const e = evaluarCon([parqueOsm({ precios: [precio({ tipo: "estimado", minCentavos: 5000, maxCentavos: 5000 })] })], { limiteCentavos: 0 });
    expect(e.actividades[0]!.costo.estado).toBe("estimado");
    expect(incompatibles(e).sort()).toEqual(["presupuesto_excedido", "sin_gratuidad"]);
  });
  test("con $0, un costo desconocido por una tarifa por hora se rechaza con la tarifa visible", () => {
    const e = evaluarCon([lugar("museo", { precios: [precio({ unidad: "hora" })] })], { limiteCentavos: 0 });
    expect(incompatibles(e)).toEqual(["sin_gratuidad"]);
    expect(e.total.economia).toBe("incompatible");
    expect(e.actividades[0]!.costo.tarifas).toMatchObject([{ unidad: "hora" }]);
  });
  test("señala precios publicados que se contradicen", () => {
    const e = evaluarCon([lugar("museo", { precios: [precio(), precio({ fuente: "b", minCentavos: 9000, maxCentavos: 9000 })] })]);
    expect(codigos(e)).toContain("precio_discrepante:0");
  });
});

test("los menores no cambian la elegibilidad: solo se advierte en lo orientado a adultos", () => {
  const noche = { inicio: { fecha: DOMINGO, minuto: hhmm(20) } };
  const sin = evaluarCon([lugar("bar")], noche);
  const con = evaluarCon([lugar("bar")], { ...noche, menores: 1 });
  expect([sin.valida, con.valida]).toEqual([true, true]);
  expect(codigos(sin)).not.toContain("adultos_con_menores:0");
  expect(codigos(con)).toContain("adultos_con_menores:0");
});
