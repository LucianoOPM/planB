import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import Alternativas from "@components/Alternativas";
import Detalle from "@components/Detalle";
import InfoDeLugar from "@components/InfoDeLugar";
import type { Consulta } from "@lib/busqueda";
import { FECHA, lugarFicticio, planFicticio } from "@muestra/resultados";
import { condiciones } from "./fixtures-cliente";

const nada = () => {};
const gps = condiciones({ origen: { tipo: "gps", lat: 22.2455, lon: -97.86, radioKm: 5 } });
const noche = planFicticio("noche_fuera", [lugarFicticio("restaurante", "Fonda uno"), lugarFicticio("bar", "Bar dos")], {
  inicio: { fecha: FECHA, minuto: 23 * 60 },
});

const detalle = (o: Partial<Parameters<typeof Detalle>[0]> = {}) => renderToStaticMarkup(
  <Detalle plan={noche} condiciones={gps} consultas={() => undefined} consultar={nada} volver={nada} editar={nada} elegirOtro={nada} {...o} />,
);

describe("detalle", () => {
  test("resume, ordena el itinerario y rotula el cambio de día", () => {
    const html = detalle();
    expect(html).toContain("Noche fuera");
    expect(html).toContain("Duración");
    expect(html).toContain("Sales de tu ubicación");
    expect(html).toContain("Margen de traslado");
    expect(html).toContain("miércoles, 9 de diciembre");
    expect(html.indexOf("Fonda uno")).toBeLessThan(html.indexOf("Bar dos"));
    expect(html).toContain("Volver");
  });
  test("el resumen dice para cuántos es el costo y no lo repite", () => {
    const plan = planFicticio("salir_a_comer", [lugarFicticio("cafeteria_neveria", "Café")]);
    const html = detalle({ plan });
    expect(html).toContain("Costo para 2 personas");
    expect(html).toMatch(/<dd[^>]*>Por confirmar<\/dd>/);
    // La parada sigue diciendo que su costo está por confirmar, una sola vez.
    expect(html.match(/Costo por confirmar/g)).toHaveLength(1);
    expect(html).not.toContain("Sin precio conocido");
  });
  test("los desplegables empiezan cerrados y no hay funciones que no existen", () => {
    const html = detalle();
    // Dos por parada y «Ver mapa» en la isla.
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(5);
    for (const texto of ["Aplicar", "Sustituir"]) expect(html).not.toContain(texto);
  });
  test("el mapa es opcional: cerrado no hay mapa ni botones para ubicar paradas, y el itinerario no depende de él", () => {
    const html = detalle();
    expect(html).toContain("Ver mapa");
    expect(html).not.toContain("Ocultar mapa");
    expect(html).not.toContain("mapa-del-plan");
    expect(html).not.toContain("Ver en el mapa");
    expect(html).not.toContain("Cargando el mapa");
  });
  test("con municipio no representa un origen", () => {
    const html = detalle({ condiciones: condiciones() });
    expect(html).not.toContain("Sales de");
    expect(html).toContain("Empiezas en el primer lugar");
  });
  test("atribuye las fuentes y enlaza «Acerca de los datos» sin perder la búsqueda", () => {
    expect(detalle()).toContain("INEGI (DENUE)");
    expect(detalle()).toMatch(/href="\/acerca-de-los-datos"[^>]*target="_blank"/);
  });
});

describe("información del lugar", () => {
  const actividad = planFicticio("salir_a_comer", [lugarFicticio("restaurante", "Fonda", {
    horarios: [{ fuente: "sic", consultado: "2026-12-05", semana: Array.from({ length: 7 }, () => [[600, 1320]] as [number, number][]) }],
    precios: [{ fuente: "sic", consultado: "2026-12-04", tipo: "publicado", minCentavos: 9000, maxCentavos: 9000, moneda: "MXN", unidad: "persona", condicion: "general" }],
  })]).actividades[0]!;

  test("muestra lo publicado, con su fuente y su fecha de consulta", () => {
    const html = renderToStaticMarkup(<InfoDeLugar actividad={{
      ...actividad,
      lugar: { ...actividad.lugar, direccion: "Calle 1, Centro", contactos: [{ tipo: "phone", valor: "8331234567" }] },
    }} />);
    expect(html).toContain("Calle 1, Centro");
    expect(html).toContain("https://www.google.com/maps/search/?api=1&amp;query=22.25%2C-97.86");
    expect(html).toContain('href="tel:+528331234567"');
    expect(html).toContain("Lun a dom: 10:00 – 22:00");
    expect(html).toContain("General: $90 por persona");
    expect(html).toContain("consultado el 4 dic 2026");
    expect(html).toContain("consultada el 5 dic 2026");
    expect(html).toContain("no de una revisión de este lugar");
  });
  test("agrupa lo que no se sabe", () => {
    const html = renderToStaticMarkup(<InfoDeLugar actividad={{ ...actividad, lugar: { ...actividad.lugar, horarios: [] }, costo: { ...actividad.costo, tarifas: [] } }} />);
    expect(html).toContain("Dirección y contacto");
    expect(html).toContain("Horario y tarifas");
    expect(html.match(/Sin datos publicados/g)).toHaveLength(2);
  });
});

describe("alternativas de una parada", () => {
  const otra = planFicticio("noche_fuera", [lugarFicticio("restaurante", "Marisquería"), lugarFicticio("bar", "Bar dos")], {
    inicio: { fecha: FECHA, minuto: 23 * 60 },
  });
  const pintar = (consulta: Consulta) => renderToStaticMarkup(
    <Alternativas plan={noche} i={0} condiciones={gps} consulta={consulta} reintentar={nada} editar={nada} elegirOtro={nada} />,
  );

  test("cargando", () => {
    expect(pintar({ estado: "cargando", id: 1 })).toContain("Buscando otras opciones…");
  });
  test("separa la parada del plan completo y no ofrece aplicar nada", () => {
    const html = pintar({ estado: "lista", alternativas: [{ ...otra, mismaActividad: true }], motivo: "limite_de_busqueda" });
    expect(html).toContain("En lugar de Fonda uno");
    expect(html).toContain("Misma actividad · comer");
    expect(html).toContain("Marisquería");
    expect(html).toContain("Esta parada");
    expect(html).toContain("El plan completo");
    expect(html).toContain("de tu ubicación");
    expect(html).toContain("Duraría");
    expect(html).toContain("podría haber otras");
    expect(html).not.toContain("<button");
  });
  test("un fallo queda en la parada y se reintenta a mano", () => {
    const html = pintar({ estado: "fallida", causa: "red" });
    expect(html).toContain("No pudimos conectar.");
    expect(html).toContain("Intentar de nuevo");
  });
});
