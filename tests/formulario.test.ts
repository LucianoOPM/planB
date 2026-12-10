// Borrador del formulario (PRODUCTO §2.1): cómo se vuelve una solicitud y qué se avisa junto a cada campo.
import { describe, expect, test } from "bun:test";
import { peticionGenerar } from "@contratos/generar";
import { type Borrador, BORRADOR_INICIAL, componer, equivalencia, erroresDelServidor, leerPesos, resumenOpciones } from "@lib/formulario";

const municipio = { tipo: "municipio", codigo: "038" } as const;
const punto = { tipo: "punto", ref: "denue:a1", nombre: "Plaza de Armas" } as const;
const borrador = (o: Partial<Borrador> = {}): Borrador => ({ ...BORRADOR_INICIAL, presupuesto: "800", ...o });
const condiciones = (o: Partial<Borrador> = {}, ubicacion: Parameters<typeof componer>[1] = municipio) => {
  const r = componer(borrador(o), ubicacion);
  if (!r.condiciones) throw new Error(JSON.stringify(r.errores));
  return r.condiciones;
};
const errores = (o: Partial<Borrador>) => componer(borrador(o), municipio).errores;

describe("solicitud", () => {
  test("lo predeterminado: una persona, Sorpréndeme, hoy desde ahora, sin límite de tiempo ni dato de menores", () => {
    expect(condiciones()).toEqual({
      presupuesto: { pesos: 800, modalidad: "total" }, personas: 1, menores: null, origen: { tipo: "municipio", codigo: "038" },
      cuando: { modo: "hoy_ahora" }, maxMinutos: null, caminando: false, intereses: [],
    });
  });

  test("el servidor acepta lo que compone el formulario", () => {
    const todo = condiciones({
      modalidad: "persona", personas: 3, intereses: ["comer", "noche"], menores: "si", cuantosMenores: 2,
      tiempo: "otra", horas: "2", minutos: "30", caminando: true, radioKm: 5,
    }, punto);
    expect(peticionGenerar.safeParse(todo).success).toBe(true);
    expect(todo).toMatchObject({ menores: 2, maxMinutos: 150, origen: { tipo: "punto", ref: "denue:a1", radioKm: 5 } });
  });

  test("el origen preciso lleva radio; el municipio, ni radio ni coordenadas", () => {
    expect(condiciones({ radioKm: 10 }, { tipo: "gps", lat: 22.2, lon: -97.8, municipio: "038" }).origen)
      .toEqual({ tipo: "gps", lat: 22.2, lon: -97.8, radioKm: 10 });
    expect(condiciones({ radioKm: 10 }).origen).toEqual({ tipo: "municipio", codigo: "038" });
  });

  test("$0 es un presupuesto; vacío no", () => {
    expect(condiciones({ presupuesto: "0" }).presupuesto.pesos).toBe(0);
    expect(errores({ presupuesto: "" })).toEqual({ presupuesto: "Escribe un monto o toca «Busco algo sin gastar»." });
  });

  test("menores: sin indicar, ninguno y una cantidad son distintos", () => {
    expect(condiciones({ menores: "sin" }).menores).toBeNull();
    expect(condiciones({ menores: "no" }).menores).toBe(0);
    expect(condiciones({ personas: 2, menores: "si", cuantosMenores: 1 }).menores).toBe(1);
  });

  test("más menores que personas se avisa y no se corrige", () => {
    expect(errores({ personas: 1, menores: "si", cuantosMenores: 2 })).toEqual({ menores: "Hay 2 menores y solo 1 persona." });
  });

  test("los tres modos de fecha", () => {
    expect(condiciones({ cuando: "indicada", fecha: "2030-01-02", hora: "17:05" }).cuando).toEqual({ modo: "indicada", fecha: "2030-01-02", minuto: 1025 });
    expect(condiciones({ cuando: "propuesta", fecha: "2030-01-02", hora: "17:05" }).cuando).toEqual({ modo: "propuesta", fecha: "2030-01-02" });
    expect(errores({ cuando: "indicada" })).toEqual({ fecha: "Elige un día.", hora: "Elige una hora." });
    expect(errores({ cuando: "propuesta" })).toEqual({ fecha: "Elige un día." });
  });

  test("tiempo: una opción rápida, u otra entre 1 minuto y 12 horas", () => {
    expect(condiciones({ tiempo: 180 }).maxMinutos).toBe(180);
    expect(condiciones({ tiempo: "otra", horas: "", minutos: "45" }).maxMinutos).toBe(45);
    expect(errores({ tiempo: "otra" })).toEqual({ tiempo: "Escribe cuánto tiempo tienen." });
    expect(errores({ tiempo: "otra", horas: "0", minutos: "0" })).toEqual({ tiempo: "Escribe cuánto tiempo tienen." });
    expect(errores({ tiempo: "otra", horas: "13" })).toEqual({ tiempo: "El máximo son 12 horas." });
    expect(errores({ tiempo: "otra", horas: "1.5" })).toEqual({ tiempo: "Escribe horas y minutos en números enteros." });
  });

  test("el monto admite separadores de miles; no centavos, signos ni letras", () => {
    expect(["1,500", "$ 1 500", "01500"].map(leerPesos)).toEqual([1500, 1500, 1500]);
    expect(["800.50", "-5", "1e3", "mil", ""].map(leerPesos)).toEqual([null, null, null, null, null]);
    expect(errores({ presupuesto: "800.50" })).toEqual({ presupuesto: "Escribe pesos enteros, sin centavos." });
    expect(errores({ presupuesto: "250,000" })).toEqual({ presupuesto: "El máximo es $100,000." });
  });
});

describe("lo que se lee en pantalla", () => {
  test("equivalencia entre total y por persona", () => {
    expect(equivalencia("800", "total", 2)).toBe("$400 c/u");
    expect(equivalencia("800", "total", 3)).toBe("≈ $266.67 c/u");
    expect(equivalencia("800", "persona", 2)).toBe("$1,600 en total");
    expect(equivalencia("800", "total", 1)).toBe("");
    expect(equivalencia("", "total", 2)).toBe("");
  });

  test("resumen de las opciones avanzadas", () => {
    expect(resumenOpciones(borrador(), punto)).toBe("Hoy, desde ahora · hasta 3 km");
    expect(resumenOpciones(borrador({ cuando: "indicada", fecha: "2026-12-08", hora: "17:00", tiempo: 120, menores: "si", cuantosMenores: 1, caminando: true }), municipio))
      .toBe("Mar 8 dic, 17:00 · máx. 2 h · 1 menor · caminando");
  });

  test("los rechazos del servidor van al campo que dice su ruta", () => {
    expect(erroresDelServidor([{ path: ["cuando", "fecha"], params: { motivo: "fuera_de_horizonte" } }])).toEqual({ fecha: "Puedes buscar hasta 30 días adelante." });
    expect(erroresDelServidor([{ path: ["menores"] }])).toEqual({ menores: "No pueden ser más que las personas." });
    expect(erroresDelServidor([{ path: ["origen", "ref"] }])).toEqual({ general: "Vuelve a elegir desde dónde salen." });
    expect(erroresDelServidor([{ path: ["otra_cosa"] }, null])).toEqual({ general: "No pudimos revisar tu búsqueda. Revisa los datos." });
  });
});
