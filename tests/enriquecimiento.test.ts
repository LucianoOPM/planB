// Contratos del enriquecimiento que no necesitan base de datos: horario semanal y referencias económicas (datos sintéticos).
import { describe, expect, test } from "bun:test";
import { REFERENCIAS_ECONOMICAS, referenciasUsables, validarReferencias, type ReferenciaEconomica } from "@config/referencias-economicas";
import { validarSemana } from "@db/semana";

const semana = (dias: Record<number, unknown>) => Array.from({ length: 7 }, (_, d) => (d in dias ? dias[d] : null));

describe("Horario semanal (opening_hours.week)", () => {
  test("distingue desconocido (null), cerrado ([]) e intervalos, con varios por día", () => {
    const s = semana({ 0: [[540, 780], [840, 1080]], 1: [], 6: [[0, 1440]] });
    expect(validarSemana(s)).toEqual(s as never);
  });
  test("un horario que cruza la medianoche usa un cierre posterior a 1440", () => {
    expect(() => validarSemana(semana({ 4: [[1320, 1560]] }))).not.toThrow(); // vie 22:00-02:00
    expect(() => validarSemana(semana({ 4: [[1320, 1320 + 1441]] }))).toThrow(/menos de 24 h/);
  });
  test("rechaza estructuras inválidas", () => {
    expect(() => validarSemana(null)).toThrow(/7 días/);
    expect(() => validarSemana([null, null])).toThrow(/7 días/);
    expect(() => validarSemana(semana({ 0: "abierto" }))).toThrow(/lista de intervalos/);
    expect(() => validarSemana(semana({ 0: [[540]] }))).toThrow(/intervalo inválido/);
    expect(() => validarSemana(semana({ 0: [[540.5, 600]] }))).toThrow(/intervalo inválido/);
    expect(() => validarSemana(semana({ 0: [[1440, 1500]] }))).toThrow(/fuera de 0–1439/);
    expect(() => validarSemana(semana({ 0: [[600, 600]] }))).toThrow(/posterior a la apertura/);
    expect(() => validarSemana(semana({ 0: [[600, 900], [800, 1000]] }))).toThrow(/traslapados/);
  });
  test("sin ningún día conocido no hay horario: el desconocido no se guarda como si fuera información", () => {
    expect(() => validarSemana(semana({}))).toThrow(/ningún día conocido/);
  });
});

describe("Referencias económicas generales", () => {
  const ref = (o: Partial<ReferenciaEconomica> = {}): ReferenciaEconomica => ({
    categoria: "comida", subcategoria: "restaurante", canal: "presencial", minCents: 15000, maxCents: 25000, moneda: "MXN", unidad: "persona",
    concepto: "1 principal + 1 bebida", muestras: 5, evidencia: "Muestra sintética de prueba", estado: "validada", ...o,
  });
  test("la configuración vigente es válida y no inventa referencias sin evidencia", () => {
    expect(() => validarReferencias(REFERENCIAS_ECONOMICAS.entradas)).not.toThrow();
    expect(REFERENCIAS_ECONOMICAS.entradas).toEqual([]);
  });
  test("producción excluye las provisionales; desarrollo y pruebas las admiten", () => {
    const todas = [ref(), ref({ subcategoria: "mariscos", estado: "provisional" })];
    expect(referenciasUsables("produccion", todas).map((r) => r.subcategoria)).toEqual(["restaurante"]);
    expect(referenciasUsables("desarrollo", todas).map((r) => r.subcategoria)).toEqual(["restaurante", "mariscos"]);
  });
  test("rechaza montos no enteros, rangos invertidos, sin evidencia o repetidos; presencial y delivery son distintos", () => {
    expect(() => validarReferencias([ref({ minCents: 150.5 })])).toThrow(/rango inválido/);
    expect(() => validarReferencias([ref({ minCents: 30000 })])).toThrow(/rango inválido/);
    expect(() => validarReferencias([ref({ minCents: 0 })])).toThrow(/rango inválido/);
    expect(() => validarReferencias([ref({ evidencia: " " })])).toThrow(/sin muestras, evidencia/);
    expect(() => validarReferencias([ref(), ref()])).toThrow(/repetida/);
    expect(() => validarReferencias([ref(), ref({ canal: "delivery" })])).not.toThrow();
  });
  test("rechaza una estructura incompleta o una fecha de revisión que no existe", () => {
    for (const o of [{ categoria: " " }, { subcategoria: "" }, { canal: "web" }, { moneda: "USD" }, { unidad: "grupo" }, { estado: "borrador" }]) {
      expect(() => validarReferencias([ref(o as Partial<ReferenciaEconomica>)])).toThrow(/estructura inválida/);
    }
    expect(() => validarReferencias([ref({ concepto: " " })])).toThrow(/concepto/);
    for (const fecha of ["", "05/12/2026", "2026-02-30", "2026-13-01"]) {
      expect(() => validarReferencias([ref()], fecha)).toThrow(/fecha de revisión/);
    }
    expect(() => validarReferencias([ref()], "2026-12-05")).not.toThrow();
  });
});
