// Búsqueda de planes (dominio/generar.ts) y plantillas, con fixtures sintéticos: puras, sin base de datos.
import { describe, expect, test } from "bun:test";
import { PARAMETROS } from "@config/parametros";
import { PLANTILLAS } from "@config/plantillas";
import { evaluar } from "@plan/dominio/evaluar";
import type { Contexto } from "@plan/dominio/experiencia";
import { fnv1a, generarTanda, ordenarCandidatos, puedeEntrar, type Presentada, type Tanda } from "@plan/dominio/generar";
import { haversineKm } from "@plan/dominio/geografia";
import type { Lugar } from "@plan/dominio/lugar";
import { DOMINGO, alNorte, contexto, experiencia, hhmm, horario, lugar, precio, semana, todosLosDias } from "./fixtures-plan";

type Opciones = {
  /** Ids de plantilla; todas si se omite. */
  solo?: string[];
  /** Atajo: subcategorías que cubren un mismo interés. */
  afines?: string[];
  /** Subcategoría → intereses pedidos que cubre. */
  intereses?: Record<string, string[]>;
  previas?: Presentada[];
  anclas?: string[];
  c?: Partial<Contexto>;
  semilla?: string;
  topes?: Partial<typeof PARAMETROS.topes>;
  /** Por omisión entra toda opcional que quepa, para probar la combinación sin la regla de cuándo aporta. */
  opcionales?: typeof PARAMETROS.opcionales;
};
const SIEMPRE = { cercaKm: Infinity, probabilidad: 1 };
const tanda = (lugares: Lugar[], { solo, afines = [], intereses, previas, anclas, c = {}, semilla = "s", topes = {}, opcionales = SIEMPRE }: Opciones = {}) =>
  generarTanda({
    plantillas: PLANTILLAS.filter((p) => !solo || solo.includes(p.id)), lugares, semilla, previas, anclas,
    intereses: new Map(intereses ? Object.entries(intereses) : afines.map((s) => [s, ["i"]])),
    contexto: contexto({ inicio: { fecha: DOMINGO, minuto: hhmm(12) }, ...c }),
  }, { ...PARAMETROS, opcionales, topes: { ...PARAMETROS.topes, ...topes } });

const refs = (t: Tanda) => t.planes.map((p) => p.actividades.map((a) => a.lugar.ref));
const duraciones = (t: Tanda) => t.planes.map((p) => p.evaluacion.actividades.map((a) => a.tiempo!.duracionMin));
const cerrado = () => [horario(semana({ 6: [] }))];

describe("una opcional (Visita cultural)", () => {
  const solo = ["visita_cultural"];
  const museo = lugar("museo");
  const cafe = lugar("cafeteria_neveria");

  test("con 100 minutos gana el museo completo, aunque museo y café quepan recortados", () => {
    const t = tanda([museo, cafe], { solo, c: { maxMinutos: 100 } });
    expect(refs(t)).toEqual([[museo.ref]]);
    expect(t.planes[0]!.evaluacion.actividades[0]!.tiempo).toMatchObject({ duracionMin: 90, reducidaPor: null });
    expect(t.motivo).toBe("agotado");
  });

  test.each([
    [140, [[90, 45]]],
    [60, [[60]]],
    [30, []],
  ])("con %i minutos las duraciones son %j", (maxMinutos, esperadas) => {
    expect(duraciones(tanda([museo, cafe], { solo, c: { maxMinutos } }))).toEqual(esperadas);
  });

  test("si el café cabe, no se ofrece además la visita sin él", () => {
    const t = tanda([museo, cafe], { solo });
    expect(refs(t)).toEqual([[museo.ref, cafe.ref]]);
    expect(t.motivo).toBe("agotado");
  });

  test("otro café es otra combinación", () => {
    const otro = lugar("cafeteria_neveria");
    const t = tanda([museo, cafe, otro], { solo });
    expect(refs(t).map((r) => r.join()).sort()).toEqual([`${museo.ref},${cafe.ref}`, `${museo.ref},${otro.ref}`].sort());
    expect(t.motivo).toBe("agotado");
  });

  test("antes de omitir el café prueba otro", () => {
    const sinAbrir = lugar("cafeteria_neveria", { horarios: cerrado() });
    const lejano = lugar("cafeteria_neveria", alNorte(1));
    expect(refs(tanda([museo, sinAbrir, lejano], { solo }))).toEqual([[museo.ref, lejano.ref]]);
  });

  test("si ningún café es válido, queda el museo solo", () => {
    expect(refs(tanda([museo, lugar("cafeteria_neveria", alNorte(5))], { solo }))).toEqual([[museo.ref]]);
  });

  test("si un museo no es válido, prueba el siguiente", () => {
    expect(refs(tanda([lugar("museo", { horarios: cerrado() }), museo], { solo }))).toEqual([[museo.ref]]);
  });

  test("sin museos no hay plan: el café no basta", () => {
    expect(tanda([cafe], { solo })).toMatchObject({ planes: [], motivo: "agotado", plantillasSinCandidatos: ["visita_cultural"] });
  });
});

describe("dos opcionales (Recorrido por la ciudad)", () => {
  const solo = ["recorrido_ciudad"];
  // Monumento 45 min, parque 60 y restaurante 75, con 5 de traslado: 190 en total.
  const monumento = lugar("monumento");
  const parque = lugar("parque");
  const restaurante = lugar("restaurante");
  const todos = [monumento, parque, restaurante];

  test("sin límite van las dos", () => {
    expect(refs(tanda(todos, { solo }))).toEqual([[monumento.ref, parque.ref, restaurante.ref]]);
  });

  test("prueba cada omisión individual, y las dos que caben son planes", () => {
    const t = tanda(todos, { solo, c: { maxMinutos: 150 } });
    expect(refs(t)).toEqual([[monumento.ref, parque.ref], [monumento.ref, restaurante.ref]]);
    expect(t.motivo).toBe("agotado");
  });

  test("solo quita todas cuando ninguna omisión individual evita el recorte", () => {
    expect(refs(tanda(todos, { solo, c: { maxMinutos: 100 } }))).toEqual([[monumento.ref]]);
  });

  test("reevalúa el itinerario completo: omitir la intermedia puede dejar un tramo demasiado largo", () => {
    const a2km = lugar("parque", alNorte(2));
    const a4km = lugar("restaurante", alNorte(4));
    // Con interés en comer se intenta primero sin el parque: 4 km entre monumento y restaurante.
    const t = tanda([monumento, a2km, a4km], { solo, afines: ["restaurante"], c: { maxMinutos: 190 } });
    expect(refs(t)).toEqual([[monumento.ref, a2km.ref]]);
    expect(t.descartes.distancia_excesiva).toBeGreaterThan(0);
  });

  test("una opcional anterior puede ser lo que hace válido el plan (Noche fuera)", () => {
    const bar = lugar("bar", { horarios: [horario(todosLosDias([[hhmm(22), hhmm(26)]]))] });
    const cena = lugar("restaurante");
    const t = tanda([cena, bar], { solo: ["noche_fuera"], c: { inicio: { fecha: DOMINGO, minuto: hhmm(20, 30) } } });
    expect(refs(t)).toEqual([[cena.ref, bar.ref]]);
  });
});

describe("plantillas", () => {
  test.each(PLANTILLAS.map((p) => [p.id, p] as const))("%s arma un plan con sus ranuras obligatorias", (id, plantilla) => {
    const lugares = plantilla.ranuras.map((r) => lugar(r.subcategorias[0]!));
    const inicio = { fecha: DOMINGO, minuto: plantilla.hora };
    const [plan] = tanda(lugares, { solo: [id], c: { inicio } }).planes;
    expect(plan!.evaluacion.valida).toBe(true);
    expect(plan!.actividades.map((a) => a.ranura)).toEqual(plantilla.ranuras.map((r) => r.id));
  });

  test("cada itinerario sale de un solo catálogo", () => {
    const parqueOsm = lugar("parque", { catalogo: "osm", ref: "osm:node/1" });
    const parque = lugar("parque", alNorte(1));
    const restaurante = lugar("restaurante");
    const t = tanda([parqueOsm, parque, restaurante], { solo: ["paseo_y_comida"] });
    expect(refs(t)).toEqual([[parque.ref, restaurante.ref]]);
    expect(t.descartes.catalogos_mezclados).toBeUndefined();
  });

  test("el arcade contextual es solo respaldo de la diversión", () => {
    const cine = lugar("cine", { ref: "denue:cine" });
    const arcade = lugar("arcade", { ref: "denue:arcade", estado: "contextual" });
    expect(refs(tanda([arcade, cine], { solo: ["salida_diversion"] }))).toEqual([["denue:cine"], ["denue:arcade"]]);
  });

  const museoYCafe = [lugar("museo"), lugar("cafeteria_neveria")];

  test("sin hora indicada, cada plantilla propone la suya", () => {
    const t = tanda(museoYCafe, { c: { modo: "propuesta", esFutura: true, inicio: { fecha: DOMINGO, minuto: 0 } } });
    expect(t.planes.map((p) => [p.plantilla, p.inicio.minuto]).sort()).toEqual([["cafe_y_dulce", hhmm(17)], ["visita_cultural", hhmm(11)]]);
  });

  test("a las 23:30 se respeta la hora indicada y la visita cultural no entra", () => {
    const t = tanda(museoYCafe, { c: { inicio: { fecha: DOMINGO, minuto: hhmm(23, 30) } } });
    expect(t.planes.map((p) => p.plantilla)).toEqual(["cafe_y_dulce"]);
    expect(t.planes[0]!.inicio.minuto).toBe(hhmm(23, 30));
    expect(t.planes[0]!.evaluacion.actividades[0]!.tiempo!.inicioMin).toBe(hhmm(23, 30));
    expect(t.descartes.franja_poco_razonable).toBeGreaterThan(0);
  });

  test("a las 23:30, un centro comercial sin horario se ofrece como horario desconocido", () => {
    const [plan] = tanda([lugar("centro_comercial")], { c: { inicio: { fecha: DOMINGO, minuto: hhmm(23, 30) } } }).planes;
    expect(plan!.evaluacion.actividades[0]!.tiempo).toMatchObject({ inicioMin: hhmm(23, 30), horario: "desconocido" });
    expect(plan!.evaluacion.hallazgos.map((h) => h.codigo)).toContain("horario_desconocido");
  });
});

describe("orden", () => {
  const variado = () => [lugar("museo"), lugar("cafeteria_neveria"), lugar("restaurante"), lugar("parque"), lugar("cine"), lugar("bar")];

  test("los intereses ponen delante las plantillas afines sin excluir las demás", () => {
    for (const semilla of ["a", "b", "c", "d"]) {
      const t = tanda(variado(), { semilla, afines: ["museo"] });
      expect(t.planes[0]!.plantilla).toBe("visita_cultural");
      expect(t.planes).toHaveLength(3);
    }
  });

  test("los tres planes son de familias distintas y con lugares distintos", () => {
    const t = tanda(variado());
    const familias = t.planes.map((p) => PLANTILLAS.find((x) => x.id === p.plantilla)!.familia);
    expect(new Set(familias).size).toBe(3);
    expect(new Set(refs(t).map((r) => [...r].sort().join())).size).toBe(3);
    expect(t).toMatchObject({ motivo: null, pocaVariedad: false });
  });

  // A las 12:00 el parque está en franja preferente y el bar solo en admisible; en lo demás los dos planes empatan.
  test("a las 12:00 sin intereses, entre planes equivalentes gana el de la franja preferente", () => {
    const lugares = [lugar("bar"), lugar("parque")];
    for (const semilla of ["a", "b", "c", "d", "e", "f"]) {
      expect(tanda(lugares, { semilla }).planes.map((p) => p.plantilla)).toEqual(["paseo_aire_libre", "noche_fuera"]);
    }
  });

  test("también desempata entre plantillas de una misma familia", () => {
    const lugares = [lugar("restaurante"), lugar("cafeteria_neveria")];
    // A las 07:00 el café está en franja preferente y la comida solo en admisible.
    for (const semilla of ["a", "b", "c", "d", "e", "f"]) {
      const t = tanda(lugares, { semilla, c: { inicio: { fecha: DOMINGO, minuto: hhmm(7) } } });
      expect(t.planes.map((p) => p.plantilla)).toEqual(["cafe_y_dulce", "salir_a_comer"]);
    }
  });

  test("la franja preferente no pesa más que la variedad de familias", () => {
    const lugares = [lugar("restaurante"), lugar("cafeteria_neveria"), lugar("bar")];
    for (const semilla of ["a", "b", "c", "d", "e", "f"]) {
      const t = tanda(lugares, { semilla });
      expect(t.planes.map((p) => PLANTILLAS.find((x) => x.id === p.plantilla)!.familia)).toEqual(["comida", "noche", "comida"]);
    }
  });

  test("la franja preferente no pesa más que los intereses", () => {
    for (const semilla of ["a", "b", "c", "d", "e", "f"]) {
      const t = tanda([lugar("bar"), lugar("parque")], { semilla, afines: ["bar"] });
      expect(t.planes.map((p) => p.plantilla)).toEqual(["noche_fuera", "paseo_aire_libre"]);
    }
  });

  // Visita cultural y Salida de diversión: dos actividades cada una, de familias distintas y en franja preferente.
  const dosParejas = (km: number, boliche: Partial<Lugar>) =>
    [lugar("museo"), lugar("cafeteria_neveria"), lugar("boliche", boliche), lugar("restaurante", alNorte(km))];
  const solo = ["visita_cultural", "salida_diversion"];

  test("a igualdad de intereses y variedad, va primero el plan más compacto, aunque tenga más datos desconocidos", () => {
    for (const semilla of ["a", "b", "c", "d", "e", "f"]) {
      const t = tanda(dosParejas(2, { precios: [precio()] }), { solo, semilla });
      expect(t.planes.map((p) => p.plantilla)).toEqual(["visita_cultural", "salida_diversion"]);
    }
  });

  // 400 m cae en la misma banda que 0 m: no cuenta como menos compacto.
  test.each([
    ["precio", { precios: [precio()] }],
    ["horario", { horarios: [horario(todosLosDias([[hhmm(9), hhmm(23)]]))] }],
  ])("a igual compacidad, va primero el plan con un %s conocido", (_, boliche) => {
    for (const semilla of ["a", "b", "c", "d", "e", "f"]) {
      const t = tanda(dosParejas(0.4, boliche), { solo, semilla });
      expect(t.planes.map((p) => p.plantilla)).toEqual(["salida_diversion", "visita_cultural"]);
    }
  });

  // Una actividad frente a dos, con la misma proporción de datos desconocidos: empatan y decide la franja. El bar solo está
  // en franja admisible; con un conteo de desconocidos iría primero por ser más corto.
  test.each([
    ["todo desconocido", {}],
    ["la mitad conocida", { precios: [precio()] }],
  ])("itinerarios de distinta longitud con %s empatan en certeza", (_, datos) => {
    const lugares = [lugar("bar", datos), lugar("museo", datos), lugar("cafeteria_neveria", datos)];
    for (const semilla of ["a", "b", "c", "d", "e", "f"]) {
      const t = tanda(lugares, { solo: ["noche_fuera", "visita_cultural"], semilla });
      expect(t.planes.map((p) => [p.plantilla, p.actividades.length])).toEqual([["visita_cultural", 2], ["noche_fuera", 1]]);
    }
  });

  test("la certeza pesa más que la franja preferente", () => {
    for (const semilla of ["a", "b", "c", "d", "e", "f"]) {
      const t = tanda([lugar("bar", { precios: [precio()] }), lugar("parque")], { semilla });
      expect(t.planes.map((p) => p.plantilla)).toEqual(["noche_fuera", "paseo_aire_libre"]);
    }
  });

  // Con las plantillas actuales no puede pasar; protege la regla si cambian.
  test("dos plantillas no repiten el mismo conjunto de lugares", () => {
    const cafe = PLANTILLAS.find((p) => p.id === "cafe_y_dulce")!;
    const t = generarTanda({
      plantillas: [cafe, { ...cafe, id: "otra" }], lugares: [lugar("cafeteria_neveria")], semilla: "s",
      contexto: contexto({ inicio: { fecha: DOMINGO, minuto: hhmm(12) } }),
    });
    expect(t.planes).toHaveLength(1);
  });

  test("con origen preciso va primero la banda más cercana", () => {
    const origen = { tipo: "gps" as const, lat: 22.25, lon: -97.86, radioKm: 5 };
    for (const semilla of ["a", "b", "c", "d"]) {
      const [cerca, lejos] = [lugar("restaurante", alNorte(0.2)), lugar("restaurante", alNorte(2))];
      expect(refs(tanda([lejos, cerca], { solo: ["salir_a_comer"], semilla, c: { origen } }))[0]).toEqual([cerca.ref]);
    }
  });

  test("la misma semilla da lo mismo aunque el catálogo llegue en otro orden", () => {
    const lugares = Array.from({ length: 20 }, () => lugar("restaurante"));
    const una = refs(tanda(lugares, { solo: ["salir_a_comer"] }));
    expect(refs(tanda([...lugares].reverse(), { solo: ["salir_a_comer"] }))).toEqual(una);
    expect(refs(tanda(lugares, { solo: ["salir_a_comer"], semilla: "otra" }))).not.toEqual(una);
  });
});

describe("topes y estados", () => {
  test("pocos resultados se entregan sin rellenar", () => {
    const t = tanda([lugar("museo"), lugar("museo")]);
    expect(t.planes).toHaveLength(2);
    expect(t).toMatchObject({ motivo: "agotado", pocaVariedad: true });
  });

  const dosCerrados = () => [lugar("restaurante", { horarios: cerrado() }), lugar("restaurante", { horarios: cerrado() })];

  test("si el presupuesto de evaluaciones deja combinaciones, no se afirma agotamiento", () => {
    const solo = ["salir_a_comer"];
    expect(tanda(dosCerrados(), { solo, topes: { evaluaciones: 1 } })).toMatchObject({ planes: [], motivo: "limite_de_busqueda", evaluaciones: 1 });
    expect(tanda(dosCerrados(), { solo })).toMatchObject({ planes: [], motivo: "agotado", evaluaciones: 2 });
  });

  test.each([
    ["candidatosPorOpcional", "visita_cultural", ["museo", "cafeteria_neveria", "cafeteria_neveria"]],
    ["candidatosPorRanura", "paseo_y_comida", ["parque", "restaurante", "restaurante"]],
  ] as const)("si %s recorta candidatos, la tanda incompleta es limite_de_busqueda", (tope, id, subcategorias) => {
    const t = tanda(subcategorias.map((s) => lugar(s)), { solo: [id], topes: { [tope]: 1 } });
    expect(t.motivo).toBe("limite_de_busqueda");
    expect(t.planes).toHaveLength(1);
  });

  test("una plantilla que no logra nada no consume el presupuesto de las demás", () => {
    const lugares = [...Array.from({ length: 30 }, () => lugar("restaurante", { horarios: cerrado() })), lugar("museo")];
    // Con interés en comer, «Salir a comer» va primero.
    const t = tanda(lugares, { solo: ["salir_a_comer", "visita_cultural"], afines: ["restaurante"], topes: { evaluaciones: 10, evaluacionesPorTurno: 2 } });
    expect(t.planes.map((p) => p.plantilla)).toEqual(["visita_cultural"]);
    expect(t.motivo).toBe("limite_de_busqueda");
  });

  test("con los topes reales, una plantilla se retoma turno tras turno mientras quede presupuesto global", () => {
    const { evaluacionesPorTurno } = PARAMETROS.topes;
    const cerrados = (n: number, subcategoria: string) => Array.from({ length: n }, () => lugar(subcategoria, { horarios: cerrado() }));
    // El único abierto está en una banda más lejana: se prueba al final, en el tercer turno de «Salir a comer».
    const abierto = lugar("restaurante", alNorte(2));
    const lugares = [...cerrados(2 * evaluacionesPorTurno + 50, "restaurante"), abierto, ...cerrados(300, "cafeteria_neveria")];
    const origen = { tipo: "gps" as const, lat: 22.25, lon: -97.86, radioKm: 5 };
    const t = tanda(lugares, { solo: ["salir_a_comer", "cafe_y_dulce"], c: { origen } });
    expect(refs(t)).toEqual([[abierto.ref]]);
    expect(t).toMatchObject({ motivo: "agotado", evaluaciones: 451 + 300 });
  });

  test("con $0 solo entra la gratuidad respaldada, y sin evaluar lo que no puede serlo", () => {
    const gratis = lugar("museo", { precios: [precio({ minCentavos: 0, maxCentavos: 0 })] });
    const lugares = [gratis, lugar("museo"), lugar("museo"), lugar("museo"), ...Array.from({ length: 5 }, () => lugar("cafeteria_neveria"))];
    const t = tanda(lugares, { c: { limiteCentavos: 0 } });
    expect(refs(t)).toEqual([[gratis.ref]]);
    expect(t).toMatchObject({ motivo: "agotado", evaluaciones: 1 });
    expect(t.planes[0]!.evaluacion.hallazgos.map((h) => h.codigo)).toContain("llegar_puede_costar");
    expect(tanda(lugares.slice(1), { c: { limiteCentavos: 0 } })).toMatchObject({ planes: [], motivo: "agotado", evaluaciones: 0 });
  });

  test("lo que no cabe en el tiempo máximo ni solo no se evalúa", () => {
    const t = tanda([lugar("museo"), lugar("restaurante")], { c: { maxMinutos: 30 } });
    expect(t).toMatchObject({ planes: [], motivo: "agotado", evaluaciones: 0 });
    expect(t.plantillasSinCandidatos).toContain("visita_cultural");
  });
});

/** Lo ya mostrado: la primera actividad obligatoria de cada experiencia es su ancla. */
const presentada = (plantilla: string, ...lugares: Lugar[]): Presentada => {
  const { ranuras } = PLANTILLAS.find((p) => p.id === plantilla)!;
  const actividades = lugares.map((l) => ({ ranura: ranuras.find((r) => r.subcategorias.includes(l.subcategoria!))!.id, lugar: l }));
  return { plantilla, actividades };
};
const conjuntos = (t: Tanda) => refs(t).map((r) => [...r].sort().join()).sort();
const SEMILLAS = ["a", "b", "c", "d", "e", "f"];

describe("memoria y escalera de novedad", () => {
  const unaMas = { planesPorTanda: 1 };

  test("una segunda tanda trae experiencias nuevas", () => {
    const lugares = ["museo", "cafeteria_neveria", "restaurante", "parque", "cine", "bar"].flatMap((s) => [lugar(s), lugar(s)]);
    const primera = tanda(lugares);
    const segunda = tanda(lugares, { previas: primera.planes, anclas: primera.planes.map((p) => p.ancla) });
    expect(segunda.planes).toHaveLength(3);
    expect(conjuntos(segunda).filter((c) => conjuntos(primera).includes(c))).toEqual([]);
  });

  test("el ancla es la primera ranura obligatoria, aunque no abra el itinerario", () => {
    const [bar, cena] = [lugar("bar"), lugar("restaurante")];
    expect(tanda([cena, bar], { solo: ["noche_fuera"] }).planes[0]!.ancla).toBe(bar.ref);
  });

  test("1: una plantilla no presentada va antes que repetir plantilla con otra ancla", () => {
    const [visto, otro, cafe] = [lugar("restaurante"), lugar("restaurante"), lugar("cafeteria_neveria")];
    for (const semilla of SEMILLAS) {
      const t = tanda([visto, otro, cafe], { semilla, topes: unaMas, previas: [presentada("salir_a_comer", visto)] });
      expect(refs(t)).toEqual([[cafe.ref]]);
    }
  });

  test("2: en la misma plantilla, un ancla de otra subcategoría va antes", () => {
    const [visto, igual, distinto] = [lugar("restaurante"), lugar("restaurante"), lugar("mariscos")];
    for (const semilla of SEMILLAS) {
      const t = tanda([visto, igual, distinto], { semilla, solo: ["salir_a_comer"], previas: [presentada("salir_a_comer", visto)] });
      expect(refs(t)).toEqual([[distinto.ref], [igual.ref]]);
    }
  });

  test("3 antes que 4: otra ancla va antes que un ancla ya mostrada en otra plantilla", () => {
    const [parque, visto, otro] = [lugar("parque"), lugar("restaurante"), lugar("restaurante")];
    const previas = [presentada("paseo_aire_libre", parque), presentada("salir_a_comer", visto)];
    for (const semilla of SEMILLAS) {
      const t = tanda([parque, visto, otro], {
        semilla, solo: ["salir_a_comer", "paseo_y_comida"], previas, anclas: [parque.ref, visto.ref],
      });
      expect(t.planes[0]!.actividades.map((a) => a.lugar.ref)).toEqual([otro.ref]);
      expect(t.planes[1]!.plantilla).toBe("paseo_y_comida");
    }
  });

  test("5: la misma ancla con otro complemento va al final, sin excluirse", () => {
    const [museo, otroMuseo, cafe, otroCafe] = [lugar("museo"), lugar("museo"), lugar("cafeteria_neveria"), lugar("cafeteria_neveria")];
    const previas = [presentada("visita_cultural", museo, cafe)];
    for (const semilla of SEMILLAS) {
      const t = tanda([museo, otroMuseo, cafe, otroCafe], { semilla, solo: ["visita_cultural"], previas });
      expect(t.planes[0]!.ancla).toBe(otroMuseo.ref);
      expect(t.planes.map((p) => p.ancla)).toContain(museo.ref);
      expect(conjuntos(t)).not.toContain([museo.ref, cafe.ref].sort().join());
    }
  });

  test("5 va detrás de cualquier experiencia nueva, aunque sea la afín al interés", () => {
    const [museo, cafe, otroCafe, parque] = [lugar("museo"), lugar("cafeteria_neveria"), lugar("cafeteria_neveria"), lugar("parque")];
    const t = tanda([museo, cafe, otroCafe, parque], {
      solo: ["visita_cultural", "paseo_aire_libre"], afines: ["museo"], topes: unaMas, previas: [presentada("visita_cultural", museo, cafe)],
    });
    expect(refs(t)).toEqual([[parque.ref]]);
  });

  test("una combinación ya mostrada no vuelve, ni se ofrece recortada de su opcional", () => {
    const [museo, cafe] = [lugar("museo"), lugar("cafeteria_neveria")];
    const t = tanda([museo, cafe], { solo: ["visita_cultural"], previas: [presentada("visita_cultural", cafe, museo)] });
    expect(t).toMatchObject({ planes: [], motivo: "agotado" });
  });

  test("con la misma semilla y memoria se repite el resultado aunque el catálogo llegue en otro orden", () => {
    const lugares = Array.from({ length: 12 }, () => lugar("restaurante"));
    const opciones = { solo: ["salir_a_comer"], previas: [presentada("salir_a_comer", lugares[0]!)] };
    expect(refs(tanda([...lugares].reverse(), opciones))).toEqual(refs(tanda(lugares, opciones)));
  });
});

describe("cobertura de intereses", () => {
  // «comer» lo cubren el restaurante y el boliche (otra familia); «postre», solo el café.
  const intereses = { restaurante: ["comer"], boliche: ["comer"], cafeteria_neveria: ["postre"] };
  const solo = ["salir_a_comer", "cafe_y_dulce", "salida_diversion"];
  const lugares = [lugar("restaurante"), lugar("boliche"), lugar("cafeteria_neveria")];
  const cubiertos = (t: Tanda) => t.planes.flatMap((p) => p.actividades.flatMap((a) => intereses[a.lugar.subcategoria as keyof typeof intereses]));

  test("un interés sin representar pesa más que la variedad de familias", () => {
    for (const semilla of SEMILLAS) {
      const t = tanda(lugares, { semilla, solo, intereses, topes: { planesPorTanda: 2 } });
      expect([...new Set(cubiertos(t))].sort()).toEqual(["comer", "postre"]);
    }
  });

  test("lo ya mostrado cuenta como representado", () => {
    const otro = lugar("restaurante");
    for (const semilla of SEMILLAS) {
      const t = tanda([...lugares, otro], {
        semilla, solo, intereses, topes: { planesPorTanda: 1 }, previas: [presentada("salir_a_comer", otro)],
      });
      expect(cubiertos(t)).toEqual(["postre"]);
    }
  });
});

describe("una opcional entra solo si aporta", () => {
  const solo = ["visita_cultural"];
  const muchas = Array.from({ length: 200 }, (_, i) => `o${i}`);
  const paradas = (lugares: Lugar[], opciones: Opciones) =>
    refs(tanda(lugares, { solo, opcionales: PARAMETROS.opcionales, ...opciones }))[0]!.length;

  test("si añade un interés que el resto no cubre, entra aunque esté lejos", () => {
    const lugares = [lugar("museo"), lugar("cafeteria_neveria", alNorte(1))];
    for (const semilla of SEMILLAS) {
      expect(paradas(lugares, { semilla, intereses: { museo: ["arte"], cafeteria_neveria: ["postre"] } })).toBe(2);
    }
  });

  test.each([
    ["sin intereses", {}],
    ["con el interés ya cubierto", { museo: ["arte"], cafeteria_neveria: ["arte"] }],
  ])("%s y a más de 500 m, no entra con ninguna semilla", (_, intereses) => {
    const lugares = [lugar("museo"), lugar("cafeteria_neveria", alNorte(0.6))];
    for (const semilla of muchas.slice(0, 20)) expect(paradas(lugares, { semilla, intereses })).toBe(1);
  });

  test("a 500 m o menos y sin interés nuevo, la semilla amplía cerca de la mitad de las experiencias", () => {
    const lugares = [lugar("museo"), lugar("cafeteria_neveria", alNorte(0.4))];
    const ampliadas = muchas.filter((semilla) => paradas(lugares, { semilla }) === 2).length;
    expect(ampliadas).toBeGreaterThan(80);
    expect(ampliadas).toBeLessThan(120);
    expect(muchas.map((semilla) => paradas(lugares, { semilla }))).toEqual(muchas.map((semilla) => paradas(lugares, { semilla })));
  });

  // Con un sorteo por candidato, bastaría con que hubiera varios cafés para que casi siempre entrara alguno.
  test("el sorteo es de la experiencia: más candidatos no la amplían más veces", () => {
    const museo = lugar("museo");
    const lugares = [museo, ...Array.from({ length: 5 }, () => lugar("cafeteria_neveria"))];
    const ampliadas = muchas.filter((semilla) => paradas(lugares, { semilla }) === 2).length;
    expect(ampliadas).toBeLessThan(120);
  });

  test("la cercanía se mide a la parada de al lado, también cuando la opcional va primero (Noche fuera)", () => {
    const lugares = [lugar("restaurante", alNorte(0.6)), lugar("bar")];
    for (const semilla of muchas.slice(0, 20)) expect(paradas(lugares, { semilla, solo: ["noche_fuera"] })).toBe(1);
  });
});

describe("a deshora y sin horario publicado no encabeza", () => {
  const a = (h: number, m = 0) => ({ inicio: { fecha: DOMINGO, minuto: hhmm(h, m) } });
  const abierto = [horario(todosLosDias([[hhmm(9), hhmm(26)]]))];
  const plantillas = (t: Tanda) => t.planes.map((p) => p.plantilla);

  test.each([["parque", "paseo_aire_libre"], ["monumento", "recorrido_ciudad"]])(
    "a las 23:30 un %s aparece, pero cede el primer lugar aunque tenga más datos conocidos", (subcategoria, id) => {
      const lugares = [lugar(subcategoria, { precios: [precio()] }), lugar("restaurante")];
      for (const semilla of SEMILLAS) expect(plantillas(tanda(lugares, { semilla, c: a(23, 30) }))).toEqual(["salir_a_comer", id]);
    });

  test("con horario publicado conserva su lugar", () => {
    const lugares = [lugar("parque", { precios: [precio()], horarios: abierto }), lugar("restaurante")];
    for (const semilla of SEMILLAS) {
      expect(plantillas(tanda(lugares, { semilla, c: a(23, 30) }))).toEqual(["paseo_aire_libre", "salir_a_comer"]);
    }
  });

  test("cuenta la hora de llegada a cada parada, no la de salida", () => {
    // A las 23:00 el bar está en franja preferente; tras cenar se llega pasada la medianoche, donde solo es admisible.
    const lugares = [lugar("restaurante"), lugar("bar"), lugar("cine")];
    for (const semilla of SEMILLAS) {
      const t = tanda(lugares, { semilla, solo: ["noche_fuera", "salida_diversion"], afines: ["bar"], c: a(23) });
      expect(plantillas(t)).toEqual(["salida_diversion", "noche_fuera"]);
    }
  });

  test("dentro de cada grupo se conserva el orden", () => {
    const lugares = [lugar("parque"), lugar("cafeteria_neveria", { precios: [precio()] }), lugar("restaurante")];
    for (const semilla of SEMILLAS) {
      const t = tanda(lugares, { semilla, c: a(22), solo: ["salir_a_comer", "cafe_y_dulce", "paseo_aire_libre"] });
      expect(plantillas(t)).toEqual(["salir_a_comer", "cafe_y_dulce", "paseo_aire_libre"]);
    }
  });

  test("si todos están así, queda el orden original con sus avisos", () => {
    const lugares = [lugar("parque"), lugar("cafeteria_neveria", { precios: [precio()] })];
    for (const semilla of SEMILLAS) {
      const t = tanda(lugares, { semilla, c: a(22) });
      expect(plantillas(t)).toEqual(["cafe_y_dulce", "paseo_aire_libre"]);
      for (const p of t.planes) expect(p.evaluacion.hallazgos.map((h) => h.codigo)).toContain("horario_desconocido");
    }
  });
});

// Ventana: desde las 19:00 hasta antes de las 06:00. En cada caso el plan afín encabezaría sin la regla.
describe("la ventana del orden nocturno", () => {
  const orden = (lugares: Lugar[], afin: string, c: Partial<Contexto>, solo?: string[]) =>
    SEMILLAS.map((semilla) => tanda(lugares, { semilla, afines: [afin], c, solo }).planes.map((p) => p.plantilla).join());
  const a = (h: number, m = 0) => ({ inicio: { fecha: DOMINGO, minuto: hhmm(h, m) } });
  const todos = (esperado: string) => SEMILLAS.map(() => esperado);

  // Al parque del recorrido se llega pasadas las 19:00 en los dos casos: solo cambia que la salida caiga en la ventana.
  test.each([
    ["18:59", 59, 18, "recorrido_ciudad,salir_a_comer"],
    ["19:00", 0, 19, "salir_a_comer,recorrido_ciudad"],
  ])("a las %s", (_, m, h, esperado) => {
    const lugares = [lugar("monumento"), lugar("parque"), lugar("restaurante")];
    expect(orden(lugares, "monumento", a(h, m), ["recorrido_ciudad", "salir_a_comer"])).toEqual(todos(esperado));
  });

  test("a las 18:00 manda el interés, aunque su plan esté a deshora", () => {
    expect(orden([lugar("bar"), lugar("restaurante")], "bar", a(18))).toEqual(todos("noche_fuera,salir_a_comer"));
  });

  // A las 18:00 la regla no actúa y los candidatos salen en el mismo orden: sirve de referencia.
  test("a las 03:00, con todos a deshora, queda el orden de la selección con sus avisos", () => {
    const lugares = [lugar("bar"), lugar("bar", { precios: [precio()] }), lugar("bar")];
    for (const semilla of SEMILLAS) {
      const t = tanda(lugares, { semilla, c: a(3) });
      expect(refs(t)).toEqual(refs(tanda(lugares, { semilla, c: a(18) })));
      expect(t.planes).toHaveLength(3);
      for (const p of t.planes) expect(p.evaluacion.hallazgos.map((h) => h.codigo)).toContain("horario_desconocido");
    }
  });

  test("a las 05:59 todavía actúa", () => {
    const cine = lugar("cine", { horarios: [horario(todosLosDias([[0, hhmm(24)]]))] });
    expect(orden([lugar("bar"), cine], "bar", a(5, 59))).toEqual(todos("salida_diversion,noche_fuera"));
  });

  test("a las 06:00 ya no", () => {
    expect(orden([lugar("restaurante"), lugar("cafeteria_neveria")], "restaurante", a(6))).toEqual(todos("salir_a_comer,cafe_y_dulce"));
  });

  test("con fecha sin hora no actúa: el minuto de la tanda es un relleno", () => {
    const c = { modo: "propuesta" as const, esFutura: true, inicio: { fecha: DOMINGO, minuto: 0 } };
    // El recorrido propone las 10:00 y llega a comer antes del mediodía, fuera de la franja preferente de la comida.
    const lugares = [lugar("monumento"), lugar("restaurante"), lugar("museo")];
    for (const semilla of SEMILLAS) {
      const t = tanda(lugares, { semilla, solo: ["recorrido_ciudad", "visita_cultural"], afines: ["monumento"], c });
      expect(t.planes.map((p) => p.plantilla)).toEqual(["recorrido_ciudad", "visita_cultural"]);
    }
  });
});

describe("colisión en el desempate por semilla (AC-28)", () => {
  // Dos refs reales cuya clave `semilla|ranura|ref` tiene el mismo FNV-1a de 32 bits (halladas por búsqueda).
  const a = lugar("restaurante", { ref: "denue:c138420" });
  const b = lugar("restaurante", { ref: "denue:c97916" });
  const ordenes = [[a, b], [b, a]];

  test("las claves colisionan de verdad", () => {
    expect(fnv1a(`s|comida|${a.ref}`)).toBe(fnv1a(`s|comida|${b.ref}`));
  });

  test.each(ordenes)("decide la ref, sin importar el orden de llegada", (...llegada) => {
    expect(ordenarCandidatos(llegada, "s", "comida", () => [])).toEqual([a, b]);
  });

  test.each(ordenes)("y la tanda sale en el mismo orden", (...llegada) => {
    expect(refs(tanda(llegada, { solo: ["salir_a_comer"] }))).toEqual([[a.ref], [b.ref]]);
  });
});

describe("el filtro previo no descarta lo que evaluar admite", () => {
  const cuesta = (min: number, max = min) => ({ precios: [precio({ minCentavos: min, maxCentavos: max })] });
  const museo = (o: Partial<Lugar> = {}) => lugar("museo", o);
  const cafe = (o: Partial<Lugar> = {}) => lugar("cafeteria_neveria", o);
  const origen = { tipo: "punto" as const, lat: 22.25, lon: -97.86 };
  const borde = alNorte(2);
  /** Radio que deja `borde` exactamente en la orilla. */
  const orilla = haversineKm(origen, borde);
  const enRadio = (radioKm: number) => ({ origen: { ...origen, radioKm } });

  // [caso, lugares, contexto, ¿válida para evaluar?, qué deja pasar el filtro]. Dos personas: el límite es para el grupo.
  test.each<[string, Lugar[], Partial<Contexto>, boolean, boolean[]]>([
    ["presupuesto justo", [museo(cuesta(10_000))], { limiteCentavos: 20_000 }, true, [true]],
    ["un centavo por persona de más", [museo(cuesta(10_001))], { limiteCentavos: 20_000 }, false, [false]],
    ["mínimo justo y máximo por encima", [museo(cuesta(10_000, 50_000))], { limiteCentavos: 20_000 }, true, [true]],
    ["dos paradas que suman el presupuesto", [museo(cuesta(6_000)), cafe(cuesta(4_000))], { limiteCentavos: 20_000 }, true, [true, true]],
    ["dos que caben por separado y no juntas", [museo(cuesta(6_000)), cafe(cuesta(4_001))], { limiteCentavos: 20_000 }, false, [true, true]],
    ["costo desconocido con presupuesto", [museo()], { limiteCentavos: 1 }, true, [true]],
    ["$0 con entrada gratuita confirmada", [museo(cuesta(0))], { limiteCentavos: 0 }, true, [true]],
    ["$0 con costo desconocido", [museo()], { limiteCentavos: 0 }, false, [false]],
    ["$0 con gratuidad solo posible", [museo(cuesta(0, 1))], { limiteCentavos: 0 }, false, [false]],
    ["en la orilla del radio", [museo(borde)], enRadio(orilla), true, [true]],
    ["dos paradas en la orilla", [museo(borde), cafe(borde)], enRadio(orilla), true, [true, true]],
    ["apenas fuera del radio", [museo(borde)], enRadio(orilla - 1e-9), false, [false]],
    ["el tiempo mínimo de la actividad", [museo()], { maxMinutos: 45 }, true, [true]],
    ["un minuto menos que el mínimo", [museo()], { maxMinutos: 44 }, false, [false]],
    ["dos mínimos y el traslado justos", [museo(), cafe()], { maxMinutos: 70 }, true, [true, true]],
    ["dos que caben por separado y no seguidas", [museo(), cafe()], { maxMinutos: 69 }, false, [true, true]],
    ["el municipio pedido", [museo({ municipio: "038" })], {}, true, [true]],
    ["otro municipio", [museo({ municipio: "009" })], {}, false, [false]],
    ["sin municipio", [museo({ municipio: null })], {}, false, [false]],
    ["otro municipio dentro del radio", [museo({ municipio: "009" })], enRadio(1), true, [true]],
  ])("%s", (_, lugares, o, valida, pasan) => {
    const c = contexto({ inicio: { fecha: DOMINGO, minuto: hhmm(12) }, ...o });
    expect(evaluar(experiencia(...lugares), c).valida).toBe(valida);
    expect(lugares.map((l) => puedeEntrar(l, c, PARAMETROS))).toEqual(pasan);
  });
});
