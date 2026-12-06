// Cobertura geográfica (AC-35, parte pura). La regla se prueba con geometría sintética; la copia versionada de los polígonos,
// con unos pocos puntos reales que fijan sus límites (docs/ARQUITECTURA.md §3.1, tolerancia costera).
import { describe, expect, test } from "bun:test";
import { cobertura } from "@plan/dominio/cobertura";
import { crearMunicipio } from "@plan/dominio/geografia";

const cuadro = (x0: number, y0: number, x1: number, y1: number) => ({ type: "Polygon", coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] });
// Dos municipios contiguos; el borde este de B es costa solo en su mitad norte (la mitad sur es, digamos, un río).
const geo = {
  zona: [crearMunicipio("A", "A", cuadro(-97.9, 22.2, -97.85, 22.4)), crearMunicipio("B", "B", cuadro(-97.85, 22.2, -97.8, 22.4))],
  costa: [[-97.8, 22.3], [-97.8, 22.4]],
};
const en = (lat: number, lon: number) => cobertura({ lat, lon }, geo);

describe("regla de cobertura", () => {
  test("dentro de un polígono, incluido cada lado del límite entre municipios", () => {
    expect(en(22.25, -97.8501)).toEqual({ municipio: "A", metodo: "poligono" });
    expect(en(22.25, -97.8499)).toEqual({ municipio: "B", metodo: "poligono" });
  });
  test("mar adentro a menos de 300 m de la costa: cubierto por tolerancia; más lejos, no", () => {
    expect(en(22.35, -97.798)).toEqual({ municipio: "B", metodo: "tolerancia_costera" }); // ≈ 206 m
    expect(en(22.35, -97.796)).toBeNull(); // ≈ 412 m
  });
  test("la tolerancia no se aplica junto a un borde que no es costa", () => {
    expect(en(22.25, -97.798)).toBeNull(); // al este, pero frente al tramo sur
    expect(en(22.401, -97.82)).toBeNull(); // al norte
    expect(en(22.35, -97.901)).toBeNull(); // al oeste: hay territorio de la zona al este
  });
  test("coordenadas no numéricas quedan fuera y el punto recibido no se modifica", () => {
    const punto = { lat: 25, lon: -100 };
    expect(cobertura(punto, geo)).toBeNull();
    expect(punto).toEqual({ lat: 25, lon: -100 });
    expect(en(Number.NaN, -97.85)).toBeNull();
    expect(en(22.35, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe("copia versionada de los polígonos del INEGI", () => {
  const municipio = (lat: number, lon: number) => cobertura({ lat, lon })?.municipio ?? null;
  test("los tres municipios", () => {
    expect([municipio(22.2152, -97.8579), municipio(22.2737, -97.8324), municipio(22.3933, -97.9384)]).toEqual(["038", "009", "003"]);
  });
  test("las tres playas del catálogo, sobre la costa, entran por tolerancia", () => {
    for (const [lat, lon, cve] of [[22.2897877, -97.8003962, "009"], [22.3713516, -97.8345917, "003"], [22.5130551, -97.8548548, "003"]] as const)
      expect(cobertura({ lat, lon })).toEqual({ municipio: cve, metodo: "tolerancia_costera" });
  });
  test("la tolerancia no alcanza el lado sur del Pánuco, Aldama ni otra ciudad", () => {
    // Puntos a unos 50 m del borde de la zona: sin restringir a la costa, la regla geométrica los aceptaría.
    for (const [lat, lon] of [[22.212, -97.8374], [22.23, -97.836], [22.25, -97.8142], [22.56, -97.868], [22.6, -97.9108], [25.6866, -100.3161]])
      expect(cobertura({ lat: lat!, lon: lon! })).toBeNull();
  });
});
