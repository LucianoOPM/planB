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

test("de cada punto salen solo ref, nombre, subcategoría y municipio, en el orden recibido", () => {
  const interno = { catalogo: "osm" as const, nombre: "Parque Sintético", subcategoria: "parque", municipio: "038", lat: 22.25, lon: -97.86 };
  const publico = { nombre: "Parque Sintético", subcategoria: "parque", municipio: "038" };
  expect(respuestaPuntosReferencia([{ ref: "osm:node/2", ...interno }, { ref: "osm:node/1", ...interno }]))
    .toStrictEqual({ puntos: [{ ref: "osm:node/2", ...publico }, { ref: "osm:node/1", ...publico }] });
});
test("sin puntos, una lista vacía", () => {
  expect(respuestaPuntosReferencia([])).toStrictEqual({ puntos: [] });
});
