// El mapa (F6.6.2): lo comprobable sin navegador ni WebGL. El recorrido real está en el informe de la fase.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { ResultadosPuntos } from "@components/BuscadorPuntos";
import Mapa from "@components/Mapa";
import MapaDiferido from "@components/MapaDiferido";
import { ESTILO_DEL_MAPA, TEXTOS_DEL_MAPA } from "@config/mapa";
import { agruparCoincidentes, FALLOS, gravedad, motivoDeFallo, solicitud } from "@lib/mapa";
import type { Punto } from "@lib/ubicacion";

const html = renderToStaticMarkup;
const nada = () => {};
const punto = (o: Partial<Punto> = {}): Punto => ({ ref: "denue:a", nombre: "Plaza", subcategoria: "parque", municipio: "038", lat: 22.2, lon: -97.8, direccion: null, ...o });

describe("agruparCoincidentes", () => {
  test("agrupa solo coordenadas idénticas, sin moverlas, y conserva el orden de aparición", () => {
    const a = { n: "a", lat: 22.2, lon: -97.8 };
    const b = { n: "b", lat: 22.3, lon: -97.8 };
    const c = { n: "c", lat: 22.2, lon: -97.8 };
    const cerca = { n: "d", lat: 22.2000001, lon: -97.8 };
    expect(agruparCoincidentes([a, b, c, cerca]).map((g) => g.map((p) => p.n))).toEqual([["a", "c"], ["b"], ["d"]]);
    expect(agruparCoincidentes([a, c])[0]![1]).toBe(c);
  });
});

describe("fallos del mapa", () => {
  const sinWebgl = { error: Object.assign(new Error("x"), { name: "GPUInitializationError" }) };

  test("sin WebGL 2, o sin estilo antes de cargar, no hay mapa; una tesela suelta o un error posterior solo lo degradan", () => {
    expect(gravedad(sinWebgl, true)).toBe("total");
    expect(gravedad({ error: new Error("estilo") }, false)).toBe("total");
    expect(gravedad({ error: new Error("tesela"), tile: {} }, false)).toBe("parcial");
    expect(gravedad({ error: new Error("después de cargar") }, true)).toBe("parcial");
  });

  test("el motivo distingue WebGL, conexión y estilo", () => {
    expect(motivoDeFallo(sinWebgl, true)).toBe("sin_webgl");
    expect(motivoDeFallo({ error: new Error("x") }, false)).toBe("conexion");
    expect(motivoDeFallo({ error: new Error("x") }, true)).toBe("estilo");
  });

  test("solo la falta de WebGL 2 no admite reintento", () => {
    expect(Object.entries(FALLOS).filter(([, f]) => !f.reintentar).map(([k]) => k)).toEqual(["sin_webgl"]);
  });
});

describe("configuración cartográfica", () => {
  test("un solo estilo, Liberty, sin claves ni parámetros", () => {
    expect(ESTILO_DEL_MAPA).toBe("https://tiles.openfreemap.org/styles/liberty");
  });

  test("las solicitudes del mapa no envían Referer", () => {
    expect(solicitud("https://tiles.openfreemap.org/planet")).toEqual({ url: "https://tiles.openfreemap.org/planet", referrerPolicy: "no-referrer" });
  });

  test("cada texto traducido existe en la biblioteca instalada (una errata se ignoraría en silencio)", () => {
    const biblioteca = readFileSync("node_modules/maplibre-gl/dist/maplibre-gl.mjs", "utf8");
    for (const clave of Object.keys(TEXTOS_DEL_MAPA)) expect(biblioteca).toContain(`"${clave}"`);
  });
});

describe("mapa en el servidor y en el selector", () => {
  test("al montarse solo muestra la espera: la biblioteca se pide en el navegador, nunca al renderizar", () => {
    const marcado = html(<Mapa nombre="Mapa de prueba" puntos={[]} seleccion={null} elegir={nada} />);
    expect(marcado).toContain("Cargando el mapa…");
    expect(marcado).not.toContain("maplibre");
  });

  test("el mapa diferido no pide su módulo al renderizar en el servidor", () => {
    let pedido = false;
    const marcado = html(<MapaDiferido cargar={(): Promise<{ default: () => null }> => ((pedido = true), Promise.reject(new Error("no debe pedirse")))} />);
    expect(pedido).toBe(false);
    expect(marcado).toContain("Cargando el mapa…");
  });

  test("con el mapa abierto cada resultado lleva su número y un botón para ubicarlo; sin él, nada cambia", () => {
    const lista = [punto(), punto({ ref: "denue:b", direccion: "Calle 1" })];
    const con = html(<ResultadosPuntos coincidencias={lista} onElegir={nada} mapa={{ seleccion: "denue:b", ubicar: nada }} />);
    expect(con.match(/Ver en el mapa/g)).toHaveLength(2);
    expect(con).toContain('aria-pressed="true"');
    expect(html(<ResultadosPuntos coincidencias={lista} onElegir={nada} />)).not.toContain("Ver en el mapa");
  });
});
