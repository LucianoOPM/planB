import { describe, expect, test } from "bun:test";
import type { Plan } from "@lib/busqueda";
import {
  avisosDeParada, contactosDe, horarioDeParada, horasDelPlan, margenDeTraslado, notasDelDetalle, origenDelPlan, referenciaUsada,
  semanaPublicada, tarifaPublicada,
} from "@lib/detalle";
import { FECHA, lugarFicticio, planFicticio } from "@muestra/resultados";
import { condiciones } from "./fixtures-cliente";

const abierto = (desde: number, hasta: number) =>
  [{ fuente: "sic", consultado: "2026-12-05", semana: Array.from({ length: 7 }, () => [[desde, hasta]] as [number, number][]) }];

const noche = planFicticio("noche_fuera", [
  lugarFicticio("restaurante", "Restaurante de ejemplo"),
  lugarFicticio("bar", "Bar de ejemplo", { horarios: abierto(20 * 60, 26 * 60) }),
], { inicio: { fecha: FECHA, minuto: 23 * 60 } });

const gps = condiciones({ origen: { tipo: "gps", lat: 22.2455, lon: -97.86, radioKm: 5 } });

describe("horas y cambio de día", () => {
  test("de inicio a fin, y nombra el día cuando termina en otro", () => {
    expect(horasDelPlan(planFicticio("salir_a_comer", [lugarFicticio("restaurante", "R")]))).toMatch(/^17:00 a 18:\d\d$/);
    expect(horasDelPlan(noche)).toMatch(/^23:00 a 0\d:\d\d \(mié 9\)$/);
  });
  test("sin tiempos no dice nada", () => {
    expect(horasDelPlan({ ...noche, actividades: [] } as Plan)).toBeNull();
  });
});

describe("origen del itinerario", () => {
  test("con ubicación o punto hay salida", () => {
    expect(origenDelPlan(gps)).toEqual({ sale: true, titulo: "Sales de tu ubicación", icono: "mira" });
    const punto = condiciones({ origen: { tipo: "punto", ref: "denue:1" } });
    expect(origenDelPlan(punto, { tipo: "punto", ref: "denue:1", nombre: "Plaza de Armas" }))
      .toEqual({ sale: true, titulo: "Sales de Plaza de Armas", icono: "pin" });
  });
  test("con municipio no hay salida ni origen exacto", () => {
    expect(origenDelPlan(condiciones())).toEqual({
      sale: false, titulo: "Empiezas en el primer lugar", texto: "Buscaste en todo Tampico: el traslado hasta ahí no está incluido.",
    });
  });
  test("el margen de traslado se rotula como margen, con la distancia", () => {
    expect(margenDeTraslado(noche, 0)).toMatch(/^Margen de traslado: \d+ min · \d+ m$/);
    const enMunicipio = planFicticio("salir_a_comer", [lugarFicticio("restaurante", "R")], { origen: { tipo: "municipio", codigo: "038" } });
    expect(margenDeTraslado(enMunicipio, 0)).toBeNull();
  });
});

describe("horario de cada parada", () => {
  test("publicado muestra la franja que la cubre, también si empezó el día anterior", () => {
    expect(noche.actividades[1]!.tiempo!.inicioMin).toBeGreaterThanOrEqual(1440);
    expect(horarioDeParada(noche, 1)).toBe("Horario publicado: 20:00 – 02:00");
  });
  test("sin dato no se afirma nada", () => {
    expect(horarioDeParada(noche, 0)).toBe("Horario no confirmado");
  });
  test("fuentes que no coinciden", () => {
    const plan = planFicticio("salir_a_comer", [lugarFicticio("restaurante", "R", {
      horarios: [...abierto(9 * 60, 22 * 60), ...abierto(9 * 60, 17 * 60 + 5)],
    })]);
    expect(horarioDeParada(plan, 0)).toBe("Las fuentes no coinciden en el horario");
  });
});

describe("avisos", () => {
  test("orientado a adultos, nunca +18", () => {
    const textos = avisosDeParada(noche, 1).map((a) => a.texto);
    expect(textos).toContain("Orientado a adultos");
    expect(textos.join()).not.toContain("18");
  });
  test("espera y cierre próximo", () => {
    const espera = planFicticio("salir_a_comer", [lugarFicticio("restaurante", "R", { horarios: abierto(17 * 60 + 25, 22 * 60) })]);
    expect(avisosDeParada(espera, 0)[0]?.texto).toMatch(/^Esperas \d+ min a que abra$/);
  });
  test("las notas generales distinguen el margen de una ruta", () => {
    expect(notasDelDetalle(noche, gps)).toContain("Los márgenes de traslado son tiempo reservado, no una ruta calculada");
    expect(notasDelDetalle(noche, gps)[0]).toBe("Horas sugeridas por Plan B");
  });
});

describe("información del establecimiento", () => {
  test("agrupa los días seguidos iguales y omite los que no se saben", () => {
    const dia: [number, number][] = [[600, 1080]];
    expect(semanaPublicada([[], dia, dia, dia, null, [[0, 1440]], dia])).toEqual([
      "Lun: cerrado", "Mar a jue: 10:00 – 18:00", "Sáb: las 24 horas", "Dom: 10:00 – 18:00",
    ]);
  });
  test("la tarifa conserva su unidad y su condición como se publicó", () => {
    const base = { fuente: "sic", consultado: "2026-12-05", tipo: "publicado", moneda: "MXN", unidad: "persona", condicion: null } as const;
    expect(tarifaPublicada({ ...base, minCentavos: 9000, maxCentavos: 9000 })).toBe("$90 por persona");
    expect(tarifaPublicada({ ...base, minCentavos: 0, maxCentavos: 0, condicion: "menor de 3 años" })).toBe("Menor de 3 años: gratis");
    expect(tarifaPublicada({ ...base, unidad: "hora", minCentavos: 10000, maxCentavos: 15000, condicion: "niño" }))
      .toBe("Niño: $100 – $150 por hora");
  });
  test("la referencia usada dice qué cubre, por persona y cuándo se revisó", () => {
    expect(referenciaUsada({ concepto: "comida y bebida", canal: "presencial", unidad: "persona", minCentavos: 15000, maxCentavos: 21000, revisadaEl: "2026-12-06" }))
      .toBe("Comida y bebida: $150 – $210 por persona, consumo en el lugar. Referencia revisada el 6 dic 2026.");
  });
  test("solo enlaza lo que es seguro; lo demás queda como texto", () => {
    expect(contactosDe([{ tipo: "phone", valor: "8331234567" }, { tipo: "website", valor: "javascript:alert(1)" }])).toEqual([
      { tipo: "phone", texto: "Llamar · 8331234567", enlace: "tel:+528331234567" },
      { tipo: "website", texto: "Sitio web: javascript:alert(1)", enlace: null },
    ]);
  });
  test("dos contactos del mismo tipo se distinguen", () => {
    const textos = contactosDe([{ tipo: "facebook", valor: "https://www.facebook.com/a" }, { tipo: "facebook", valor: "facebook.com/b" }])
      .map((c) => c.texto);
    expect(textos).toEqual(["Facebook · facebook.com/a", "Facebook · facebook.com/b"]);
  });
});
