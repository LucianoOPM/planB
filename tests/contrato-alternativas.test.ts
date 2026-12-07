// Contrato de la Action `alternativas`: qué se acepta antes de llamar al servicio. Puras, sin base. Las condiciones de
// búsqueda son las de `generar` (contrato-generar.test.ts); aquí, solo que se reutilizan y lo propio de la consulta.
import { afterAll, beforeAll, describe, expect, setSystemTime, test } from "bun:test";
import { peticionAlternativas } from "@contratos/alternativas";

/** Domingo 6 de diciembre de 2026, 09:00 en Monterrey. */
const AHORA = new Date("2026-12-06T15:00:00Z");
beforeAll(() => void setSystemTime(AHORA));
afterAll(() => void setSystemTime());

const HOY = "2026-12-06";
const MANANA = "2026-12-07";
const exposicion = { ranura: "exposicion", ref: "denue:1" };
const cafe = { ranura: "cafe", ref: "denue:2" };
const plan = { plantilla: "visita_cultural", actividades: [exposicion, cafe] };
const base = {
  presupuesto: { pesos: 500, modalidad: "total" }, personas: 2, origen: { tipo: "municipio", codigo: "038" },
  cuando: { modo: "indicada", fecha: MANANA, minuto: 720 },
  semilla: "s", plan, inicio: { fecha: MANANA, minuto: 720 }, ranura: "cafe",
};
const conError = (o: object) => {
  const r = peticionAlternativas.safeParse({ ...base, ...o });
  return r.success ? null : r.error.issues.map((i) => [i.path.join("."), i.code === "custom" ? i.params?.motivo : i.code]);
};
const acepta = (o: object = {}) => expect(conError(o)).toBeNull();

test("las condiciones de búsqueda, más semilla, plan, inicio y ranura", () => {
  expect(peticionAlternativas.parse(base)).toEqual({ ...base, menores: null, maxMinutos: null, caminando: false, intereses: [] } as never);
});

test.each(["presupuesto", "personas", "origen", "semilla", "plan", "inicio", "ranura"])("%s es obligatorio", (campo) => {
  expect(conError({ [campo]: undefined })?.[0]?.[0]).toBe(campo);
});

test.each([
  ["la memoria", { memoria: { semilla: "s", generacion: 1, experiencias: [], anclas: [] } }],
  ["un total", { total: 0 }],
  ["costos de una parada", { plan: { ...plan, actividades: [exposicion, { ...cafe, costo: 0 }] } }],
  ["el total del plan", { plan: { ...plan, total: {} } }],
  ["una hora de finalización", { inicio: { fecha: MANANA, minuto: 720, fin: 900 } }],
])("rechaza %s: el cliente no aporta datos ni cálculos", (_, o) => {
  expect(conError(o)?.[0]?.[1]).toBe("unrecognized_keys");
});

test.each([
  ["demasiadas personas", { personas: 21 }, "personas"],
  ["un radio no permitido", { origen: { tipo: "gps", lat: 22.25, lon: -97.86, radioKm: 2 } }, "origen.radioKm"],
  ["más menores que personas", { menores: 3 }, "menores"],
  ["un interés oculto", { intereses: ["eventos"] }, "intereses.0"],
  ["una fecha más allá del horizonte", { cuando: { modo: "propuesta", fecha: "2027-01-06" } }, "cuando.fecha"],
])("las condiciones tienen los límites de `generar`: %s", (_, o, ruta) => {
  expect(conError(o)?.[0]?.[0]).toBe(ruta);
});

describe("semilla", () => {
  test.each([["vacía", ""], ["desmedida", "s".repeat(65)]])("rechaza una %s", (_, semilla) => {
    expect(conError({ semilla })?.[0]?.[0]).toBe("semilla");
  });
});

describe("inicio según la modalidad", () => {
  const en = (cuando: object, fecha: string, minuto: number) => conError({ cuando, inicio: { fecha, minuto } });

  test("hora indicada: la misma fecha y el mismo minuto", () => {
    const cuando = { modo: "indicada", fecha: MANANA, minuto: 720 };
    expect(en(cuando, MANANA, 720)).toBeNull();
    expect(en(cuando, MANANA, 721)).toEqual([["inicio", "no_concuerda"]]);
    expect(en(cuando, HOY, 720)).toEqual([["inicio", "no_concuerda"]]);
  });

  test("una hora indicada ya pasada es coherente: la vigencia la juzga el servicio", () => {
    expect(en({ modo: "indicada", fecha: HOY, minuto: 0 }, HOY, 0)).toBeNull();
  });

  test.each([["visita_cultural", 660], ["paseo_y_comida", 750]])("fecha sin hora: la de la plantilla %s", (plantilla, minuto) => {
    const suyo = plantilla === "visita_cultural" ? plan : {
      plantilla, actividades: [{ ranura: "paseo", ref: "denue:1" }, { ranura: "comida", ref: "denue:2" }],
    };
    const con = (inicio: object) => conError({ cuando: { modo: "propuesta", fecha: MANANA }, plan: suyo, ranura: suyo.actividades[0]!.ranura, inicio });
    expect(con({ fecha: MANANA, minuto })).toBeNull();
    expect(con({ fecha: MANANA, minuto: minuto + 60 })).toEqual([["inicio", "no_concuerda"]]);
    expect(con({ fecha: HOY, minuto })).toEqual([["inicio", "no_concuerda"]]);
  });

  test("hoy, desde ahora: nunca posterior al momento actual", () => {
    const cuando = { modo: "hoy_ahora" };
    expect(en(cuando, HOY, 9 * 60)).toBeNull();
    expect(en(cuando, "2026-12-05", 1439)).toBeNull();
    expect(en(cuando, HOY, 9 * 60 + 1)).toEqual([["inicio", "futuro"]]);
    expect(en(cuando, MANANA, 0)).toEqual([["inicio", "futuro"]]);
  });

  test("el momento actual es el de Monterrey: el día cambia a las 06:00 UTC", () => {
    setSystemTime(new Date("2026-12-07T05:59:00Z")); // 23:59 del día 6
    expect(en({ modo: "hoy_ahora" }, MANANA, 0)).toEqual([["inicio", "futuro"]]);
    setSystemTime(new Date("2026-12-07T06:00:00Z"));
    expect(en({ modo: "hoy_ahora" }, MANANA, 0)).toBeNull();
    setSystemTime(AHORA);
  });

  test.each([
    ["un día que no existe", { fecha: "2026-12-32", minuto: 720 }, "inicio.fecha"],
    ["el minuto 1440", { fecha: MANANA, minuto: 1440 }, "inicio.minuto"],
    ["un minuto negativo", { fecha: MANANA, minuto: -1 }, "inicio.minuto"],
  ])("rechaza %s", (_, inicio, ruta) => {
    expect(conError({ inicio })?.[0]?.[0]).toBe(ruta);
  });
});

describe("plan y ranura", () => {
  const actividades = (...a: object[]) => ({ plan: { ...plan, actividades: a } });

  test("una opcional puede faltar", () => acepta({ ...actividades(exposicion), ranura: "exposicion" }));

  test.each([
    ["una plantilla que no existe", { plan: { ...plan, plantilla: "otra" } }, "plan.plantilla"],
    ["una ranura de otra plantilla", actividades(exposicion, { ranura: "bar", ref: "denue:2" }), "plan.actividades.1.ranura"],
    ["una ranura repetida", actividades(exposicion, exposicion), "plan.actividades.1.ranura"],
    ["un plan sin paradas", actividades(), "plan.actividades"],
    ["más paradas que ranuras tiene una plantilla", actividades(exposicion, cafe, cafe, cafe), "plan.actividades"],
    ["una referencia mal formada", actividades(exposicion, { ranura: "cafe", ref: "denue:\u0000" }), "plan.actividades.1.ref"],
  ])("rechaza %s", (_, o, ruta) => {
    expect(conError(o)?.[0]?.[0]).toBe(ruta);
  });

  test("sin una parada obligatoria no es un plan de la plantilla", () => {
    expect(conError(actividades(cafe))).toEqual([["plan.actividades", "falta_obligatoria"]]);
  });

  test("las paradas van en el orden de la plantilla", () => {
    expect(conError(actividades(cafe, exposicion))).toEqual([["plan.actividades", "fuera_de_orden"]]);
  });

  test.each(["comida", "inventada"])("la ranura pedida (%s) tiene que estar en el plan", (ranura) => {
    expect(conError({ ranura })).toEqual([["ranura", "no_esta_en_el_plan"]]);
  });
});
