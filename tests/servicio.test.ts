// Lógica de negocio del catálogo (src/features/plan/servicio.ts) con un repositorio falso inyectado: sin base de datos.
import { expect, test } from "bun:test";
import { cobertura } from "@plan/dominio/cobertura";
import { SUBCATEGORIAS_DE_REFERENCIA, type PuntoReferencia } from "@plan/dominio/referencias";
import { CatalogoServicio } from "@plan/servicio";

const punto = (ref: string, o: Partial<PuntoReferencia> = {}): PuntoReferencia => ({
  ref, catalogo: "osm", nombre: "Parque Sintético", subcategoria: "parque", municipio: "038", lat: 22.25, lon: -97.86, direccion: null, ...o,
});
const cargarProveedores = async () => [];
const listar = async (...puntos: PuntoReferencia[]) =>
  (await new CatalogoServicio({ cargarProveedores, cargarPuntos: async () => puntos }).puntosReferencia()).map((p) => p.ref);

test("la atribución de los proveedores sale sin nombres internos de la base", async () => {
  const proveedor = { id: "overture", nombre: "Overture", edicion: null, consultado: null, licencia: "L", enlace: "https://ejemplo.invalid" };
  const servicio = new CatalogoServicio({
    cargarPuntos: async () => [],
    cargarProveedores: async () => [{ ...proveedor, atribucion: "Datos de los proveedores de cada registro (place_source_datasets)." }],
  });
  expect(await servicio.proveedores()).toEqual([{ ...proveedor, atribucion: "Datos de los proveedores de cada registro." }]);
});

test("pide al repositorio las subcategorías de referencia y une los puntos repetidos", async () => {
  let pedidas: string[] = [];
  const servicio = new CatalogoServicio({
    cargarProveedores,
    cargarPuntos: async (subcategorias) => {
      pedidas = subcategorias;
      return [punto("b"), punto("a")];
    },
  });
  expect((await servicio.puntosReferencia()).map((p) => p.ref)).toEqual(["a"]);
  expect(pedidas).toEqual(SUBCATEGORIAS_DE_REFERENCIA);
});

test("orden por nombre en español, luego municipio y referencia, llegue como llegue", async () => {
  const puntos = [
    punto("a", { nombre: "Zoológico" }),
    punto("f", { nombre: "Museo", municipio: "009", lat: 22.27 }),
    punto("e", { nombre: "Museo", municipio: "003", lat: 22.26 }),
    punto("c", { nombre: "Museo", municipio: "003" }),
    punto("d", { nombre: "árbol" }),
    punto("b", { nombre: "Ñandú" }),
  ];
  const esperado = ["d", "c", "e", "f", "b", "a"];
  expect(await listar(...puntos)).toEqual(esperado);
  expect(await listar(...[...puntos].reverse())).toEqual(esperado);
});

test("la dirección sale sin marcadores inútiles", async () => {
  const servicio = new CatalogoServicio({ cargarProveedores, cargarPuntos: async () => [punto("a", { direccion: "CALLE NINGUNO SN, ZONA CENTRO" })] });
  expect((await servicio.puntosReferencia()).map((p) => p.direccion)).toEqual(["ZONA CENTRO"]);
});

test("los puntos fuera de cobertura no se listan", async () => {
  expect(await listar(punto("a", { lat: 19.43, lon: -99.13 }), punto("b"))).toEqual(["b"]);
});

test("un repetido fuera de cobertura no arrastra al que está dentro", async () => {
  let lon = -97.86;
  while (cobertura({ lat: 22.25, lon: lon - 0.0005 })) lon -= 0.0005; // borde poniente de la zona: pasos de ≈ 50 m
  expect(await listar(punto("a", { lon: lon - 0.0005 }), punto("b", { lon }))).toEqual(["b"]);
});

test("un catálogo sin puntos elegibles da una lista vacía", async () => {
  expect(await listar()).toEqual([]);
});
