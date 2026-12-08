// Lo que muestran la pantalla de ubicación y el selector (PRODUCTO §2.1), renderizado sin navegador.
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ResultadosPuntos } from "@components/BuscadorPuntos";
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
    expect(marcado).toContain("(se abre en otra pestaña)");
  });

  test("sin coincidencias se dice y se ofrece otra salida", () => {
    expect(html(<ResultadosPuntos coincidencias={[]} onElegir={nada} />)).toContain("Ningún punto se llama así. Prueba otro nombre o elige un municipio.");
  });
});

describe("pantalla de ubicación", () => {
  test("por preguntar: texto breve y una sola acción", () => {
    const marcado = pantalla("pedir");
    expect(marcado).toContain("¿Dónde andan?");
    expect(marcado).toContain("no se guarda ni viaja en enlaces");
    expect(marcado.match(/<button/g)).toHaveLength(1);
    expect(marcado).toContain("Usar mi ubicación");
  });

  test("obteniendo se anuncia", () => {
    expect(pantalla("obteniendo")).toContain('role="status"');
    expect(pantalla("obteniendo")).toContain("Buscando dónde están…");
  });

  test("denegado: se explica cómo activarlo y se puede buscar a mano", () => {
    const marcado = pantalla("denegado");
    expect(marcado).toContain("No tenemos permiso para ver tu ubicación.");
    expect(marcado).toContain("candado");
    expect(marcado).toContain('type="search"');
    expect(marcado).not.toContain("Intentar de nuevo");
  });

  test("no disponible: reintentar o buscar a mano", () => {
    const marcado = pantalla("no_disponible");
    expect(marcado).toContain("No pudimos obtener tu ubicación.");
    expect(marcado).toContain("Intentar de nuevo");
    expect(marcado).toContain('type="search"');
  });

  test("fuera de cobertura: se informa y se ofrece elegir, sin elegir por el usuario", () => {
    const marcado = pantalla("fuera");
    expect(marcado).toContain("Estás fuera de Tampico, Ciudad Madero y Altamira.");
    expect(marcado).toContain("No cambiamos tu ubicación.");
    expect(marcado).toContain("Elegir un punto");
  });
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
