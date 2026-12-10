// Lo que se afirma del dinero (PRODUCTO §3.5, DESIGN §8), sobre planes ficticios evaluados por el motor real.
import { describe, expect, test } from "bun:test";
import { costoDeParada, costoDelPlan, resumenDeCosto } from "@lib/costos";
import { EJEMPLOS, lugarFicticio, planFicticio } from "@muestra/resultados";

const plan = (nombre: keyof typeof EJEMPLOS, personas = 2, limite = 80_000) => costoDelPlan(EJEMPLOS[nombre], personas, limite);

describe("costo de un plan", () => {
  test("publicado: se afirma que cabe", () => {
    expect(plan("publicado")).toEqual({ sello: "publicado", titulo: "$180 para 2", detalle: "Precio publicado · cabe en tus $800", cabe: "si" });
  });

  test("gratuidad confirmada", () => {
    expect(plan("gratis")).toEqual({ sello: "gratis", titulo: "Gratis", detalle: "Gratuidad publicada · cabe en tus $800", cabe: "si" });
  });

  test("estimado: dice qué cubre y que la conclusión es según estimaciones", () => {
    expect(plan("estimado")).toEqual({
      sello: "estimado", titulo: "$300 – $420 para 2", cabe: "segun_estimaciones",
      detalle: "Estimado: comida y bebida por persona · cabe en tus $800 según estimaciones",
    });
  });

  test("el tope estimado supera el límite: puede pasar, no «cabe»", () => {
    expect(plan("puedePasar")).toEqual({ sello: "estimado", titulo: "$600 – $950 para 2", detalle: "Estimado · puede pasar de tus $800", cabe: "puede_pasar" });
  });

  test("sin costo previsto nunca se presenta como confirmado ni como que cabe", () => {
    expect(plan("sinCosto")).toEqual({ sello: "sin_costo", titulo: "Sin costo previsto", detalle: "No esperamos ningún gasto; no está confirmado", cabe: "alcanzaria" });
    expect(plan("publicadoYSinCosto")).toEqual({
      sello: "sin_costo", titulo: "$180 para 2", detalle: "Alcanzaría en tus $800 solo si la parada sin costo previsto resulta gratis", cabe: "alcanzaria",
    });
  });

  test("con presupuesto $0 no habla de «caber»", () => {
    const parque = planFicticio("paseo_aire_libre", [lugarFicticio("plaza", "Plaza", { catalogo: "osm", etiqueta: "OSM place=square" })], { limiteCentavos: 0 });
    expect(costoDelPlan(parque, 2, 0)).toEqual({ sello: "sin_costo", titulo: "Sin costo previsto", detalle: "No está confirmado", cabe: "alcanzaria" });
    expect(costoDelPlan(EJEMPLOS.gratis, 2, 0).detalle).toBe("Gratuidad publicada");
  });

  test("parcial: el mínimo conocido, lo que falta y que no se sabe si cabe", () => {
    expect(plan("parcial")).toEqual({
      sello: "desconocido", titulo: "Al menos $140 para 2", detalle: "1 parada por confirmar · no sabemos si cabe en tus $800", cabe: "no_se_sabe",
    });
  });

  test("desconocido nunca es $0", () => {
    const d = plan("desconocido");
    expect(d).toEqual({ sello: "desconocido", titulo: "Costo por confirmar", detalle: "No sabemos si cabe en tus $800", cabe: "no_se_sabe" });
    expect(d.titulo + d.detalle).not.toContain("$0");
  });

  test("una persona: el importe es por persona", () => {
    const solo = planFicticio("visita_cultural", EJEMPLOS.publicado.actividades.map(() => lugarFicticio("museo", "Museo", {
      precios: [{ fuente: "sic", consultado: "2026-12-05", tipo: "publicado", minCentavos: 9_000, maxCentavos: 9_000, moneda: "MXN", unidad: "persona", condicion: null }],
    })), { personas: 1 });
    expect(costoDelPlan(solo, 1, 80_000).titulo).toBe("$90 por persona");
  });

  test("si ya el mínimo pasa del límite, se dice", () => {
    expect(plan("estimado", 2, 10_000)).toMatchObject({ cabe: "pasa", detalle: "Estimado: comida y bebida por persona · pasa de tus $100" });
  });

  test("un mínimo que incluye estimaciones lo dice", () => {
    const mixto = planFicticio("noche_fuera", [lugarFicticio("restaurante", "R"), lugarFicticio("cafeteria_neveria", "C")]);
    expect(costoDelPlan(mixto, 2, 80_000).detalle).toBe("Estimado: comida y bebida por persona · 1 parada por confirmar · no sabemos si cabe en tus $800");
  });
});

describe("resumen del detalle: el encabezado ya dice que es el costo y para cuántos", () => {
  const resumen = (nombre: keyof typeof EJEMPLOS, personas = 2) => resumenDeCosto(EJEMPLOS[nombre], personas, 80_000);

  test("la cifra no repite ni «costo» ni las personas", () => {
    expect(resumen("desconocido")).toMatchObject({ rotulo: "Costo para 2 personas", titulo: "Por confirmar", detalle: "No sabemos si cabe en tus $800" });
    expect(resumen("estimado").titulo).toBe("$300 – $420");
    expect(resumen("parcial").titulo).toBe("Al menos $140");
    expect(resumen("gratis").titulo).toBe("Gratis");
    expect(resumen("sinCosto").titulo).toBe("Sin costo previsto");
  });

  test("una persona", () => {
    expect(resumen("desconocido", 1).rotulo).toBe("Costo para 1 persona");
  });
});

describe("costo de una parada (para el detalle y las alternativas)", () => {
  const parada = (nombre: keyof typeof EJEMPLOS, i = 0) => costoDeParada(EJEMPLOS[nombre].actividades[i]!.costo, 2);

  test("los cinco estados", () => {
    expect(parada("publicado")).toEqual({ sello: "publicado", titulo: "$180 para 2", detalle: "Precio publicado" });
    expect(parada("estimado")).toEqual({ sello: "estimado", titulo: "$300 – $420 para 2", detalle: "Estimado: comida y bebida por persona" });
    expect(parada("gratis")).toEqual({ sello: "gratis", titulo: "Gratis", detalle: "Gratuidad publicada" });
    expect(parada("sinCosto")).toEqual({ sello: "sin_costo", titulo: "Sin costo previsto", detalle: "No está confirmado" });
    // El título ya dice que no se sabe: no se repite debajo.
    expect(parada("desconocido")).toEqual({ sello: "desconocido", titulo: "Costo por confirmar", detalle: "" });
  });

  test("una tarifa que no se puede convertir no se disfraza de total", () => {
    const porHora = planFicticio("salida_diversion", [lugarFicticio("cine", "Billar", {
      precios: [{ fuente: "sic", consultado: "2026-12-05", tipo: "publicado", minCentavos: 8_000, maxCentavos: 8_000, moneda: "MXN", unidad: "hora", condicion: null }],
    })]);
    expect(costoDeParada(porHora.actividades[0]!.costo, 2)).toEqual({
      sello: "desconocido", titulo: "Costo por confirmar", detalle: "Hay tarifas publicadas que no dan el total del grupo",
    });
  });
});
