import { describe, expect, test } from "bun:test";
import { avisosNuevos, desdeDonde, duracionResultante, gruposDeAlternativas, mensajeDeAlternativas } from "@lib/alternativas";
import type { Consulta, Plan } from "@lib/busqueda";
import { FECHA, lugarFicticio, planFicticio } from "@muestra/resultados";
import { condiciones } from "./fixtures-cliente";

const lista = (motivo: "agotado" | "limite_de_busqueda"): Consulta => ({ estado: "lista", alternativas: [], motivo });

describe("estados de la consulta", () => {
  test("agotada y acotada no dicen lo mismo", () => {
    expect(mensajeDeAlternativas(lista("agotado"))).toEqual({
      titulo: "No hay otra opción para esta parada.", texto: "Revisamos todas las que cumplen estas condiciones.", accion: null,
    });
    expect(mensajeDeAlternativas(lista("limite_de_busqueda"))).toEqual({
      titulo: "No encontramos otra opción.", texto: "Revisamos una parte de los lugares; podría haber otras.", accion: null,
    });
  });
  test("lo que se arregla repitiendo ofrece reintentar", () => {
    for (const consulta of [{ estado: "saturada" }, { estado: "fallida", causa: "red" }, { estado: "fallida", causa: "sin_respuesta" }, { estado: "fallida", causa: "interno" }] as const) {
      expect(mensajeDeAlternativas(consulta)?.accion).toBe("reintentar");
    }
  });
  test("lo demás pide cambiar algo", () => {
    expect(mensajeDeAlternativas({ estado: "rechazada", motivo: "hora_expirada" }))
      .toEqual({ titulo: "Este plan ya no está vigente.", texto: "Ya pasó su hora de término o empezó hace más de 12 h. Pide ideas nuevas.", accion: "editar" });
    expect(mensajeDeAlternativas({ estado: "rechazada", motivo: "plan_no_disponible" })?.accion).toBe("editar");
    expect(mensajeDeAlternativas({ estado: "rechazada", motivo: "punto_no_disponible" })?.accion).toBe("punto");
    expect(mensajeDeAlternativas({ estado: "rechazada", motivo: "fuera_de_cobertura" })?.accion).toBe("punto");
    expect(mensajeDeAlternativas({ estado: "invalida", issues: [] })?.accion).toBe("editar");
  });
  test("cargando o con opciones no hay mensaje", () => {
    expect(mensajeDeAlternativas({ estado: "cargando", id: 1 })).toBeNull();
    expect(mensajeDeAlternativas({ estado: "lista", alternativas: [{} as never], motivo: "agotado" })).toBeNull();
  });
});

const comer = (nombre: string, o = {}) => planFicticio("salir_a_comer", [lugarFicticio("restaurante", nombre)], o);

describe("cada alternativa", () => {
  test("se agrupa por misma actividad o mismo propósito", () => {
    const cafe = planFicticio("cafe_y_dulce", [lugarFicticio("cafeteria_neveria", "Café")]);
    const grupos = gruposDeAlternativas(
      [{ ...comer("Fonda"), mismaActividad: true }, { ...cafe, mismaActividad: false }], 0, { subcategoria: "restaurante" },
    );
    expect(grupos.map((g) => [g.titulo, g.planes.length])).toEqual([["Misma actividad · comer", 1], ["Mismo propósito · café o postre", 1]]);
  });
  test("la distancia nombra desde dónde se mide", () => {
    const dos = planFicticio("noche_fuera", [lugarFicticio("restaurante", "Plaza Laguna"), lugarFicticio("bar", "Bar")]);
    const gps = condiciones({ origen: { tipo: "gps", lat: 22.2455, lon: -97.86, radioKm: 5 } });
    expect(desdeDonde(dos, 1, gps)).toBe("Plaza Laguna");
    expect(desdeDonde(dos, 0, gps)).toBe("tu ubicación");
    expect(desdeDonde(dos, 0, condiciones())).toBeNull();
  });
  test("la diferencia de duración se dice sin juzgarla", () => {
    const con = (minutos: number) => ({ total: { minutos } }) as Plan;
    expect(duracionResultante(con(150), con(150))).toBe("Duraría lo mismo: 2 h 30 min");
    expect(duracionResultante(con(165), con(150))).toBe("Duraría 2 h 45 min (15 min más)");
    expect(duracionResultante(con(125), con(150))).toBe("Duraría 2 h 5 min (25 min menos)");
  });
  test("avisa lo que el cambio provoca en las demás paradas", () => {
    const abre = [{ fuente: "sic", consultado: "2026-12-05", semana: Array.from({ length: 7 }, () => [[600, 1440]] as [number, number][]) }];
    const bar = lugarFicticio("bar", "Bar", { horarios: abre });
    const antes = planFicticio("noche_fuera", [lugarFicticio("restaurante", "A"), bar], { inicio: { fecha: FECHA, minuto: 20 * 60 } });
    const sinHorario = planFicticio("noche_fuera", [lugarFicticio("restaurante", "B"), { ...bar, horarios: [] }], { inicio: { fecha: FECHA, minuto: 20 * 60 } });
    expect(avisosNuevos(sinHorario, antes, 0)).toEqual(["Bar: Horario no confirmado"]);
    expect(avisosNuevos(antes, antes, 0)).toEqual([]);
  });
});
