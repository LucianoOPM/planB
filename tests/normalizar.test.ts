// Reglas críticas de la normalización con datos sintéticos (no del catálogo real).
import { describe, expect, test } from "bun:test";
import {
  actividadesOsm, clasificar, decidirEstado, mapearDenue, mapearOsm, mapearOverture, mapearSic, motivoNombre, municipioPorTexto,
  type EntradaEstado,
} from "../scripts/normalizar/catalogo";
import {
  asignarMunicipio, coordenadas, crearMunicipio, decodificarLatin1, enPoligono, parsearCsv, toleranciaCostera, ubicar,
} from "../scripts/normalizar/comun";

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

describe("Tolerancia costera", () => {
  // Zona: franja de tierra al oeste de -97.79 (la costa); vecino al norte; mar al este.
  const zona = [crearMunicipio("009", "Madero", { type: "Polygon", coordinates: [[[-97.80, 22.25], [-97.79, 22.25], [-97.79, 22.26], [-97.80, 22.26], [-97.80, 22.25]]] })];
  const vecinos = [crearMunicipio("012", "Vecino", { type: "Polygon", coordinates: [[[-97.80, 22.26], [-97.78, 22.26], [-97.78, 22.27], [-97.80, 22.27], [-97.80, 22.26]]] })];
  // 0.002° de longitud a 22.255° ≈ 206 m; 0.004° ≈ 412 m.
  test("solo en el lado del mar y a ≤ 300 m", () => {
    expect(toleranciaCostera(-97.788, 22.255, zona, vecinos)).toEqual({ cve: "009", distancia_m: 206 });
    expect(toleranciaCostera(-97.786, 22.255, zona, vecinos)).toBeNull(); // más de 300 m
    expect(toleranciaCostera(-97.802, 22.255, zona, vecinos)).toBeNull(); // hay zona al este: no es mar
    expect(toleranciaCostera(-97.795, 22.2485, zona, vecinos)).toBeNull(); // al sur, sin borde al oeste
    const vecinoEnLaCosta = crearMunicipio("012", "Vecino", { type: "Polygon", coordinates: [[[-97.789, 22.252], [-97.785, 22.252], [-97.785, 22.258], [-97.789, 22.258], [-97.789, 22.252]]] });
    expect(toleranciaCostera(-97.788, 22.255, zona, [vecinoEnLaCosta])).toBeNull(); // dentro de otro municipio
  });
  test("exige categoría costera y municipio de la fuente coincidente; conserva coordenadas", () => {
    expect(ubicar(22.255, -97.788, zona, { vecinos, municipioFuente: "Ciudad Madero" }))
      .toEqual({ lat: 22.255, lon: -97.788, municipio_cve: "009", municipio_metodo: "tolerancia_costera", municipio_distancia_m: 206, ubicacion: "ok" });
    expect(ubicar(22.255, -97.788, zona, { vecinos, municipioFuente: "Pueblo Viejo" }).ubicacion).toBe("fuera_de_zona");
    expect(ubicar(22.255, -97.788, zona, null).ubicacion).toBe("fuera_de_zona"); // categoría no costera
    expect(ubicar(22.255, -97.795, zona).municipio_metodo).toBe("poligono");
  });
  test("municipio por texto exacto", () => {
    expect(municipioPorTexto("Cd. Madero")).toBe("009");
    expect(municipioPorTexto("Tampico Alto")).toBeNull();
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
    expect(mapearOverture("lottery_vendor", ["arts_and_entertainment", "gaming_venue", "lottery_vendor"])).toEqual({ excluido: "apuestas" });
    // Categorías que no establecen el tipo de lugar: pendiente sin categoría, no excluido.
    expect(mapearOverture("casino", ["arts_and_entertainment", "gaming_venue", "casino"])).toEqual({ destino: null, pendiente: "clasificacion_dudosa_overture" });
    expect(mapearOverture("amateur_sport_team", ["sports_and_recreation", "sport_team", "amateur_sport_team"])).toEqual({ destino: null, pendiente: "clasificacion_dudosa_overture" });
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
    expect(estado({})).toEqual({ estado: "recomendable", motivos: ["subcategoria"] });
    expect(estado({ mapeo: { destino: "cafe_postres/panaderia" } }).estado).toBe("contextual");
  });
  test("excluido gana a cualquier motivo de pendiente", () => {
    expect(estado({ mapeo: { excluido: "hospedaje" }, ubicacion: "sin_coordenadas", motivoNombre: "sin_nombre" }))
      .toEqual({ estado: "excluido", motivos: ["hospedaje", "sin_coordenadas", "sin_nombre"] });
  });
  test("nombre genérico y ubicación inválida mandan a pendiente", () => {
    expect(motivoNombre("TACOS Y TORTAS SIN NOMBRE")).toBe("nombre_generico");
    expect(motivoNombre("RESTAURANTES CON SERVICIO DE PREPARACION DE TACOS", "Restaurantes con servicio de preparación de tacos")).toBe("nombre_generico");
    expect(motivoNombre("  ")).toBe("sin_nombre");
    expect(estado({ motivoNombre: "nombre_generico" })).toEqual({ estado: "pendiente", motivos: ["nombre_generico"] });
    expect(estado({ ubicacion: "fuera_de_zona" })).toEqual({ estado: "pendiente", motivos: ["fuera_de_zona"] });
  });
  test("palabras como OFICINA mandan a pendiente, no a excluido", () => {
    expect(estado({ mapeo: { destino: "vida_nocturna/bar" }, nombre: "LA OFICINA BAR" })).toEqual({ estado: "pendiente", motivos: ["posible_no_publico"] });
  });
  test("templo pendiente salvo respaldo del SIC", () => {
    expect(estado({ mapeo: { destino: "patrimonio/templo" } })).toEqual({ estado: "pendiente", motivos: ["templo_sin_respaldo_patrimonial"] });
    expect(estado({ mapeo: { destino: "patrimonio/templo" }, respaldo: "respaldo_patrimonial_sic" })).toEqual({ estado: "recomendable", motivos: ["respaldo_patrimonial_sic"] });
  });
  test("confianza baja de Overture: pendiente, nunca excluido", () => {
    expect(estado({ pendientesFuente: ["confianza_baja"] })).toEqual({ estado: "pendiente", motivos: ["confianza_baja"] });
  });
  test("conserva todos los motivos en orden de precedencia fijo", () => {
    expect(estado({ mapeo: { destino: "bienestar/spa" }, ubicacion: "fuera_de_zona", nombre: "SPA BODEGA", pendientesFuente: ["confianza_baja"] }))
      .toEqual({ estado: "pendiente", motivos: ["fuera_de_zona", "posible_no_publico", "confianza_baja", "categoria_ambigua"] });
    expect(estado({ mapeo: { destino: null, pendiente: "clasificacion_dudosa_overture" } }))
      .toEqual({ estado: "pendiente", motivos: ["clasificacion_dudosa_overture"] });
  });
});
