// Prueba de concepto F6.6.1: las dos funciones puras de la muestra del mapa.
import { describe, expect, test } from "bun:test";
import { agruparCoincidentes, clasificarError } from "@muestra/mapa";

describe("agruparCoincidentes", () => {
  test("agrupa solo coordenadas idénticas y conserva el orden de aparición", () => {
    const a = { n: "a", lat: 22.2, lon: -97.8 };
    const b = { n: "b", lat: 22.3, lon: -97.8 };
    const c = { n: "c", lat: 22.2, lon: -97.8 };
    const cerca = { n: "d", lat: 22.2000001, lon: -97.8 };
    expect(agruparCoincidentes([a, b, c, cerca]).map((g) => g.map((p) => p.n))).toEqual([["a", "c"], ["b"], ["d"]]);
  });
});

describe("clasificarError", () => {
  test("distingue la falta de WebGL, las teselas y el estilo", () => {
    expect(clasificarError({ error: Object.assign(new Error("x"), { name: "GPUInitializationError" }) }).clase).toBe("sin_webgl");
    expect(clasificarError({ error: new Error("x"), sourceId: "openmaptiles", tile: {} }).clase).toBe("teselas");
    expect(clasificarError({ error: new Error("x") }).clase).toBe("estilo");
  });
});
