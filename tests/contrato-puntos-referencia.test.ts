// Contrato de la Action `puntosReferencia`: no admite ningún parámetro y devuelve solo lo público de cada punto.
import { expect, test } from "bun:test";
import { peticionPuntosReferencia, respuestaPuntosReferencia } from "@contratos/puntos-referencia";

test("la entrada es un objeto vacío", () => {
  expect(peticionPuntosReferencia.safeParse({}).success).toBe(true);
});
test.each([
  ["una clave de más", { texto: "parque" }],
  ["nulo", null],
  ["sin entrada", undefined],
  ["un arreglo", []],
  ["un texto", "parque"],
])("rechaza %s", (_, entrada) => {
  expect(peticionPuntosReferencia.safeParse(entrada).success).toBe(false);
});

test("de cada punto salen ref, nombre, subcategoría, municipio, coordenadas y dirección, sin el catálogo, en el orden recibido", () => {
  const publico = { nombre: "Parque Sintético", subcategoria: "parque", municipio: "038", lat: 22.25, lon: -97.86 };
  const interno = { catalogo: "osm" as const, ...publico };
  expect(respuestaPuntosReferencia([{ ref: "osm:node/2", ...interno, direccion: "Av. 1" }, { ref: "osm:node/1", ...interno, direccion: null }]))
    .toStrictEqual({ puntos: [{ ref: "osm:node/2", ...publico, direccion: "Av. 1" }, { ref: "osm:node/1", ...publico, direccion: null }] });
});
test("sin puntos, una lista vacía", () => {
  expect(respuestaPuntosReferencia([])).toStrictEqual({ puntos: [] });
});
