// Lo que muestran la pantalla de ubicación y el selector (PRODUCTO §2.1), renderizado sin navegador.
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ResultadosPuntos, rotuloResultados } from "@components/BuscadorPuntos";
import ElegirUbicacion from "@components/ElegirUbicacion";
import PantallaUbicacion from "@components/PantallaUbicacion";
import type { EstadoUbicacion, Punto } from "@lib/ubicacion";

const html = renderToStaticMarkup;
const nada = () => {};
const punto = (o: Partial<Punto> = {}): Punto => ({
  ref: "denue:a", nombre: "Parque Metropolitano", subcategoria: "parque", municipio: "038", lat: 22.25, lon: -97.86, direccion: "Avenida Ejército 704", ...o,
});
const comunes = { puntos: { estado: "sin_pedir" } as const, cargar: nada, usarGps: nada, elegir: nada };
const pantalla = (intento: EstadoUbicacion["intento"]) => html(<PantallaUbicacion {...comunes} intento={intento} abrirSelector={nada} />);

describe("resultados de la búsqueda de puntos", () => {
  const marcado = html(<ResultadosPuntos coincidencias={[punto(), punto({ ref: "denue:b", direccion: null })]} onElegir={nada} />);

  test("los homónimos se distinguen con la dirección, sin inventar la que falta", () => {
    expect(marcado).toContain("Parque · Tampico");
    expect(marcado).toContain("Avenida Ejército 704");
    expect(marcado).toContain("Sin dirección registrada");
  });

  test("elegir es un botón y el mapa externo, un enlace aparte que abre otra pestaña", () => {
    expect(marcado.match(/<button type="button"/g)).toHaveLength(2);
    expect(marcado).not.toMatch(/<button(?:(?!<\/button>).)*<a /);
    expect(marcado).toContain('href="https://www.google.com/maps/search/?api=1&amp;query=22.25%2C-97.86"');
    expect(marcado).toContain('target="_blank" rel="noopener noreferrer"');
    // El nombre del enlace dice cuál de los homónimos abre.
    expect(marcado).toContain("Parque Metropolitano, Avenida Ejército 704 (se abre en otra pestaña)");
    expect(marcado).toContain("Parque Metropolitano (se abre en otra pestaña)");
  });

  test("sin coincidencias se dice y se ofrece otra salida", () => {
    expect(html(<ResultadosPuntos coincidencias={[]} onElegir={nada} />)).toContain("Ningún punto se llama así. Prueba otro nombre o elige un municipio.");
  });
});

describe("pantalla de ubicación", () => {
  const MUNICIPIOS = /Tampico<\/button>.*Ciudad Madero<\/button>.*Altamira<\/button>/;
  const botones = (marcado: string) => marcado.match(/<button/g)?.length ?? 0;

  test("por preguntar: texto breve, la acción principal y un acceso al selector, sin mandar a buscarlo", () => {
    const marcado = pantalla("pedir");
    expect(marcado).toContain("¿Dónde andan?");
    expect(marcado).toContain("no se guarda ni viaja en enlaces");
    expect(marcado).toContain("Usar mi ubicación");
    expect(marcado).toContain("También puedes elegir un punto o un municipio.</button>");
    expect(marcado).not.toContain("desde arriba");
    expect(botones(marcado)).toBe(2);
  });

  test("obteniendo se anuncia y no obliga a esperar", () => {
    const marcado = pantalla("obteniendo");
    expect(marcado).toContain('role="status"');
    expect(marcado).toContain("Buscando dónde están…");
    expect(marcado).toContain("Elegir sin esperar</button>");
  });

  test("denegado: se explica cómo activarlo y se elige a mano ahí mismo", () => {
    const marcado = pantalla("denegado");
    expect(marcado).toContain("No tenemos permiso para ver tu ubicación.");
    expect(marcado).toContain("permisos de ubicación de este sitio");
    expect(marcado).not.toContain("candado");
    expect(marcado).toContain('type="search"');
    expect(marcado).toMatch(MUNICIPIOS);
    expect(marcado).not.toContain("Intentar de nuevo");
  });

  test("no disponible: reintentar o elegir a mano", () => {
    const marcado = pantalla("no_disponible");
    expect(marcado).toContain("No pudimos obtener tu ubicación.");
    expect(marcado).toContain("Intentar de nuevo");
    expect(marcado).toContain('type="search"');
    expect(marcado).toMatch(MUNICIPIOS);
  });

  test("fuera de cobertura: se informa y se ofrece elegir, sin elegir por el usuario", () => {
    const marcado = pantalla("fuera");
    expect(marcado).toContain("Estás fuera de Tampico, Ciudad Madero y Altamira.");
    expect(marcado).toContain("No cambiamos tu ubicación.");
    expect(marcado).toContain('type="search"');
    expect(marcado).toMatch(MUNICIPIOS);
  });
});

test("con más de 30 coincidencias se dice que se muestra una parte", () => {
  expect(rotuloResultados(1)).toBe("Cerca de un punto · 1 resultado");
  expect(rotuloResultados(30)).toBe("Cerca de un punto · 30 resultados");
  expect(rotuloResultados(223)).toBe("Cerca de un punto · mostrando 30 de 223 resultados");
});

describe("selector", () => {
  const selector = (intento: EstadoUbicacion["intento"] = null) => html(<ElegirUbicacion {...comunes} intento={intento} />);

  test("ofrece el GPS, la búsqueda y los tres municipios, sin radio ni punto inventado", () => {
    const marcado = selector();
    expect(marcado).toContain("Usar mi ubicación");
    expect(marcado).toMatch(/Tampico<\/button>.*Ciudad Madero<\/button>.*Altamira<\/button>/);
    expect(marcado).toContain("Sin radio ni distancia al primer lugar.");
  });

  test("cuenta el fallo del GPS sin quitar la búsqueda manual", () => {
    expect(selector("fuera")).toContain("No cambiamos tu ubicación.");
    expect(selector("fuera")).toContain('type="search"');
  });

  test("carga y fallo de la lista de puntos", () => {
    const con = (estado: "cargando" | "fallo") => html(<ElegirUbicacion {...comunes} puntos={{ estado }} intento={null} />);
    expect(con("cargando")).toContain("Cargando los puntos…");
    expect(con("fallo")).toContain("No pudimos cargar los puntos.");
    expect(con("fallo")).toContain("Intentar de nuevo");
  });
});
