// Alternativas para una parada (dominio/alternativas.ts), con fixtures sintéticos: puras, sin base de datos.
import { describe, expect, test } from "bun:test";
import { PARAMETROS } from "@config/parametros";
import { PLANTILLAS } from "@config/plantillas";
import { buscarAlternativas, type Alternativas } from "@plan/dominio/alternativas";
import { evaluar } from "@plan/dominio/evaluar";
import type { Contexto } from "@plan/dominio/experiencia";
import type { Lugar } from "@plan/dominio/lugar";
import { DOMINGO, alNorte, contexto, hhmm, horario, lugar, precio, todosLosDias } from "./fixtures-plan";

const ACTIVIDADES = new Map(Object.entries({
  restaurante: ["comer"], mariscos: ["comer"], cafeteria_neveria: ["tomar_cafe_o_postre"], parque: ["pasear"],
  bar: ["tomar_algo"], antro: ["bailar"], billar: ["jugar"], boliche: ["jugar"], arcade: ["jugar"], cine: ["ver_pelicula"],
}));

type Opciones = { c?: Partial<Contexto>; afines?: string[]; semilla?: string; evaluaciones?: number };

/** `paradas`: el plan actual, cada una con su ranura, en orden de itinerario. */
function consultar(
  id: string, paradas: [ranura: string, lugar: Lugar][], ranura: string, otros: Lugar[],
  { c = {}, afines = [], semilla = "s", evaluaciones = PARAMETROS.topes.evaluaciones }: Opciones = {},
) {
  const plantilla = PLANTILLAS.find((p) => p.id === id)!;
  const actividades = paradas.map(([r, l]) => ({ ranura: r, lugar: l }));
  return buscarAlternativas({
    plantilla, actividades, ranura, lugares: [...actividades.map((a) => a.lugar), ...otros], actividadesDe: ACTIVIDADES,
    intereses: new Map(afines.map((s) => [s, ["i"]])), semilla,
    contexto: contexto({ inicio: { fecha: DOMINGO, minuto: hhmm(12) }, ...c }),
  }, { ...PARAMETROS, topes: { ...PARAMETROS.topes, evaluaciones } });
}

const nuevas = (r: Alternativas, ranura: string) =>
  r.alternativas.map((a) => a.actividades.find((x) => x.ranura === ranura)!.lugar.ref);
const SEMILLAS = ["a", "b", "c", "d", "e", "f"];

describe("actividad y propósito", () => {
  const billar = lugar("billar");
  const plan: [string, Lugar][] = [["diversion", billar]];

  test("la misma actividad va antes, aunque la otra sea la afín al interés y quede más cerca", () => {
    const [cine, boliche] = [lugar("cine"), lugar("boliche", alNorte(2))];
    for (const semilla of SEMILLAS) {
      const r = consultar("salida_diversion", plan, "diversion", [cine, boliche], { semilla, afines: ["cine"] });
      expect(nuevas(r, "diversion")).toEqual([boliche.ref, cine.ref]);
      expect(r.alternativas.map((a) => a.mismaActividad)).toEqual([true, false]);
      expect(r.motivo).toBe("agotado");
    }
  });

  test("el mismo propósito completa la lista, con un máximo de tres", () => {
    const [actual, otroBar, antro, otroAntro, tercero] = [lugar("bar"), lugar("bar"), lugar("antro"), lugar("antro"), lugar("antro")];
    const noche = { c: { inicio: { fecha: DOMINGO, minuto: hhmm(20) } } };
    const r = consultar("noche_fuera", [["bar", actual]], "bar", [antro, otroBar, otroAntro, tercero], noche);
    expect(r.alternativas.map((a) => a.mismaActividad)).toEqual([true, false, false]);
    expect(nuevas(r, "bar")[0]).toBe(otroBar.ref);
    expect(r.motivo).toBeNull();
  });

  test("con tres de la misma actividad no entra otra", () => {
    const bares = Array.from({ length: 4 }, () => lugar("bar"));
    const noche = { c: { inicio: { fecha: DOMINGO, minuto: hhmm(20) } } };
    const r = consultar("noche_fuera", [["bar", lugar("bar")]], "bar", [lugar("antro"), ...bares], noche);
    expect(r.alternativas.map((a) => a.mismaActividad)).toEqual([true, true, true]);
  });

  test("nunca cambia de propósito: la ranura de comida no admite un café", () => {
    const plan: [string, Lugar][] = [["diversion", billar], ["comida", lugar("restaurante")]];
    expect(consultar("salida_diversion", plan, "comida", [lugar("cafeteria_neveria")])).toMatchObject({ alternativas: [], motivo: "agotado" });
  });

  test("el contextual autorizado queda detrás del recomendable de la misma actividad", () => {
    const [boliche, arcade] = [lugar("boliche", { ref: "denue:z" }), lugar("arcade", { ref: "denue:a", estado: "contextual" })];
    for (const semilla of SEMILLAS) {
      const r = consultar("salida_diversion", plan, "diversion", [arcade, boliche], { semilla });
      expect(nuevas(r, "diversion")).toEqual(["denue:z", "denue:a"]);
    }
  });

  test("no ofrece el lugar actual ni otro del itinerario", () => {
    const [parque, otroParque] = [lugar("parque"), lugar("parque")];
    const restaurante = lugar("restaurante");
    const r = consultar("paseo_y_comida", [["paseo", parque], ["comida", restaurante]], "paseo", [otroParque]);
    expect(nuevas(r, "paseo")).toEqual([otroParque.ref]);
  });
});

describe("el itinerario completo", () => {
  const parque = lugar("parque");
  const cafe = lugar("cafeteria_neveria", { ...alNorte(0), horarios: [horario(todosLosDias([[hhmm(9), hhmm(14, 50)]]))] });
  const comida = lugar("restaurante");
  const plan: [string, Lugar][] = [["paseo", parque], ["comida", comida], ["cafe", cafe]];

  test.each([
    // 2 km al sur del parque: solo, a 2 km; hasta el café, 4.5 km.
    ["queda lejos de la siguiente parada", { ...alNorte(-2) }, "distancia_excesiva", { fecha: DOMINGO, minuto: hhmm(11) }, 2.5],
    // 1 km: diez minutos de ida y diez de vuelta; el café ya no llega a su mínimo antes de cerrar.
    ["retrasa la siguiente parada hasta después del cierre", { ...alNorte(1) }, "horario_incompatible", { fecha: DOMINGO, minuto: hhmm(12) }, 0],
  ] as const)("un reemplazo válido por sí solo que %s se descarta", (_, donde, codigo, inicio, cafeKm) => {
    const candidato = lugar("restaurante", donde);
    const posterior = lugar("cafeteria_neveria", { ...alNorte(cafeKm), horarios: cafe.horarios });
    expect(nuevas(consultar("salir_a_comer", [["comida", comida]], "comida", [candidato], { c: { inicio } }), "comida"))
      .toEqual([candidato.ref]);
    const completo: [string, Lugar][] = [["paseo", parque], ["comida", comida], ["cafe", posterior]];
    const evaluacion = evaluar(
      { plantilla: PLANTILLAS.find((p) => p.id === "paseo_y_comida")!, actividades: [parque, candidato, posterior].map((l, i) => ({ ranura: completo[i]![0], lugar: l })) },
      contexto({ inicio }),
    );
    expect(evaluacion.hallazgos.map((h) => h.codigo)).toContain(codigo);
    expect(consultar("paseo_y_comida", completo, "comida", [candidato], { c: { inicio } })).toMatchObject({ alternativas: [], motivo: "agotado" });
  });

  test("cambia solo la parada pedida y recalcula horarios, costos y avisos", () => {
    const conPrecio = lugar("mariscos", { precios: [precio()] });
    const [a] = consultar("paseo_y_comida", plan, "comida", [conPrecio]).alternativas;
    expect(a!.actividades.map((x) => x.lugar.ref)).toEqual([parque.ref, conPrecio.ref, cafe.ref]);
    expect(a!.inicio).toEqual({ fecha: DOMINGO, minuto: hhmm(12) });
    expect(a!.evaluacion.actividades[1]!.costo).toMatchObject({ estado: "publicado", minCentavos: 16_000 });
    expect(a!.evaluacion).toEqual(evaluar(
      { plantilla: PLANTILLAS.find((p) => p.id === "paseo_y_comida")!, actividades: a!.actividades },
      contexto({ inicio: { fecha: DOMINGO, minuto: hhmm(12) } }),
    ));
  });

  test("si se reemplaza el ancla, la experiencia pasa a identificarse por la nueva", () => {
    const otro = lugar("parque");
    expect(consultar("paseo_y_comida", plan, "paseo", [otro]).alternativas[0]!.ancla).toBe(otro.ref);
  });

  // Plan actual: parque 12:00–13:00, comida 13:05–14:20 y café 14:25–15:10. A 1 km el café empieza a las 14:35 y sigue
  // durando 45 minutos; a 2 km empezaría a las 14:45 y `evaluar` solo lo admite acortado a 35.
  test.each([
    ["antes de cerrar", { horarios: [horario(todosLosDias([[hhmm(9), hhmm(15, 20)]]))] }, {}],
    ["dentro del tiempo máximo", {}, { maxMinutos: 200 }],
  ])("una parada que se conserva puede llegar más tarde, pero no durar menos (%s)", (_, datos, c) => {
    const final = lugar("cafeteria_neveria", datos);
    const paradas: [string, Lugar][] = [["paseo", parque], ["comida", comida], ["cafe", final]];
    const [retrasa, acorta] = [lugar("restaurante", alNorte(1)), lugar("restaurante", alNorte(2))];

    const conAcortada = evaluar(
      { plantilla: PLANTILLAS.find((p) => p.id === "paseo_y_comida")!, actividades: [parque, acorta, final].map((l, i) => ({ ranura: paradas[i]![0], lugar: l })) },
      contexto({ inicio: { fecha: DOMINGO, minuto: hhmm(12) }, ...c }),
    );
    expect(conAcortada.valida).toBe(true);
    expect(conAcortada.actividades[2]!.tiempo!.duracionMin).toBe(35);

    const r = consultar("paseo_y_comida", paradas, "comida", [acorta, retrasa], { c });
    expect(nuevas(r, "comida")).toEqual([retrasa.ref]);
    expect(r.alternativas[0]!.evaluacion.actividades[2]!.tiempo).toMatchObject({ llegadaMin: hhmm(14, 35), duracionMin: 45 });
    expect(r.motivo).toBe("agotado");
  });

  // Aquí el café ya dura 25 de sus 45 minutos: se compara con el plan actual, no con la duración típica.
  test("una parada que ya estaba acortada no impide el reemplazo que la deja igual", () => {
    const otro = lugar("restaurante");
    const [a] = consultar("paseo_y_comida", plan, "comida", [otro]).alternativas;
    expect(a!.evaluacion.actividades[2]!.tiempo!.duracionMin).toBe(25);
  });

  test("una parada intermedia prefiere quedar cerca de la anterior y de la siguiente", () => {
    const lejos = lugar("cafeteria_neveria", alNorte(2));
    const paradas: [string, Lugar][] = [["paseo", parque], ["comida", comida], ["cafe", lejos]];
    const [cercaDeAmbas, cercaDeUna] = [lugar("restaurante", alNorte(1)), lugar("restaurante", alNorte(0.1))];
    for (const semilla of SEMILLAS) {
      const r = consultar("paseo_y_comida", paradas, "comida", [cercaDeUna, cercaDeAmbas], { semilla });
      expect(nuevas(r, "comida")).toEqual([cercaDeAmbas.ref, cercaDeUna.ref]);
    }
  });
});

describe("orden y topes", () => {
  const actual = lugar("restaurante");
  const plan: [string, Lugar][] = [["comida", actual]];

  test("con origen preciso, una sola parada se ordena por cercanía al origen", () => {
    const c = { origen: { tipo: "gps" as const, lat: 22.25, lon: -97.86, radioKm: 5 } };
    const [cerca, lejos] = [lugar("restaurante", alNorte(0.2)), lugar("restaurante", alNorte(2))];
    for (const semilla of SEMILLAS) {
      expect(nuevas(consultar("salir_a_comer", plan, "comida", [lejos, cerca], { semilla, c }), "comida")).toEqual([cerca.ref, lejos.ref]);
    }
  });

  test("la misma semilla da lo mismo aunque los candidatos lleguen en otro orden", () => {
    const otros = Array.from({ length: 12 }, () => lugar("restaurante"));
    expect(nuevas(consultar("salir_a_comer", plan, "comida", [...otros].reverse()), "comida"))
      .toEqual(nuevas(consultar("salir_a_comer", plan, "comida", otros), "comida"));
  });

  test("si el presupuesto de evaluaciones deja candidatos, no se afirma agotamiento", () => {
    const cerrados = [lugar("restaurante", { horarios: [horario(todosLosDias([]))] }), lugar("restaurante", { horarios: [horario(todosLosDias([]))] })];
    expect(consultar("salir_a_comer", plan, "comida", cerrados, { evaluaciones: 1 })).toMatchObject({ motivo: "limite_de_busqueda", evaluaciones: 1 });
    expect(consultar("salir_a_comer", plan, "comida", cerrados)).toMatchObject({ motivo: "agotado", evaluaciones: 2 });
  });
});
