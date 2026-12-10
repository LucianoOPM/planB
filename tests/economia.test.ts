// Costo grupal de una actividad (PRODUCTO §3.5): prioridad de la información, aplicabilidad, unidades y gratuidad.
import { describe, expect, test } from "bun:test";
import type { ReferenciaEconomica } from "@config/referencias-economicas";
import { costoDe } from "@plan/dominio/economia";
import type { Contexto } from "@plan/dominio/experiencia";
import type { PrecioObservado } from "@plan/dominio/lugar";
import { contexto, lugar, precio } from "./fixtures-plan";

const costo = (precios: PrecioObservado[], c: Partial<Contexto> = {}, o = {}) => costoDe(lugar("museo", { precios, ...o }), contexto(c));
const rango = (precios: PrecioObservado[], c: Partial<Contexto> = {}, o = {}) => {
  const r = costo(precios, c, o);
  return [r.estado, r.minCentavos, r.maxCentavos];
};
const gratis = { minCentavos: 0, maxCentavos: 0 };
const cobro = (centavos: number, o: Partial<PrecioObservado> = {}) => precio({ minCentavos: centavos, maxCentavos: centavos, ...o });

describe("unidades", () => {
  test("por persona se multiplica por el grupo", () => {
    expect(rango([cobro(8000)], { personas: 3 })).toEqual(["publicado", 24000, 24000]);
  });
  test("AC-02: la tarifa grupal se cobra una vez", () => {
    expect(rango([cobro(20000, { unidad: "grupo" })], { personas: 4 })).toEqual(["publicado", 20000, 20000]);
  });
  test("AC-02: por hora, mesa, partida, entrada u otra el costo queda desconocido y la tarifa visible", () => {
    for (const unidad of ["hora", "mesa", "partida", "entrada", "otra"] as const) {
      expect(rango([cobro(5000, { unidad })])).toEqual(["desconocido", 0, null]);
    }
    expect(costo([cobro(5000, { unidad: "hora" })]).tarifas).toMatchObject([{ unidad: "hora", maxCentavos: 5000 }]);
  });
  test("otra moneda o una tarifa grupal con condición tampoco se convierten", () => {
    expect(rango([cobro(500, { moneda: "USD" })])).toEqual(["desconocido", 0, null]);
    expect(rango([cobro(20000, { unidad: "grupo", condicion: "hasta 10 personas" })])).toEqual(["desconocido", 0, null]);
  });
  test("una tarifa no convertible no se sustituye por una estimación ni se ignora ante otra convertible", () => {
    expect(rango([cobro(5000, { unidad: "hora" }), cobro(9000, { tipo: "estimado" })])).toEqual(["desconocido", 0, null]);
    expect(rango([cobro(5000, { unidad: "hora" }), cobro(8000)])).toEqual(["desconocido", 0, null]);
  });
  test("una tarifa no convertible que definitivamente no aplica no estorba a las que sí", () => {
    const soloNinos = cobro(5000, { unidad: "hora", condicion: "de 3 a 12 años" });
    expect(rango([soloNinos, cobro(8000)], { menores: 0 })).toEqual(["publicado", 16000, 16000]);
    expect(rango([soloNinos, cobro(8000)], { menores: 1 })).toEqual(["desconocido", 0, null]);
    expect(rango([soloNinos, cobro(8000)], { menores: null })).toEqual(["desconocido", 0, null]);
  });
});

describe("condiciones y composición", () => {
  const general = cobro(8000, { condicion: "general" });
  const nino = cobro(2000, { condicion: "niño" });
  const barco = [cobro(0, { condicion: "menor de 3 años" }), cobro(2000, { condicion: "de 3 a 12 años" }), cobro(4000, { condicion: "mayor de 12 años" })];

  test("AC-08: sin menores o sin especificar se usa la general; con menores el costo es un rango", () => {
    expect(rango([general, nino], { personas: 3, menores: 0 })).toEqual(["publicado", 24000, 24000]);
    expect(rango([general, nino], { personas: 3, menores: null })).toEqual(["publicado", 24000, 24000]);
    expect(rango([general, nino], { personas: 3, menores: 1 })).toEqual(["publicado", 18000, 24000]);
  });
  test("tarifas solo por edad: exacta para adultos, rango sin composición conocida", () => {
    expect(rango(barco, { menores: 0 })).toEqual(["publicado", 8000, 8000]);
    expect(rango(barco, { menores: null })).toEqual(["publicado", 0, 8000]);
    expect(rango(barco, { menores: 1 })).toEqual(["publicado", 4000, 8000]);
  });
  test("si las edades publicadas no cubren a alguien, no hay tope conocido", () => {
    expect(rango([nino], { menores: 0 })).toEqual(["desconocido", 0, null]);
    expect(rango([nino], { personas: 2, menores: 2 })).toEqual(["desconocido", 4000, null]);
  });
  test("«mayor de 12 años gratis» cubre a un grupo sin menores, pero no a uno sin composición conocida", () => {
    const mayores = [cobro(0, { condicion: "mayor de 12 años" })];
    expect(rango(mayores, { menores: 0 })).toEqual(["gratuito_confirmado", 0, 0]);
    expect(rango(mayores, { menores: null })).toEqual(["desconocido", 0, null]);
  });
  test("una condición no reconocida no se interpreta: manda la general y, sin ella, es desconocido", () => {
    const estudiante = cobro(4000, { condicion: "estudiante" });
    expect(rango([general, estudiante])).toEqual(["publicado", 16000, 16000]);
    expect(rango([estudiante])).toEqual(["desconocido", 0, null]);
  });
});

describe("gratuidad y contradicciones", () => {
  test("$0 publicado sin condición confirma gratuidad, en cualquier unidad", () => {
    expect(rango([precio(gratis)])).toEqual(["gratuito_confirmado", 0, 0]);
    expect(rango([precio({ ...gratis, unidad: "hora" })])).toEqual(["gratuito_confirmado", 0, 0]);
  });
  test("$0 publicado junto con un cobro aplicable no es gratuito", () => {
    expect(rango([precio(gratis), cobro(8000)])).toEqual(["publicado", 0, 16000]);
    expect(rango([precio(gratis), cobro(2000, { condicion: "niño" })], { menores: null })).toEqual(["publicado", 0, 4000]);
    expect(rango([precio(gratis), cobro(5000, { unidad: "hora" })])).toEqual(["desconocido", 0, null]);
    expect(rango([precio(gratis), cobro(5000, { condicion: "extranjero" })])).toEqual(["desconocido", 0, null]);
  });
  test("un $0 por edad tampoco confirma gratuidad junto a un cobro que no se puede descartar", () => {
    expect(rango([cobro(0, { condicion: "mayor de 12 años" }), cobro(5000, { condicion: "extranjero" })], { menores: 0 })).toEqual(["desconocido", 0, null]);
  });
  test("$0 publicado se mantiene si el otro cobro definitivamente no aplica", () => {
    expect(rango([precio(gratis), cobro(2000, { condicion: "niño" })], { menores: 0 })).toEqual(["gratuito_confirmado", 0, 0]);
  });
  test("precios publicados que se contradicen dan un rango y se señalan", () => {
    const r = costo([cobro(8000, { fuente: "a" }), cobro(10000, { fuente: "b" })]);
    expect([r.minCentavos, r.maxCentavos, r.discrepante]).toEqual([16000, 20000, true]);
    expect(costo([cobro(8000)]).discrepante).toBe(false);
  });
});

describe("prioridad: publicado, estimado, referencia, «Sin costo previsto», desconocido", () => {
  const estimado = cobro(5000, { tipo: "estimado" });
  const parque = { catalogo: "osm" as const, ref: "osm:node/1", categoria: "aire_libre", etiqueta: "OSM leisure=park" };
  const enParque = (precios: PrecioObservado[], o = {}, c: Partial<Contexto> = {}) => {
    const r = costoDe(lugar("parque", { ...parque, precios, ...o }), contexto(c));
    return [r.estado, r.minCentavos, r.maxCentavos];
  };
  const referencia: ReferenciaEconomica = {
    categoria: "aire_libre", subcategoria: "parque", canal: "presencial", minCents: 1000, maxCents: 3000, moneda: "MXN",
    unidad: "persona", concepto: "sintético", muestras: 3, evidencia: "sintética", estado: "validada",
  };

  test("lo publicado gana a lo estimado", () => {
    expect(rango([cobro(8000), estimado])).toEqual(["publicado", 16000, 16000]);
    expect(rango([precio(gratis), estimado])).toEqual(["gratuito_confirmado", 0, 0]);
  });
  test("sin publicado, la estimación específica; sin ella, la referencia por subcategoría", () => {
    expect(rango([estimado])).toEqual(["estimado", 10000, 10000]);
    expect(enParque([], {}, { referencias: [referencia] })).toEqual(["estimado", 2000, 6000]);
    expect(enParque([estimado], {}, { referencias: [referencia] })).toEqual(["estimado", 10000, 10000]);
  });
  test("el costo expone la referencia solo cuando aportó al monto", () => {
    const usada = (precios: PrecioObservado[], o = {}, c: Partial<Contexto> = {}) =>
      costoDe(lugar("parque", { ...parque, precios, ...o }), contexto({ referencias: [referencia], ...c })).referencia;
    const publica = { concepto: "sintético", canal: "presencial", unidad: "persona", minCentavos: 1000, maxCentavos: 3000 } as const;

    expect(usada([])).toEqual(publica);
    // Solo cubre a los adultos (el menor tiene tarifa propia), aunque el total quede sin tope.
    expect(usada([cobro(2000, { condicion: "de 3 a 12 años" })], {}, { menores: 1 })).toEqual(publica);
    expect(usada([cobro(8000)])).toBeNull();
    expect(usada([estimado])).toBeNull();
    expect(usada([cobro(5000, { unidad: "hora" })])).toBeNull();
    expect(usada([], { subcategoria: "plaza" })).toBeNull();
    expect(costo([]).referencia).toBeNull();
    expect(costoDe(lugar("parque", parque), contexto()).referencia).toBeNull(); // «Sin costo previsto»
  });
  test("«Sin costo previsto»: etiqueta de la lista, sin ningún precio observado", () => {
    expect(enParque([])).toEqual(["sin_costo_previsto", 0, 0]);
  });
  test("una estimación específica positiva anula la inferencia por etiqueta", () => {
    expect(enParque([estimado])).toEqual(["estimado", 10000, 10000]);
  });
  test("cualquier observación de precio, aunque no cubra al grupo, impide la inferencia", () => {
    expect(enParque([cobro(0, { condicion: "menor de 3 años" })])).toEqual(["desconocido", 0, null]);
    expect(enParque([cobro(0, { condicion: "menor de 3 años" })], {}, { menores: 0 })).toEqual(["desconocido", 0, null]);
    expect(enParque([cobro(5000, { unidad: "hora" })])).toEqual(["desconocido", 0, null]);
  });
  test("sin etiqueta, con otra, excluido, contextual o de otro catálogo: desconocido", () => {
    const desconocido: ReturnType<typeof enParque> = ["desconocido", 0, null];
    expect(enParque([], { etiqueta: null })).toEqual(desconocido);
    expect(enParque([], { etiqueta: "OSM natural=water" })).toEqual(desconocido);
    expect(enParque([], { ref: "osm:node/13821613714" })).toEqual(desconocido);
    expect(enParque([], { estado: "contextual" })).toEqual(desconocido);
    expect(enParque([], { catalogo: "principal" })).toEqual(desconocido);
  });
});
