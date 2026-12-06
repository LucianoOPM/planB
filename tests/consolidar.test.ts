// Reglas críticas de la consolidación, con datos sintéticos.
import { describe, expect, test } from "bun:test";
import {
  aplicarExcepcion, contradiccionesGrupo, estadoLugar, idLugar, licenciaCompatible, motivoNoConsolidable, problemasFusion, seleccionar, type Par, type Registro,
} from "../scripts/consolidar/reglas";

const LIC = { denue: "Términos de Libre Uso de la Información del INEGI", sic: "Datos abiertos del SIC: uso libre", overture: "CDLA-Permissive-2.0", osm: "ODbL-1.0" };
const reg = (id: string, o: Partial<Registro> = {}): Registro => {
  const fuente = id.split(":")[0] as keyof typeof LIC;
  return {
    id, fuente, nombre: "Tacos Sintéticos", nombre_generico: false, categoria: "comida", subcategoria: "tacos_antojitos",
    estado_uso: "recomendable", motivos_estado: ["subcategoria"], lat: 22.25, lon: -97.86, municipio_cve: "038", municipio_metodo: "poligono",
    categoria_original: { codigo: null, etiqueta: null }, intereses: ["comer"], actividades: [],
    direccion: { texto: null, calle: null, numero: null, colonia: null, cp: null }, telefonos: [], sitio_web: null, redes: [],
    horario_fuente: null, licencia: LIC[fuente], atribucion: `Fuente: ${fuente}`,
    extra: fuente === "overture" ? { confidence: 0.9, sources: [{ dataset: "meta", license: "CDLA-Permissive-2.0" }] } : {},
    ...o,
  };
};
const par = (a: Registro, b: Registro, o: Partial<Par> = {}): Par => ({
  id: `${a.id}|${b.id}`, ambito: `${a.fuente}|${b.fuente}`, id_a: a.id, id_b: b.id, fuente_a: a.fuente, fuente_b: b.fuente,
  nivel: "alta", distancia_m: 10, evidencias: { nombre: { similitud: 1 }, categoria: "misma_subcategoria" }, motivos: [], ...o,
});

describe("Qué pares se usan para fusionar", () => {
  const d = reg("denue:1"), o = reg("overture:a");
  test("solo altas entre registros no excluidos", () => {
    expect(motivoNoConsolidable(par(d, o), d, o)).toBeNull();
    expect(motivoNoConsolidable(par(d, o, { nivel: "probable" }), d, o)).toBe("nivel_probable");
    const x = reg("overture:x", { estado_uso: "excluido" });
    expect(motivoNoConsolidable(par(d, x), d, x)).toBe("registro_excluido");
  });
  test("licencias: OSM nunca; Overture solo con licencias permisivas", () => {
    expect(licenciaCompatible(reg("osm:n1"))).toBe(false);
    expect(licenciaCompatible(reg("overture:b", { extra: { sources: [{ dataset: "Foursquare", license: "Apache-2.0" }] } }))).toBe(true);
    expect(licenciaCompatible(reg("overture:c", { extra: { sources: [{ dataset: "OpenStreetMap", license: "ODbL-1.0" }] } }))).toBe(false);
  });
  test("dependencias distintas y pares internos sin nombre equivalente no se fusionan", () => {
    const vip = reg("denue:2", { nombre: "CINE ALTAMA VIP" }), sala = reg("denue:3", { nombre: "CINE ALTAMA" });
    expect(motivoNoConsolidable(par(vip, sala), vip, sala)).toBe("dependencia_distinta");
    const o2 = reg("overture:d");
    expect(motivoNoConsolidable(par(o, o2, { evidencias: { nombre: { similitud: 0.8 }, categoria: "misma_subcategoria" } }), o, o2)).toBe("interno_insuficiente");
    expect(motivoNoConsolidable(par(o, o2), o, o2)).toBeNull();
  });
});

describe("Grupos", () => {
  test("transitividad: dos registros de la misma fuente sin enlace directo es contradicción", () => {
    const d = reg("denue:1"), o1 = reg("overture:a"), o2 = reg("overture:b");
    const enl = new Set(["denue:1|overture:a", "denue:1|overture:b"]);
    expect(contradiccionesGrupo([d, o1, o2], (a, b) => enl.has(`${a}|${b}`) || enl.has(`${b}|${a}`))).toEqual(["misma_fuente_sin_enlace_overture"]);
  });
  test("municipios distintos y categorías incompatibles", () => {
    const a = reg("denue:1"), b = reg("overture:a", { municipio_cve: "009", categoria: "deporte", subcategoria: "gimnasio" });
    expect(contradiccionesGrupo([a, b], () => true)).toEqual(["categorias_incompatibles", "municipios_distintos"]);
  });
  test("ID estable: no depende del orden de los miembros", () => {
    const d = reg("denue:1"), o = reg("overture:a");
    expect(idLugar([o, d])).toEqual(idLugar([d, o]));
    expect(idLugar([o, d]).ancla).toBe("denue:1");
    expect(idLugar([d]).id).toMatch(/^lugar-[0-9a-f]{16}$/);
  });
});

describe("Selección de campos y estado", () => {
  test("coordenadas de un solo registro (DENUE), nunca promediadas; conflicto si están lejos", () => {
    const d = reg("denue:1", { lat: 22.25, lon: -97.86 }), o = reg("overture:a", { lat: 22.26, lon: -97.86 });
    const s = seleccionar([o, d]);
    expect([s.lat, s.lon]).toEqual([22.25, -97.86]);
    expect(s.procedencia.coordenadas).toEqual({ registro: "denue:1", fuente: "denue" });
    expect(s.conflictos.map((c) => c.campo)).toContain("coordenadas");
  });
  test("teléfonos: unión sin duplicados y con procedencia", () => {
    const d = reg("denue:1", { telefonos: ["833 000 0101"] }), o = reg("overture:a", { telefonos: ["+52 833 000 0101", "8330000202"] });
    expect(seleccionar([d, o]).telefonos).toEqual([
      { valor: "+52 833 000 0101", registros: ["overture:a", "denue:1"] }, { valor: "8330000202", registros: ["overture:a"] }]);
  });
  test("confianza baja de Overture se resuelve con DENUE; dos pendientes no se promueven", () => {
    const baja = { estado_uso: "pendiente" as const, motivos_estado: ["confianza_baja"] };
    const d = reg("denue:1"), o = reg("overture:a", baja), o2 = reg("overture:b", baja);
    expect(estadoLugar([d, o], seleccionar([d, o]))).toMatchObject({ estado: "recomendable", resueltos: ["confianza_baja"] });
    expect(estadoLugar([o, o2], seleccionar([o, o2])).estado).toBe("pendiente");
  });
  test("posible_no_publico y templo sin respaldo siguen pendientes", () => {
    const d = reg("denue:1", { estado_uso: "pendiente", motivos_estado: ["posible_no_publico"] }), o = reg("overture:a");
    expect(estadoLugar([d, o], seleccionar([d, o])).motivos).toEqual(["posible_no_publico"]);
    const templo = { categoria: "patrimonio", subcategoria: "templo", estado_uso: "pendiente" as const, motivos_estado: ["templo_sin_respaldo_patrimonial"] };
    const t1 = reg("denue:2", templo), t2 = reg("overture:b", templo);
    expect(estadoLugar([t1, t2], seleccionar([t1, t2]))).toMatchObject({ estado: "pendiente", motivos: ["templo_sin_respaldo_patrimonial"] });
  });
});

describe("Excepciones de calidad versionadas", () => {
  const r = reg("denue:9", { nombre: "Plaza Sintética", categoria: "cultura", subcategoria: "museo", sitio_web: "https://ajeno.example" });
  const base = { registro: "denue:9", nombre: "Plaza Sintética", evidencia: "prueba" };
  test("excluir, marcar pendiente y quitar un sitio web ajeno", () => {
    expect(aplicarExcepcion(r, { ...base, accion: "excluir", motivo: "giro_ajeno" })).toMatchObject({ estado_uso: "excluido", motivos_estado: ["giro_ajeno"] });
    expect(aplicarExcepcion(r, { ...base, accion: "pendiente", motivo: "clasificacion_incorrecta" })).toMatchObject({ estado_uso: "pendiente", motivos_estado: ["clasificacion_incorrecta"] });
    expect(aplicarExcepcion(r, { ...base, accion: "quitar_sitio_web", sitio_web: "https://ajeno.example" }).sitio_web).toBeNull();
  });
  test("reclasificar decide el estado con la regla de la normalización", () => {
    const x = aplicarExcepcion(r, { ...base, accion: "reclasificar", destino: "comida/tacos_antojitos" });
    expect([x.categoria, x.subcategoria, x.estado_uso]).toEqual(["comida", "tacos_antojitos", "recomendable"]);
  });
  test("falla si la fuente cambió o el registro ya estaba excluido", () => {
    expect(() => aplicarExcepcion({ ...r, nombre: "Otro" }, { ...base, accion: "excluir", motivo: "giro_ajeno" })).toThrow("el nombre cambió");
    expect(() => aplicarExcepcion(r, { ...base, accion: "quitar_sitio_web", sitio_web: "https://otro.example" })).toThrow("el sitio web cambió");
    expect(() => aplicarExcepcion({ ...r, estado_uso: "excluido" }, { ...base, accion: "excluir", motivo: "giro_ajeno" })).toThrow("ya está excluido");
  });
  test("una fusión confirmada exige registros compatibles y cercanos", () => {
    const d = reg("denue:1"), o = reg("overture:a", { lat: 22.2501 });
    expect(problemasFusion([d, o])).toEqual([]);
    expect(problemasFusion([d])).toEqual(["menos_de_dos_registros"]);
    expect(problemasFusion([d, reg("osm:n1")])).toContain("osm_independiente");
    expect(problemasFusion([d, reg("sic:1", { lat: 22.26 })])).toEqual(["demasiado_lejos"]);
    expect(problemasFusion([d, reg("sic:2", { municipio_cve: "009" })])).toEqual(["municipios_distintos"]);
    expect(problemasFusion([d, reg("sic:3", { estado_uso: "excluido" })])).toEqual(["registro_excluido"]);
  });
});
