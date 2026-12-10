// Puntos de referencia: cuándo dos filas del catálogo son el mismo punto para elegirlo en un buscador.
import { expect, test } from "bun:test";
import { ESTADOS_USO } from "@db/vocabularios";
import { ESTADOS_DE_REFERENCIA, esPuntoDeReferencia, unificarPuntos, type PuntoReferencia } from "@plan/dominio/referencias";

const punto = (ref: string, o: Partial<PuntoReferencia> = {}): PuntoReferencia => ({
  ref, catalogo: "osm", nombre: "Parque Sintético", subcategoria: "parque", municipio: "038", lat: 22.25, lon: -97.86, direccion: null, ...o,
});
const refs = (...puntos: PuntoReferencia[]) => unificarPuntos(puntos).map((p) => p.ref);

test("sirven los recomendables y contextuales; un pendiente o un estado que no se haya admitido, no", () => {
  expect([...ESTADOS_DE_REFERENCIA]).toEqual(["recomendable", "contextual"]);
  const sirve = (estado: string) => esPuntoDeReferencia({ estado: estado as never, subcategoria: "parque", lat: 22.25, lon: -97.86 });
  expect([...ESTADOS_USO, "estado_nuevo"].filter(sirve)).toEqual(["recomendable", "contextual"]);
});
test("mismo nombre, tipo y a menos de 100 m: un solo punto, aunque cambien acentos, mayúsculas o el municipio", () => {
  expect(refs(punto("a"), punto("b", { nombre: "PARQUE  SINTETICO ", lat: 22.2505, municipio: "009" }))).toEqual(["a"]); // ≈ 56 m
});
test("el mismo nombre a más de 100 m son lugares distintos y se conservan", () => {
  expect(refs(punto("a"), punto("b", { lat: 22.2515 }))).toEqual(["a", "b"]); // ≈ 167 m
});
test("cerca pero con otro nombre, otro tipo u otro catálogo se conservan", () => {
  expect(refs(punto("a"), punto("b", { nombre: "Parque Otro" }), punto("c", { subcategoria: "plaza" }), punto("d", { catalogo: "principal" }))).toEqual(["a", "b", "c", "d"]);
});
test("el resultado no depende del orden de entrada", () => {
  expect(refs(punto("b", { lat: 22.2505 }), punto("a"))).toEqual(["a"]);
});
