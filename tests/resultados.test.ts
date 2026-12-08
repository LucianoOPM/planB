// Cómo se cuentan el momento, el lugar y la búsqueda en los resultados (PRODUCTO §2.5 y §3.6, DESIGN §13).
import { describe, expect, test } from "bun:test";
import { PLANTILLAS } from "@config/plantillas";
import type { Condiciones, Plan } from "@lib/busqueda";
import { avisosDelPlan, encabezado, EXPERIENCIAS, fuentesDe, metaDePlan, nombreDe, notasGenerales, resumenDeCondiciones } from "@lib/resultados";
import { distancia, duracion, hora } from "@lib/formatos";
import { SUBCATEGORIAS } from "@lib/ubicacion";
import { EJEMPLOS, FECHA, lugarFicticio, planFicticio } from "@muestra/resultados";

const condiciones = (o: Partial<Condiciones> = {}): Condiciones => ({
  presupuesto: { pesos: 800, modalidad: "total" }, personas: 2, origen: { tipo: "gps", lat: 22.2455, lon: -97.86, radioKm: 5 },
  cuando: { modo: "indicada", fecha: FECHA, minuto: 17 * 60 }, ...o,
});
const municipio: Condiciones["origen"] = { tipo: "municipio", codigo: "038" };
const enMunicipio = () => planFicticio("cafe_y_dulce", [lugarFicticio("cafeteria_neveria", "C")], { origen: { tipo: "municipio", codigo: "038" } });

describe("formatos", () => {
  test("duración, hora y distancia", () => {
    expect([duracion(50), duracion(120), duracion(150)]).toEqual(["50 min", "2 h", "2 h 30 min"]);
    expect([hora(17 * 60), hora(1440 + 50)]).toEqual(["17:00", "00:50"]);
    expect([distancia(3), distancia(484), distancia(996), distancia(1_340)]).toEqual(["10 m", "480 m", "1.0 km", "1.3 km"]);
  });
});

test("toda plantilla tiene nombre e icono, y toda subcategoría que puede recomendarse, su tipo", () => {
  for (const { id, ranuras } of PLANTILLAS) {
    expect(EXPERIENCIAS[id]?.titulo).toBeTruthy();
    for (const r of ranuras) for (const s of [...r.subcategorias, ...(r.contextuales ?? [])]) expect(SUBCATEGORIAS[s]).toBeTruthy();
  }
});

test("un lugar sin nombre se llama por su tipo; no se inventa otro", () => {
  expect(nombreDe({ nombre: null, subcategoria: "parque" })).toBe("Parque");
  expect(nombreDe({ nombre: "Plaza Laguna", subcategoria: "centro_comercial" })).toBe("Plaza Laguna");
});

describe("momento y distancia de cada plan", () => {
  test("duración y distancia hasta la primera parada", () => {
    expect(metaDePlan(EJEMPLOS.publicado, "indicada")).toMatch(/^1 h \d+ min · empieza a \d+ m$/);
  });

  test("con «solo la fecha» la hora es una sugerencia y se dice", () => {
    expect(metaDePlan(EJEMPLOS.publicado, "propuesta")).toStartWith("Hora sugerida: 17:00 · ");
    expect(metaDePlan(EJEMPLOS.publicado, "indicada")).not.toContain("sugerida");
  });

  test("un plan que cruza la medianoche lo dice", () => {
    expect(metaDePlan(EJEMPLOS.puedePasar, "indicada")).toMatch(/termina al día siguiente \(0\d:\d\d\)$/);
  });

  test("en todo un municipio no hay distancia al primer lugar", () => {
    expect(metaDePlan(enMunicipio(), "hoy_ahora")).not.toContain("empieza a");
  });

  test("sin duración calculada no se inventa", () => {
    const sin = { ...EJEMPLOS.publicado, total: { ...EJEMPLOS.publicado.total, minutos: null } };
    expect(metaDePlan(sin, "indicada")).toStartWith("empieza a ");
  });
});

describe("avisos de cada plan", () => {
  test("horario publicado, habitual en otra fecha, o sin confirmar", () => {
    expect(avisosDelPlan(EJEMPLOS.publicado)).toEqual(["Dentro del horario publicado"]);
    const futuro = planFicticio("visita_cultural", [lugarFicticio("museo", "M", { horarios: EJEMPLOS.publicado.actividades[0]!.lugar.horarios })], { esFutura: true });
    expect(avisosDelPlan(futuro)).toEqual(["Dentro del horario habitual publicado"]);
    expect(avisosDelPlan(EJEMPLOS.parcial)).toEqual(["Horario no confirmado"]);
  });

  test("si solo falta en una parada, no se da por desconocido todo el plan", () => {
    const mixto = planFicticio("visita_cultural", [
      lugarFicticio("museo", "M", { horarios: EJEMPLOS.publicado.actividades[0]!.lugar.horarios }),
      lugarFicticio("cafeteria_neveria", "C"),
    ]);
    expect(avisosDelPlan(mixto)).toEqual(["Horario no confirmado en 1 parada"]);
  });

  test("cierre próximo, con su hora", () => {
    expect(avisosDelPlan(EJEMPLOS.desconocido)).toContain("Cierra a las 18:00");
  });

  test("orientado a adultos, y más claro si van menores", () => {
    expect(avisosDelPlan(EJEMPLOS.puedePasar)).toContain("Orientado a adultos: van menores");
    const sinMenores = planFicticio("noche_fuera", [lugarFicticio("bar", "B")]);
    expect(avisosDelPlan(sinMenores)).toContain("Orientado a adultos");
  });

  test("precios publicados que no coinciden", () => {
    const plan = { ...EJEMPLOS.publicado, hallazgos: [...EJEMPLOS.publicado.hallazgos, { codigo: "precio_discrepante", gravedad: "advertencia" }] } as Plan;
    expect(avisosDelPlan(plan)).toContain("Hay precios publicados que no coinciden");
  });
});

describe("lo que vale para toda la búsqueda se dice una vez", () => {
  test("con origen preciso", () => {
    expect(notasGenerales([EJEMPLOS.publicado], condiciones())).toEqual(["Transporte aparte", "Distancias en línea recta", "Disponibilidad no verificada"]);
  });

  test("en municipio no se supone un punto de partida", () => {
    expect(notasGenerales([enMunicipio()], condiciones({ origen: municipio }))).toEqual(["Transporte aparte", "No incluye llegar al primer lugar", "Disponibilidad no verificada"]);
  });

  test("con $0 se recuerda que llegar puede costar", () => {
    expect(notasGenerales([EJEMPLOS.gratis], condiciones({ presupuesto: { pesos: 0, modalidad: "total" } }))[0]).toBe("Transporte aparte: llegar puede costar");
  });
});

describe("resumen de las condiciones activas", () => {
  test("total, personas, momento y radio", () => {
    expect(resumenDeCondiciones(condiciones())).toEqual(["$800 en total · 2 personas", "Mar 8 dic, 17:00 · hasta 5 km"]);
  });

  test("por persona, con su equivalencia", () => {
    expect(resumenDeCondiciones(condiciones({ presupuesto: { pesos: 400, modalidad: "persona" } }))[0]).toBe("$400 por persona · 2 personas · $800 en total");
  });

  test("hoy, solo la fecha y lo que acota", () => {
    expect(resumenDeCondiciones(condiciones({ cuando: { modo: "hoy_ahora" }, maxMinutos: 120, menores: 1, caminando: true }))[1])
      .toBe("Hoy, desde ahora · hasta 5 km · máx. 2 h · 1 menor · caminando");
    expect(resumenDeCondiciones(condiciones({ cuando: { modo: "propuesta", fecha: FECHA }, origen: municipio, personas: 1 })))
      .toEqual(["$800 en total · 1 persona", "Mar 8 dic · hora sugerida en cada plan"]);
  });

  test("si la cabecera ya muestra otro origen, el de la búsqueda se nombra", () => {
    expect(resumenDeCondiciones(condiciones(), { tipo: "punto", ref: "denue:1", nombre: "Plaza de Armas" })[1]).toStartWith("Cerca de Plaza de Armas · ");
    expect(resumenDeCondiciones(condiciones({ origen: municipio }), { tipo: "municipio", codigo: "038" })[1]).toStartWith("En todo Tampico · ");
  });
});

describe("encabezado según lo que se sabe", () => {
  const de = (planes: Plan[], o: { motivo?: "agotado" | null; pocaVariedad?: boolean } = {}) =>
    encabezado(planes, condiciones(), { motivo: null, pocaVariedad: false, ...o });
  const { publicado, gratis, desconocido, parcial, estimado, sinCosto } = EJEMPLOS;

  test("uno solo", () => {
    expect(de([publicado], { motivo: "agotado" })).toEqual({ titulo: "Encontramos un plan", texto: "Con estas condiciones solo sale uno." });
    expect(de([publicado]).texto).toBe("Por ahora salió uno.");
  });

  test.each([
    [[publicado, gratis], "2 ideas para tus $800."],
    [[desconocido, desconocido, desconocido], "3 ideas. En ninguna conocemos todavía el costo."],
    [[publicado, parcial], "2 ideas. Confirma lo que falta antes de ir."],
    [[publicado, desconocido], "2 ideas. Confirma lo que falta antes de ir."],
    [[publicado, estimado], "2 ideas. Revisa el costo de cada una antes de ir."],
    [[publicado, sinCosto], "2 ideas. Revisa el costo de cada una antes de ir."],
  ])("%#: %s", (planes, texto) => {
    expect(de(planes)).toEqual({ titulo: "¡Ya hay plan!", texto });
  });

  test("poca variedad", () => {
    expect(de([publicado, gratis], { pocaVariedad: true }).texto).toBe("2 ideas. Salieron parecidas: cambia los intereses para variar.");
  });
});

test("se atribuyen las fuentes de lo que se muestra, y solo esas", () => {
  expect(fuentesDe([EJEMPLOS.parcial])).toEqual(["denue", "sic"]);
  expect(fuentesDe([EJEMPLOS.sinCosto])).toEqual(["osm"]);
});
