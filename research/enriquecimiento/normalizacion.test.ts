// Pruebas de la normalización experimental. Uso: bun test research/enriquecimiento
import { expect, test } from "bun:test";
import { horarioEsAOsm, importes } from "./comun.ts";

test("horarios en español → opening_hours", () => {
  expect(horarioEsAOsm("Martes a domingo de 10 h a 17 h")).toEqual({ osm: "Tu-Su 10:00-17:00", completo: true });
  expect(horarioEsAOsm("Lunes a viernes 09.00 a 19.00 hrs. Sábado 09.00 a 14.00 hrs.").osm).toBe("Mo-Fr 09:00-19:00; Sa 09:00-14:00");
  expect(horarioEsAOsm("Lunes a domingo de 1 a 9 pm").osm).toBe("Mo-Su 13:00-21:00");
});

test("sin horario interpretable no se inventa nada", () => {
  expect(horarioEsAOsm("Consultar horarios en redes sociales")).toEqual({ osm: null, completo: false });
  expect(horarioEsAOsm(null)).toEqual({ osm: null, completo: false });
});

test("importes en centavos enteros con su etiqueta", () => {
  expect(importes("Entrada general: $80 / Niños $20.")).toEqual([
    { etiqueta: "Entrada general:", original: "$80", centavos: 8000 },
    { etiqueta: "/ Niños", original: "$20", centavos: 2000 },
  ]);
  expect(importes("Combo $1,250.50")[0]!.centavos).toBe(125050);
});

test("clasificación de elementos de menú para el consumo de referencia", async () => {
  const { tipoElemento } = await import("./referencias.ts");
  expect(tipoElemento("Tacos de pastor (5)", null)).toBe("principal");
  expect(tipoElemento("Agua fresca de jamaica", null)).toBe("bebida");
  expect(tipoElemento("Coctel de camarón", "Mariscos")).toBe("principal");
  expect(tipoElemento("Pizza familiar", null)).toBe("para_compartir");
  expect(tipoElemento("Flan napolitano", null)).toBe("postre");
  expect(tipoElemento("Orden de papas", null)).toBe("complemento");
});
