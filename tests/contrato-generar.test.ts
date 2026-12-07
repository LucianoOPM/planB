// Contrato de la Action `generar` (src/features/contratos): qué se acepta antes de llamar al servicio. Puras, sin base.
import { afterAll, beforeAll, describe, expect, setSystemTime, test } from "bun:test";
import { INTERESES, LIMITES } from "@config/entrada";
import { PARAMETROS } from "@config/parametros";
import { peticionGenerar } from "@contratos/generar";
import { solicitudMayor } from "./fixtures-generar";

/** Domingo 6 de diciembre de 2026, 09:00 en Monterrey. */
beforeAll(() => void setSystemTime(new Date("2026-12-06T15:00:00Z")));
afterAll(() => void setSystemTime());

const HOY = "2026-12-06";
const base = {
  presupuesto: { pesos: 500, modalidad: "total" }, personas: 2, origen: { tipo: "municipio", codigo: "038" },
};
const conError = (o: object) => {
  const r = peticionGenerar.safeParse({ ...base, ...o });
  return r.success ? null : r.error.issues.map((i) => [i.path.join("."), i.code === "custom" ? i.params?.motivo : i.code]);
};
const acepta = (o: object = {}) => expect(conError(o)).toBeNull();

test("lo obligatorio es ubicación, presupuesto y personas; lo demás toma su valor inicial", () => {
  expect(peticionGenerar.parse(base)).toEqual({
    ...base, menores: null, cuando: { modo: "hoy_ahora" }, maxMinutos: null, caminando: false, intereses: [],
  } as never);
  for (const campo of ["presupuesto", "personas", "origen"] as const) {
    expect(conError({ [campo]: undefined })?.[0]?.[0]).toBe(campo);
  }
});

test.each([
  ["precios", { precios: [] }],
  ["un total", { total: 0 }],
  ["una semilla suelta", { semilla: "s" }],
  ["coordenadas en un punto de referencia", { origen: { tipo: "punto", ref: "denue:1", lat: 22.25, lon: -97.86 } }],
  ["un radio con solo municipio", { origen: { tipo: "municipio", codigo: "038", radioKm: 3 } }],
])("rechaza %s: el cliente no aporta datos ni cálculos (AC-16)", (_, o) => {
  expect(conError(o)?.[0]?.[1]).toBe("unrecognized_keys");
});

test("los límites aprobados (PRODUCTO §5)", () => {
  expect(LIMITES).toMatchObject({ personas: 20, pesos: 100_000, maxMinutos: 720, horizonteDias: 30, radiosKm: [1, 3, 5, 10, 20, 50] });
  expect(PARAMETROS.topes).toMatchObject({ generaciones: 20, experienciasEnMemoria: 60 });
  expect(LIMITES.radiosKm as readonly number[]).toContain(PARAMETROS.radioKmPredeterminado);
});

describe("fecha y hora", () => {
  const cuando = (o: object) => conError({ cuando: o });

  test("«hoy, desde ahora» no lleva fecha ni minuto: los pone el reloj del servidor", () => {
    acepta({ cuando: { modo: "hoy_ahora" } });
    expect(cuando({ modo: "hoy_ahora", fecha: HOY })?.[0]?.[1]).toBe("unrecognized_keys");
    expect(cuando({ modo: "hoy_ahora", minuto: 600 })?.[0]?.[1]).toBe("unrecognized_keys");
  });

  test("una hora indicada sin minuto está incompleta", () => {
    expect(cuando({ modo: "indicada", fecha: HOY })).toEqual([["cuando.minuto", "invalid_type"]]);
  });

  test("una hora indicada ya transcurrida no es un error de forma: la responde el servicio", () => {
    acepta({ cuando: { modo: "indicada", fecha: HOY, minuto: 9 * 60 - 1 } });
    acepta({ cuando: { modo: "indicada", fecha: "2026-12-05", minuto: 1439 } });
  });

  test.each(["2026-12-05", HOY, "2026-12-07"])("fecha sin hora %s: bien formada; si ya llegó, lo responde el servicio", (fecha) => {
    acepta({ cuando: { modo: "propuesta", fecha } });
  });

  test("horizonte de fechas, en los dos modos con fecha", () => {
    const ultima = "2027-01-05"; // hoy + 30
    const fuera = "2027-01-06";
    acepta({ cuando: { modo: "propuesta", fecha: ultima } });
    acepta({ cuando: { modo: "indicada", fecha: ultima, minuto: 0 } });
    expect(cuando({ modo: "propuesta", fecha: fuera })).toEqual([["cuando.fecha", "fuera_de_horizonte"]]);
    expect(cuando({ modo: "indicada", fecha: fuera, minuto: 0 })).toEqual([["cuando.fecha", "fuera_de_horizonte"]]);
  });

  test("hoy es el de Monterrey, no el de UTC", () => {
    setSystemTime(new Date("2026-12-07T03:00:00Z")); // 21:00 del día 6
    // Hoy + 31 en Monterrey; en UTC todavía sería hoy + 30.
    expect(cuando({ modo: "propuesta", fecha: "2027-01-06" })).toEqual([["cuando.fecha", "fuera_de_horizonte"]]);
    setSystemTime(new Date("2026-12-06T15:00:00Z"));
  });

  test.each([
    ["un día que no existe", { modo: "propuesta", fecha: "2026-12-32" }],
    ["otro formato", { modo: "propuesta", fecha: "07/12/2026" }],
    ["el minuto 1440", { modo: "indicada", fecha: "2026-12-07", minuto: 1440 }],
    ["un minuto con decimales", { modo: "indicada", fecha: "2026-12-07", minuto: 600.5 }],
    ["un modo desconocido", { modo: "manana" }],
  ])("rechaza %s", (_, o) => {
    expect(cuando(o)).not.toBeNull();
  });
});

describe("origen", () => {
  test.each([
    [{ tipo: "gps", lat: 22.25, lon: -97.86 }],
    [{ tipo: "gps", lat: 19.43, lon: -99.13, radioKm: 5 }], // fuera de cobertura lo decide el servicio
    [{ tipo: "punto", ref: "osm:node/1" }],
    [{ tipo: "punto", ref: "sic:museo:12", radioKm: 1 }],
    [{ tipo: "municipio", codigo: "999" }],
  ])("acepta %j", (origen) => acepta({ origen }));

  test.each([1, 3, 5, 10, 20, 50])("acepta un radio de %i km", (radioKm) => acepta({ origen: { tipo: "gps", lat: 22.25, lon: -97.86, radioKm } }));

  test.each([
    ["sin tipo", { lat: 22.25, lon: -97.86 }, "origen.tipo"],
    ["latitud imposible", { tipo: "gps", lat: 91, lon: 0 }, "origen.lat"],
    ["longitud como texto", { tipo: "gps", lat: 22, lon: "-97" }, "origen.lon"],
    ["radio cero", { tipo: "gps", lat: 22, lon: -97, radioKm: 0 }, "origen.radioKm"],
    ["un radio entre dos permitidos", { tipo: "gps", lat: 22, lon: -97, radioKm: 2 }, "origen.radioKm"],
    ["un radio mayor que el máximo", { tipo: "punto", ref: "denue:1", radioKm: 100 }, "origen.radioKm"],
    ["una referencia con un byte nulo", { tipo: "punto", ref: "denue:\u0000" }, "origen.ref"],
    ["una referencia con caracteres que el catálogo no usa", { tipo: "punto", ref: "denue:ñ" }, "origen.ref"],
    ["una referencia sin fuente", { tipo: "punto", ref: "123" }, "origen.ref"],
    ["una referencia desmedida", { tipo: "punto", ref: `denue:${"9".repeat(LIMITES.ref)}` }, "origen.ref"],
    ["un municipio que no es una clave", { tipo: "municipio", codigo: "Tampico" }, "origen.codigo"],
  ])("rechaza %s", (_, origen, ruta) => {
    expect(conError({ origen })?.[0]?.[0]).toBe(ruta);
  });
});

describe("presupuesto, grupo y tiempo", () => {
  test("$0 es válido, en las dos modalidades", () => {
    acepta({ presupuesto: { pesos: 0, modalidad: "total" } });
    acepta({ presupuesto: { pesos: 0, modalidad: "persona" } });
  });

  test("los máximos técnicos son válidos y no desbordan los centavos", () => {
    acepta({ presupuesto: { pesos: LIMITES.pesos, modalidad: "persona" }, personas: LIMITES.personas });
    expect(Number.isSafeInteger(LIMITES.pesos * 100 * LIMITES.personas)).toBe(true);
  });

  test.each([
    ["presupuesto negativo", { presupuesto: { pesos: -1, modalidad: "total" } }, "presupuesto.pesos"],
    ["presupuesto con decimales", { presupuesto: { pesos: 10.5, modalidad: "total" } }, "presupuesto.pesos"],
    ["presupuesto desmedido", { presupuesto: { pesos: LIMITES.pesos + 1, modalidad: "total" } }, "presupuesto.pesos"],
    ["presupuesto como texto", { presupuesto: { pesos: "500", modalidad: "total" } }, "presupuesto.pesos"],
    ["modalidad desconocida", { presupuesto: { pesos: 500, modalidad: "pareja" } }, "presupuesto.modalidad"],
    ["cero personas", { personas: 0 }, "personas"],
    ["media persona", { personas: 1.5 }, "personas"],
    ["demasiadas personas", { personas: LIMITES.personas + 1 }, "personas"],
    ["menores negativos", { menores: -1 }, "menores"],
    ["cero minutos", { maxMinutos: 0 }, "maxMinutos"],
    ["más de doce horas", { maxMinutos: LIMITES.maxMinutos + 1 }, "maxMinutos"],
    ["caminando como texto", { caminando: "si" }, "caminando"],
  ])("rechaza %s", (_, o, ruta) => {
    expect(conError(o)?.[0]?.[0]).toBe(ruta);
  });

  test("más menores que personas se rechaza sin corregirlo; los mismos, no", () => {
    expect(conError({ menores: 3 })).toEqual([["menores", "supera_personas"]]);
    acepta({ menores: 2 });
    acepta({ menores: 0 });
  });

  test("una duración corta no es un error", () => acepta({ maxMinutos: 1 }));
});

describe("intereses", () => {
  test("los ocho visibles", () => {
    expect(INTERESES).toHaveLength(8);
    acepta({ intereses: [...INTERESES] });
  });

  test.each([
    ["uno oculto", ["deporte"]],
    ["otro oculto", ["eventos"]],
    ["uno inventado", ["karaoke"]],
    ["más de los que hay", [...INTERESES, "comer"]],
  ])("rechaza %s", (_, intereses) => {
    expect(conError({ intereses })?.[0]?.[0]).toStartWith("intereses");
  });
});

describe("memoria", () => {
  const { experienciasEnMemoria, generaciones } = PARAMETROS.topes;
  const vista = { plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: "denue:1" }, { ranura: "cafe", ref: "denue:2" }] };
  const memoria = (o: object = {}) => ({ semilla: "s", generacion: 1, experiencias: [vista], anclas: ["denue:1"], ...o });
  const conMemoria = (o: object) => conError({ memoria: memoria(o) });

  test("la que devuelve el servidor, hasta sus topes", () => {
    acepta({ memoria: memoria() });
    acepta({ memoria: memoria({ generacion: generaciones, experiencias: Array(experienciasEnMemoria).fill(vista) }) });
    acepta({ memoria: memoria({ generacion: 1, experiencias: [], anclas: [] }) });
  });

  test("la solicitud válida más grande cabe en el límite de cuerpo de las Actions (64 KB)", () => {
    const mayor = solicitudMayor();
    acepta(mayor);
    expect(Buffer.byteLength(JSON.stringify({ ...base, ...mayor }))).toBeLessThan(64 * 1024);
  });

  test.each([
    ["más experiencias que el tope", { experiencias: Array(experienciasEnMemoria + 1).fill(vista) }, "memoria.experiencias"],
    ["más anclas que el tope", { anclas: Array(experienciasEnMemoria + 1).fill("denue:1") }, "memoria.anclas"],
    ["más generaciones que el tope", { generacion: generaciones + 1 }, "memoria.generacion"],
    ["generación negativa", { generacion: -1 }, "memoria.generacion"],
    ["sin semilla", { semilla: "" }, "memoria.semilla"],
    ["una semilla desmedida", { semilla: "s".repeat(LIMITES.semilla + 1) }, "memoria.semilla"],
    ["datos de un lugar", { precios: [] }, "memoria"],
    ["una plantilla que no existe", { experiencias: [{ ...vista, plantilla: "otra" }] }, "memoria.experiencias.0.plantilla"],
    ["una experiencia sin actividades", { experiencias: [{ ...vista, actividades: [] }], anclas: [] }, "memoria.experiencias.0.actividades"],
    [
      "una ranura de otra plantilla",
      { experiencias: [{ ...vista, actividades: [{ ranura: "bar", ref: "denue:1" }] }] },
      "memoria.experiencias.0.actividades.0.ranura",
    ],
    [
      "una ranura repetida",
      { experiencias: [{ ...vista, actividades: [vista.actividades[0], vista.actividades[0]] }] },
      "memoria.experiencias.0.actividades.1.ranura",
    ],
    ["un ancla que no salió en ninguna experiencia", { anclas: ["denue:1", "denue:9"] }, "memoria.anclas.1"],
  ])("rechaza %s", (_, o, ruta) => {
    expect(conMemoria(o)?.[0]?.[0]).toBe(ruta);
  });
});
