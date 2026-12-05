// Reglas críticas de la normalización con datos sintéticos (no del catálogo real).
import { describe, expect, test } from "bun:test";
import {
  actividadesOsm, clasificar, decidirEstado, mapearDenue, mapearOsm, mapearOverture, mapearSic, motivoNombre,
  type EntradaEstado,
} from "../scripts/normalizar/catalogo";
import { asignarMunicipio, coordenadas, crearMunicipio, decodificarLatin1, enPoligono, parsearCsv, ubicar } from "../scripts/normalizar/comun";

describe("CSV y codificación", () => {
  test("parsea comillas, comillas escapadas, saltos de línea internos, CRLF y campos vacíos", () => {
    const csv = 'a,b,c\r\n"1,5","dijo ""hola""",\r\n"línea\nsegunda",,x\n';
    expect(parsearCsv(csv)).toEqual([["a", "b", "c"], ["1,5", 'dijo "hola"', ""], ["línea\nsegunda", "", "x"]]);
  });
  test("ISO-8859-1 se decodifica byte a byte", () => {
    expect(decodificarLatin1(new Uint8Array([0x45, 0x4a, 0xc9, 0x52, 0x43, 0x49, 0x54, 0x4f, 0x20, 0xd1, 0xe1]))).toBe("EJÉRCITO Ñá");
  });
});

describe("Validación geográfica", () => {
  // Cuadrado con hueco y un segundo municipio contiguo (lon/lat).
  const a = crearMunicipio("001", "A", { type: "Polygon", coordinates: [
    [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]],
    [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]],
  ] });
  const b = crearMunicipio("002", "B", { type: "MultiPolygon", coordinates: [[[[10, 0], [20, 0], [20, 10], [10, 10], [10, 0]]]] });

  test("punto en polígono respeta huecos", () => {
    expect(enPoligono(2, 2, a.poligonos[0])).toBe(true);
    expect(enPoligono(5, 5, a.poligonos[0])).toBe(false);
    expect(enPoligono(11, 2, a.poligonos[0])).toBe(false);
  });
  test("asigna municipio por polígono, no por bbox", () => {
    expect(asignarMunicipio(2, 2, [a, b])).toBe("001");
    expect(asignarMunicipio(15, 5, [a, b])).toBe("002");
    expect(asignarMunicipio(5, 5, [a, b])).toBeNull(); // dentro del bbox de A, pero en el hueco
  });
  test("coordenadas en 0, vacías o fuera de rango no son válidas", () => {
    expect(coordenadas(0, 0)).toBeNull();
    expect(coordenadas("", "-97.8")).toBeNull();
    expect(coordenadas(95, 10)).toBeNull();
    expect(coordenadas("22.25", "-97.86")).toEqual({ lat: 22.25, lon: -97.86 });
  });
  test("ubicar distingue sin coordenadas y fuera de zona", () => {
    expect(ubicar(0, 0, [a]).ubicacion).toBe("sin_coordenadas");
    expect(ubicar(50, 50, [a]).ubicacion).toBe("fuera_de_zona");
    expect(ubicar(2, 2, [a])).toMatchObject({ ubicacion: "ok", municipio_cve: "001" });
  });
});

describe("Correspondencias", () => {
  test("DENUE por clase SCIAN", () => {
    expect(mapearDenue("722511")).toEqual({ destino: "comida/restaurante" });
    expect(mapearDenue("722514")).toEqual({ destino: "comida/tacos_antojitos" });
    expect(mapearDenue("721111")).toEqual({ excluido: "hospedaje" });
    expect(mapearDenue("713291")).toEqual({ excluido: "apuestas" });
    expect(mapearDenue("531113")).toEqual({ excluido: "salon_eventos" });
    expect(mapearDenue("462111")).toBeNull(); // supermercado: sin mapear a propósito
  });
  test("Overture por taxonomy.primary y jerarquía", () => {
    expect(mapearOverture("mexican_restaurant", ["food_and_drink", "restaurant", "latin_american_restaurant"])).toEqual({ destino: "comida/restaurante" });
    expect(mapearOverture("taco_restaurant", ["food_and_drink", "restaurant"])).toEqual({ destino: "comida/tacos_antojitos" });
    expect(mapearOverture("hotel", ["lodging", "hotel"])).toEqual({ excluido: "hospedaje" });
    expect(mapearOverture("casino", ["arts_and_entertainment", "gaming_venue", "casino"])).toEqual({ excluido: "apuestas" });
    expect(mapearOverture("beach", ["attractions_and_activities", "beach"])).toEqual({ destino: "aire_libre/playa", pendiente: "categoria_ruidosa_overture" });
    expect(mapearOverture("florist", ["retail", "florist"])).toBeNull();
  });
  test("OSM solo capa horizontal; agua con nombre", () => {
    expect(mapearOsm({ leisure: "park" })).toEqual({ destino: "aire_libre/parque" });
    expect(mapearOsm({ leisure: "pitch", sport: "soccer" })).toEqual({ destino: "deporte/instalacion_deportiva" });
    expect(mapearOsm({ natural: "water" })).toBeNull();
    expect(mapearOsm({ natural: "water", name: "Laguna X" })).toEqual({ destino: "aire_libre/area_natural" });
    expect(mapearOsm({ amenity: "restaurant", name: "X" })).toBeNull();
  });
  test("SIC por tabla; los eventos no son lugares", () => {
    expect(mapearSic("catedral")).toEqual({ destino: "patrimonio/templo" });
    expect(mapearSic("festival")).toBeNull();
  });
});

describe("Actividades", () => {
  test("la etiqueta sport de OSM da actividades explícitas", () => {
    expect(actividadesOsm({ sport: "soccer;basketball" })).toEqual([
      { clave: "practicar_futbol", tipo: "explicita", evidencia: "sport=soccer" },
      { clave: "practicar_basquetbol", tipo: "explicita", evidencia: "sport=basketball" },
    ]);
  });
  test("la categoría solo da una actividad inferida, sin condiciones comerciales", () => {
    expect(clasificar({ destino: "deporte/gimnasio" }, "SCIAN 713943").actividades)
      .toEqual([{ clave: "ejercitarse", tipo: "inferida", evidencia: "SCIAN 713943" }]);
    expect(clasificar({ excluido: "hospedaje" }, "x")).toMatchObject({ categoria: null, actividades: [] });
  });
});

describe("Estado de uso", () => {
  const base: EntradaEstado = { mapeo: { destino: "comida/restaurante" }, ubicacion: "ok", motivoNombre: null, nombre: "La Palapa" };
  const estado = (e: Partial<EntradaEstado>) => decidirEstado({ ...base, ...e });

  test("estado por defecto de la subcategoría", () => {
    expect(estado({})).toEqual({ estado: "recomendable", motivo: "subcategoria" });
    expect(estado({ mapeo: { destino: "cafe_postres/panaderia" } }).estado).toBe("contextual");
  });
  test("excluido gana a cualquier motivo de pendiente", () => {
    expect(estado({ mapeo: { excluido: "hospedaje" }, ubicacion: "sin_coordenadas", motivoNombre: "sin_nombre" }))
      .toEqual({ estado: "excluido", motivo: "hospedaje" });
  });
  test("nombre genérico y ubicación inválida mandan a pendiente", () => {
    expect(motivoNombre("TACOS Y TORTAS SIN NOMBRE")).toBe("nombre_generico");
    expect(motivoNombre("RESTAURANTES CON SERVICIO DE PREPARACION DE TACOS", "Restaurantes con servicio de preparación de tacos")).toBe("nombre_generico");
    expect(motivoNombre("  ")).toBe("sin_nombre");
    expect(estado({ motivoNombre: "nombre_generico" })).toEqual({ estado: "pendiente", motivo: "nombre_generico" });
    expect(estado({ ubicacion: "fuera_de_zona" })).toEqual({ estado: "pendiente", motivo: "fuera_de_zona" });
  });
  test("palabras como OFICINA mandan a pendiente, no a excluido", () => {
    expect(estado({ mapeo: { destino: "vida_nocturna/bar" }, nombre: "LA OFICINA BAR" })).toEqual({ estado: "pendiente", motivo: "posible_no_publico" });
  });
  test("templo pendiente salvo respaldo del SIC", () => {
    expect(estado({ mapeo: { destino: "patrimonio/templo" } })).toEqual({ estado: "pendiente", motivo: "templo_sin_respaldo_patrimonial" });
    expect(estado({ mapeo: { destino: "patrimonio/templo" }, respaldo: "respaldo_patrimonial_sic" })).toEqual({ estado: "recomendable", motivo: "respaldo_patrimonial_sic" });
  });
  test("confianza baja de Overture: pendiente, nunca excluido", () => {
    expect(estado({ pendienteFuente: "confianza_baja" })).toEqual({ estado: "pendiente", motivo: "confianza_baja" });
  });
});
