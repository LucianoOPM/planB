// Lógica de negocio del catálogo (src/features/plan/servicio.ts) con un repositorio falso inyectado: sin base de datos.
import { expect, test } from "bun:test";
import { SUBCATEGORIAS_DE_REFERENCIA, type PuntoReferencia } from "@plan/dominio/referencias";
import { CatalogoServicio } from "@plan/servicio";

const punto = (ref: string): PuntoReferencia => ({
  ref, catalogo: "osm", nombre: "Parque Sintético", subcategoria: "parque", municipio: "038", lat: 22.25, lon: -97.86,
});

test("pide al repositorio las subcategorías de referencia y une los puntos repetidos", async () => {
  let pedidas: string[] = [];
  const servicio = new CatalogoServicio({
    cargarPuntos: async (subcategorias) => {
      pedidas = subcategorias;
      return [punto("b"), punto("a")];
    },
  });
  expect((await servicio.puntosReferencia()).map((p) => p.ref)).toEqual(["a"]);
  expect(pedidas).toEqual(SUBCATEGORIAS_DE_REFERENCIA);
});
