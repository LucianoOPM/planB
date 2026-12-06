// Casos críticos de la detección de coincidencias, con datos sintéticos.
import { describe, expect, test } from "bun:test";
import {
  clasificar, compararDireccion, normalizarTelefono, normalizarTexto, normalizarUrl, relacionCategoria, similitudNombre,
  type Evidencia, type Rec,
} from "../scripts/deduplicar/comparar";

describe("Normalización para comparar", () => {
  test("acentos, mayúsculas, puntuación y apóstrofos", () => {
    expect(normalizarTexto("Coctelería «Mariscos» del Golfo")).toBe("cocteleria mariscos del golfo");
    expect(normalizarTexto("Tacos Vero's & Más")).toBe("tacos veros y mas");
  });
  test("teléfono: últimos 10 dígitos; sin lada no se completa", () => {
    expect(normalizarTelefono("+52 833 000 0101")).toBe("8330000101");
    expect(normalizarTelefono("2133092")).toBeNull();
  });
  test("sitio web por dominio; redes por ruta completa", () => {
    expect(normalizarUrl("WWW.CINEPOLIS.COM")).toEqual({ tipo: "web", clave: "cinepolis.com" });
    expect(normalizarUrl("https://www.facebook.com/100000000000001?ref=x")).toEqual({ tipo: "red", clave: "facebook.com/100000000000001" });
    expect(normalizarUrl("https://www.facebook.com/")).toBeNull();
  });
});

describe("Similitud de nombres", () => {
  const s = (a: string, b: string, ga = false, gb = false) => similitudNombre(a, b, ga, gb);
  test("ignora giro y orden: nombres comerciales equivalentes", () => {
    expect(s("Pollos Asados Los Mayos", "MAYOS POLLOS").similitud).toBeGreaterThanOrEqual(0.8);
    expect(s("RESTAURANT DE MARISCOS SATURNO", "Saturno").similitud).toBe(1);
    expect(s("VeriDeli Tampico", "VERI DELI").similitud).toBeGreaterThanOrEqual(0.8);
  });
  test("el giro compartido no basta", () => {
    expect(s("COMEDOR ALMA", "COMEDOR MAGY").similitud).toBeLessThan(0.5);
    expect(s("CANTINA MANOLOS", "CANTINA EL OLIMPICO").similitud).toBeLessThan(0.5);
  });
  test("nombres genéricos, productos distintos, numeración y ubicación", () => {
    expect(s("TACOS SIN NOMBRE", "TACOS SIN NOMBRE", true, true).generico).toBe(true);
    expect(s("Gorditas Ampliación", "Hotdogs Ampliacion").productos_distintos).toBe(true);
    expect(s("Campo Villa Hermosa 1", "Campo Villa Hermosa 2").numeracion).toBe("distinta");
    expect(s("TAQUERIA EL MIRADOR", "Col. El Mirador").con_ubicacion).toBe(true);
  });
});

describe("Dirección y categoría", () => {
  const dir = (calle: string | null, numero: string | null, texto: string | null = null) => ({ texto, calle, numero, cp: null });
  test("misma calle y número; misma calle con otro número", () => {
    expect(compararDireccion(dir("AVENIDA HIDALGO", "5107"), dir(null, null, "Prol. Av. Hidalgo 5107"))).toBe("coincide");
    expect(compararDireccion(dir("CALLE AYUNTAMIENTO", "1007"), dir(null, null, "Ayuntamiento 602"))).toBe("numero_distinto");
  });
  test("categorías compatibles e incompatibles", () => {
    const r = (categoria: string, subcategoria: string) => ({ categoria, subcategoria }) as Rec;
    expect(relacionCategoria(r("comida", "restaurante"), r("vida_nocturna", "bar"))).toBe("compatible");
    expect(relacionCategoria(r("comida", "restaurante"), r("deporte", "gimnasio"))).toBe("incompatible");
  });
});

describe("Clasificación de pares", () => {
  const ev = (o: Partial<Evidencia> & { sim?: number; generico?: boolean }): Evidencia => ({
    nombre: { similitud: o.sim ?? 1, metodo: "palabras_distintivas", generico: o.generico ?? false, comunes: [],
      productos_distintos: false, numeracion: "sin_numero", con_ubicacion: false },
    distancia_m: 20, identificadores: [], direccion: "sin_datos", municipio: "igual", categoria: "misma_subcategoria",
    cadena: false, centro_comercial: null, misma_fuente: false, excluidos: 0, ...o,
  });
  const tel = [{ clave: "tel:8330000101", alcance: "especifico" as const }];

  test("nombre equivalente y cercanía: alta", () => {
    expect(clasificar(ev({}))?.nivel).toBe("alta");
  });
  test("un solo criterio no basta", () => {
    expect(clasificar(ev({ sim: 0.1, identificadores: tel }))).toEqual({ nivel: "ambigua", motivos: ["identificador_compartido_nombre_distinto"] });
    expect(clasificar(ev({ distancia_m: 600 }))?.nivel).toBe("ambigua"); // mismo nombre, lejos
    expect(clasificar(ev({ sim: 0.1, distancia_m: 0 }))).toBeNull(); // mismas coordenadas, nombres distintos
  });
  test("cadenas y sucursales: lejos y sin identificador, ambigua", () => {
    expect(clasificar(ev({ cadena: true, distancia_m: 80 }))?.nivel).toBe("probable");
    expect(clasificar(ev({ cadena: true, distancia_m: 190 }))?.motivos).toContain("cadena_lejana");
  });
  test("contradicciones degradan y quedan registradas", () => {
    expect(clasificar(ev({ categoria: "incompatible" }))).toMatchObject({ nivel: "ambigua", motivos: ["categorias_incompatibles"] });
    expect(clasificar(ev({ direccion: "numero_distinto" }))).toMatchObject({ nivel: "probable", motivos: ["direccion_numero_distinto"] });
    expect(clasificar(ev({ misma_fuente: true }))).toMatchObject({ nivel: "probable", motivos: ["interno_sin_corroboracion"] });
    expect(clasificar(ev({ misma_fuente: true, identificadores: tel }))?.nivel).toBe("alta");
  });
  test("nombres genéricos en el mismo punto: ambigua, nunca alta", () => {
    expect(clasificar(ev({ generico: true, distancia_m: 5 }))).toMatchObject({ nivel: "ambigua", motivos: ["nombre_generico", "nombres_genericos_mismo_punto"] });
  });
});
