// El formulario renderizado sin navegador: nombres, estados iniciales y avisos unidos a su campo.
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import Formulario from "@components/Formulario";
import { type Borrador, BORRADOR_INICIAL, type Errores } from "@lib/formulario";
import type { Ubicacion } from "@lib/ubicacion";

const punto: Ubicacion = { tipo: "punto", ref: "denue:a", nombre: "Plaza de Armas" };
const html = (o: Partial<Borrador> = {}, errores: Errores = {}, ubicacion: Ubicacion = punto) =>
  renderToStaticMarkup(<Formulario borrador={{ ...BORRADOR_INICIAL, ...o }} cambiar={() => {}} errores={errores} ubicacion={ubicacion} onEnviar={() => {}} />);
/** El `<input>` que sigue a un texto (la etiqueta de un chip o de un radio va después de su control). */
const marcados = (marcado: string) =>
  [...marcado.matchAll(/<input[^>]* checked=""[^>]*\/>(?:<span[^>]*>)?(?:<svg.*?<\/svg>)?([^<]*)/g)].map((m) => m[1]);

describe("formulario", () => {
  test("al empezar: presupuesto vacío, Sorpréndeme, en total, sin especificar tiempo ni menores, 3 km", () => {
    const marcado = html();
    expect(marcado).toMatch(/<input[^>]* id="presupuesto"[^>]* value=""/);
    expect(marcados(marcado)).toEqual(["En total", "Sorpréndeme", "Hoy, desde ahora", "Sin especificar", "Sin indicar", "3"]);
    expect(marcado).toContain("Hoy, desde ahora · hasta 3 km");
  });

  test("las tres preguntas y la acción principal, que es la única que envía", () => {
    const marcado = html();
    for (const texto of ["¿Qué hacemos hoy?", "¿Con cuánto contamos?", "¿Cuántos somos?", "Encontrar un plan", "Busco algo sin gastar"]) expect(marcado).toContain(texto);
    expect(marcado.match(/type="submit"/g)).toHaveLength(1);
  });

  test("tras un fallo, la única acción principal pasa a reintentar", () => {
    const accion = (reintento: boolean) =>
      /<button type="submit".*?<\/button>/.exec(renderToStaticMarkup(<Formulario borrador={BORRADOR_INICIAL} cambiar={() => {}} errores={{}} ubicacion={punto} onEnviar={() => {}} reintento={reintento} />))![0];
    expect(accion(true)).toEndWith("Intentar de nuevo</button>");
    expect(accion(false)).toEndWith("Encontrar un plan</button>");
  });

  test("si ya hay resultados para esto, se distingue recuperarlos de buscar otra vez", () => {
    const marcado = renderToStaticMarkup(<Formulario borrador={BORRADOR_INICIAL} cambiar={() => {}} errores={{}} ubicacion={punto} onEnviar={() => {}} onNueva={() => {}} />);
    expect(/<button type="submit".*?<\/button>/.exec(marcado)![0]).toEndWith("Ver resultados</button>");
    expect(marcado).toMatch(/<button type="button"[^>]*>Búsqueda nueva<\/button>/);
    expect(html()).not.toContain("Búsqueda nueva");
  });

  test("«Sorpréndeme» deja de marcarse al elegir intereses", () => {
    expect(marcados(html({ intereses: ["comer", "noche"] }))).toEqual(expect.arrayContaining(["Comer", "Salir de noche"]));
    expect(marcados(html({ intereses: ["comer"] }))).not.toContain("Sorpréndeme");
  });

  test("con $0 se recuerda que llegar puede costar", () => {
    expect(html({ presupuesto: "0" })).toContain("el transporte no está incluido");
    expect(html()).not.toContain("el transporte no está incluido");
  });

  test("el aviso del presupuesto queda unido a su campo", () => {
    const marcado = html({}, { presupuesto: "Escribe un monto" });
    expect(marcado).toMatch(/<input[^>]* aria-invalid="true"[^>]* aria-describedby="presupuesto-aviso"/);
    expect(marcado).toMatch(/id="presupuesto-aviso"[^>]*>.*Escribe un monto/);
  });

  test("los menores de más se avisan en cuanto ocurre, sin cambiar la cifra", () => {
    const marcado = html({ personas: 1, menores: "si", cuantosMenores: 2 });
    expect(marcado).toContain("Hay 2 menores y solo 1 persona.");
    expect(marcado).toContain("¿Cuántos de ellos?");
  });

  test("con todo un municipio no hay radio y se avisa del traslado inicial", () => {
    const marcado = html({}, {}, { tipo: "municipio", codigo: "038" });
    expect(marcado).not.toContain("Hasta dónde");
    expect(marcado).toContain("no incluye el traslado hasta la primera parada");
  });

  test("fecha y hora aparecen solo cuando se piden", () => {
    expect(html()).not.toContain('type="date"');
    expect(html({ cuando: "indicada" })).toContain('type="time"');
    expect(html({ cuando: "propuesta" })).toContain('type="date"');
    expect(html({ cuando: "propuesta" })).not.toContain('type="time"');
  });
});
