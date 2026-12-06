// Normalización del enriquecimiento (fase 3.3): conversión de horarios, asociación precisa con el catálogo y fuentes.
// Fixtures sintéticos: nada de esto toca el catálogo real.
import { describe, expect, test } from "bun:test";
import { evaluarPunto, resolverConflictos, type LugarCatalogo, type Punto } from "../scripts/enriquecer/coincidencia";
import { codigoPostal, fechaSic, normalizarAtp, normalizarOsm, normalizarSic, PRECIOS_SIC, type LugarPrincipal } from "../scripts/enriquecer/fuentes";
import { horarioEsAOpeningHours, parsearOpeningHours } from "../scripts/enriquecer/horarios";

describe("horarios: sintaxis opening_hours", () => {
  test("días, rangos y días no mencionados cerrados", () => {
    const s = parsearOpeningHours("Mo-Fr 09:00-18:00; Sa 10:00-14:00", "cerrado");
    expect(s.slice(0, 5)).toEqual(Array(5).fill([[540, 1080]]));
    expect(s[5]).toEqual([[600, 840]]);
    expect(s[6]).toEqual([]);
  });
  test("cierre después de medianoche, 24/7 y varios intervalos", () => {
    expect(parsearOpeningHours("Mo-Su 22:00-02:00", "cerrado")[0]).toEqual([[1320, 1560]]);
    expect(parsearOpeningHours("24/7", "cerrado")[3]).toEqual([[0, 1440]]);
    expect(parsearOpeningHours("Mo 14:00-18:00,08:00-12:00", "cerrado")[0]).toEqual([[480, 720], [840, 1080]]);
  });
  test("una regla posterior reemplaza el día y los días no mencionados pueden quedar desconocidos", () => {
    const s = parsearOpeningHours("Mo-Fr 09:00-18:00; We off", "desconocido");
    expect(s[2]).toEqual([]);
    expect(s[5]).toBeNull();
  });
  test("lo no soportado se rechaza, nunca se guarda a medias", () => {
    for (const t of ["Mo-Fr 09:00-18:00; PH off", "Mo-Fr sunrise-sunset", "Jan-Mar Mo 09:00-18:00", "Mo 09:00-25:00", "Mo 09:00+", "off", ""])
      expect(() => parsearOpeningHours(t, "cerrado")).toThrow();
  });
});

describe("horarios: texto libre del SIC", () => {
  test("«martes a domingo de 10 a 18 h»", () => {
    const r = horarioEsAOpeningHours("Martes a domingo de 10 a 18 h");
    expect(r).toEqual({ osm: "Tu-Su 10:00-18:00", completo: true });
    expect(parsearOpeningHours(r.osm!, "desconocido")[0]).toBeNull(); // el lunes no se menciona: desconocido, no cerrado
  });
  test("sin horario interpretable devuelve null", () => {
    expect(horarioEsAOpeningHours("Previa cita").osm).toBeNull();
    expect(horarioEsAOpeningHours(null).osm).toBeNull();
  });
});

// ---- Asociación con el catálogo ----
const LAT = 22.25, LON = -97.85, M100 = 0.0009; // ~100 m de latitud
const lugar = (id: string, nombre: string, dLat = 0, tel?: string): LugarCatalogo => ({
  id, nombre, subcategoria: "comida_rapida", lat: LAT + dLat, lon: LON, ancla: `anc-${id}`,
  telefonos: tel ? [{ valor: tel }] : [], direccion: null,
});
const punto = (extra: Partial<Punto> = {}): Punto => ({ lat: LAT, lon: LON, nombre: "Burger Palace", telefonos: [], direccion: null, cp: null, ...extra });
const GIRO = ["comida_rapida"];

describe("asociación punto → lugar", () => {
  test("teléfono que coincide, sin dirección que lo contradiga: confiable", () => {
    const r = evaluarPunto(punto({ telefonos: ["833 123 4567"] }), [lugar("a", "Burger Palace", M100, "8331234567")], GIRO);
    expect(r.estado).toBe("confiable");
    if (r.estado === "confiable") expect(r.regla).toBe("telefono");
  });
  test("nombre idéntico a muy pocos metros, sin contradicciones: proximidad", () => {
    const r = evaluarPunto(punto(), [lugar("a", "Burger Palace", M100 / 10)], GIRO);
    expect(r.estado === "confiable" && r.regla).toBe("proximidad");
  });
  test("el nombre y la cercanía moderada no bastan", () => {
    const r = evaluarPunto(punto(), [lugar("a", "Burger Palace", M100)], GIRO);
    expect(r).toMatchObject({ estado: "ambigua", motivo: "evidencia_insuficiente" });
  });
  test("teléfono distinto contradice: no se asocia", () => {
    const r = evaluarPunto(punto({ telefonos: ["8339999999"] }), [lugar("a", "Burger Palace", 0, "8331234567")], GIRO);
    expect(r).toMatchObject({ estado: "sin_coincidencia", motivo: "solo_contradichos" });
  });
  test("dos candidatos aceptables: ambigua", () => {
    const r = evaluarPunto(punto(), [lugar("a", "Burger Palace", 0), lugar("b", "Burger Palace", M100 / 20)], GIRO);
    expect(r).toMatchObject({ estado: "ambigua", motivo: "varios_candidatos" });
  });
  test("otro giro, otro nombre o fuera del radio: sin candidatos", () => {
    expect(evaluarPunto(punto(), [lugar("a", "Taquería Lupita")], GIRO).estado).toBe("sin_coincidencia");
    expect(evaluarPunto(punto(), [lugar("a", "Burger Palace")], ["cine"]).estado).toBe("sin_coincidencia");
    expect(evaluarPunto(punto(), [lugar("a", "Burger Palace", 0.01)], GIRO).estado).toBe("sin_coincidencia");
  });
  test("dos puntos que se asocian al mismo lugar pasan a ambiguos", () => {
    const l = [lugar("a", "Burger Palace")];
    const filas = resolverConflictos([{ resultado: evaluarPunto(punto(), l, GIRO) }, { resultado: evaluarPunto(punto(), l, GIRO) }]);
    for (const f of filas) expect(f.resultado).toMatchObject({ estado: "ambigua", motivo: "conflicto_entre_puntos" });
  });
});

// ---- Fuentes ----
const principal = (id: string, nombre: string, extra: Partial<LugarPrincipal> = {}): LugarPrincipal => ({ ...lugar(id, nombre), estado_uso: "recomendable", registros: [`anc-${id}`], ...extra });
const OBT = { fecha: "2026-12-01", corrida: "2026-11-28-00-00-00" };
const feature = (props: Record<string, unknown>, coords: [number, number] = [LON, LAT]) => ({ geometry: { type: "Point", coordinates: coords }, properties: props });

describe("All The Places", () => {
  test("código postal: se toma del campo o del texto", () => {
    expect(codigoPostal("Av. X 12, C.P. 89000", null)).toBe("89000");
    expect(codigoPostal("Av. X 12", "89400")).toBe("89400");
    expect(codigoPostal("Av. X 12", null)).toBeNull();
  });
  test("asocia con el registro de origen, conserva la fecha real y descarta lo dudoso", () => {
    const cat = [principal("a", "Burger Palace")];
    const r = normalizarAtp({ burger_king_mx: [
      feature({ ref: "1", name: "Burger Palace", opening_hours: "Mo-Su 10:00-22:00" }),
      feature({ ref: "2", name: "Burger Palace", opening_hours: "Mo-Su 10:00-22:00", "addr:full": "Calle 1, Cabo San Lucas, C.P. 23450" }),
      feature({ ref: "3", name: "Burger Palace" }),
      feature({ ref: "4", name: "Burger Palace", opening_hours: "Mo-Fr 10:00-22:00; PH off" }),
      feature({ ref: "5", name: "Burger Palace", opening_hours: "Mo-Su 10:00-22:00" }, [-100, 25]), // fuera de la zona
    ] }, OBT, cat);
    expect(r.filas.map((f) => f.source_ref)).toEqual(["burger_king_mx:1"]);
    expect(r.filas[0]).toMatchObject({ place_record_id: "anc-a", osm_record_id: null, checked_on: "2026-12-01", source_date: "2026-11-28" });
    expect(Object.fromEntries(r.descartes.map((d) => [d.ref, d.motivo]))).toEqual({
      "burger_king_mx:2": "direccion_fuera_de_la_zona", "burger_king_mx:3": "sin_horario", "burger_king_mx:4": "horario_no_soportado",
    });
  });
});

describe("SIC", () => {
  const ficha = (texto: string) => `<div class="titulo_datoscomplemento">Horarios y costos</div><div>${texto}</div> Fecha de última modificación: 17 de octubre del 2025, 14:38<`;
  const museo = principal("m", "Museo", { subcategoria: "museo" });
  test("fecha de la ficha", () => {
    expect(fechaSic("17 de octubre del 2025, 14:38")).toBe("2025-10-17");
    expect(fechaSic("sin fecha")).toBeNull();
  });
  test("horario por identificador y precio solo si el fragmento sigue en la ficha", () => {
    const registros = new Map([["sic:museo:2547", museo]]);
    const r = normalizarSic(new Map([["sic:museo:2547", ficha("Martes a domingo de 10 a 18 h. Entrada libre")]]), registros, OBT);
    expect(r.horarios).toHaveLength(1);
    expect(r.horarios[0]).toMatchObject({ place_record_id: "sic:museo:2547", source_date: "2025-10-17", match: { metodo: "identificador" } });
    expect(r.horarios[0]!.week[0]).toBeNull();
    expect(r.precios).toHaveLength(1);
    expect(r.precios[0]).toMatchObject({ source_ref: "sic:museo:2547", min_cents: 0, max_cents: 0, kind: "publicado" });
    // los demás precios transcritos no tienen ficha en esta corrida: se descartan, no se inventan
    expect(r.descartes.filter((d) => d.motivo === "ficha_cambio")).toHaveLength(PRECIOS_SIC.length - 1);
  });
  test("si la ficha ya no dice el precio, se descarta", () => {
    const registros = new Map([["sic:museo:2547", museo]]);
    const r = normalizarSic(new Map([["sic:museo:2547", ficha("Martes a domingo de 10 a 18 h. Entrada $30")]]), registros, OBT);
    expect(r.precios).toHaveLength(0);
  });
});

describe("OSM", () => {
  const reg = (id: string, horario: string | null) => ({ id, nombre: "X", horario_fuente: horario, fecha_consulta: "2026-12-01", fecha_fuente: "2026-11-01T00:00:00Z" });
  test("horario válido; excluye «mi casa»; descarta sintaxis no soportada y registros fuera del catálogo", () => {
    const cat = new Map(["osm:node/1", "osm:node/2", "osm:node/13821613714"].map((id) => [id, { id: `lugar-${id}`, nombre: "X" }]));
    const r = normalizarOsm([reg("osm:node/1", "Mo-Fr 09:00-18:00"), reg("osm:node/2", "Mo-Fr 09:00-18:00; PH off"), reg("osm:node/13821613714", "Mo-Su 00:00-24:00"), reg("osm:node/9", "Mo 09:00-10:00"), reg("osm:node/3", null)], cat);
    expect(r.filas.map((f) => f.osm_record_id)).toEqual(["osm:node/1"]);
    expect(r.filas[0]).toMatchObject({ place_record_id: null, source_date: "2026-11-01", checked_on: "2026-12-01" });
    expect(Object.fromEntries(r.descartes.map((d) => [d.ref, d.motivo]))).toEqual({
      "osm:node/2": "horario_no_soportado", "osm:node/13821613714": "registro_excluido", "osm:node/9": "fuera_del_catalogo",
    });
  });
});
