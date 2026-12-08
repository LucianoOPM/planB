// Vistas y History API (ARQUITECTURA §5.2): formulario, resultados y detalle, sin datos en `history.state` ni en la URL.
import { describe, expect, test } from "bun:test";
import { crearNavegacion, resolverVista, type Vista } from "@lib/historial";

const formulario: Vista = { vista: "formulario" };
const resultados = (epoca: number): Vista => ({ vista: "resultados", epoca });
const detalle = (epoca: number, indice: number): Vista => ({ vista: "detalle", epoca, indice });

/** El historial de una pestaña: `atras` y `adelante` disparan lo que haría `popstate`. */
function montar(entradas: unknown[] = [null]) {
  let i = entradas.length - 1;
  const urls: unknown[] = [];
  let vista: Vista = formulario;
  const navegacion = crearNavegacion({
    historial: () => ({
      get state() { return entradas[i]; },
      pushState(s: unknown, _: string, url?: unknown) { entradas.splice(++i, Infinity, structuredClone(s)); urls.push(url); },
      replaceState(s: unknown, _: string, url?: unknown) { entradas[i] = structuredClone(s); urls.push(url); },
    }),
    alCambiar: (v) => void (vista = v),
  });
  const mover = (d: number) => navegacion.volver(entradas[(i += d)]);
  navegacion.iniciar();
  return { navegacion, entradas, urls, vista: () => vista, atras: () => mover(-1), adelante: () => mover(1), posicion: () => i };
}

/** Lanza una búsqueda (solicitud `id`) y, si no se indica otra cosa, la acepta como época `epoca` con `total` resultados. */
type Montaje = ReturnType<typeof montar>;
const lanzar = (m: Montaje, id: number, epoca = 0, total: number | null = null) => m.navegacion.sincronizar({ epoca, total, lanzada: id });
const llegar = (m: Montaje, epoca: number, total = 3) => m.navegacion.sincronizar({ epoca, total, lanzada: null });
function conResultados() {
  const m = montar();
  lanzar(m, 1);
  llegar(m, 1);
  return m;
}

describe("qué vista corresponde", () => {
  test.each([
    ["sin marca", null, formulario],
    ["una marca ajena", { otra: 1 }, formulario],
    ["resultados vigentes", resultados(2), resultados(2)],
    ["un detalle vigente", detalle(2, 1), detalle(2, 1)],
    ["una época anterior", detalle(1, 0), resultados(2)],
    ["un índice fuera de rango", detalle(2, 3), resultados(2)],
    ["un índice que no es un entero", { vista: "detalle", epoca: 2, indice: "1" }, resultados(2)],
    ["datos de más, que no se conservan", { ...detalle(2, 0), lat: 22.25 }, detalle(2, 0)],
  ])("%s", (_, marca, esperada) => expect(resolverVista(marca, 2, 3)).toEqual(esperada));

  test.each([resultados(2), detalle(2, 0)])("sin búsqueda en memoria, formulario (%o)", (marca) => {
    expect(resolverVista(marca, 2, null)).toEqual(formulario);
  });
});

describe("recargar", () => {
  test("pierde la búsqueda: la entrada guardada pasa a formulario, sin añadir otra", () => {
    const m = montar([null, resultados(5), detalle(5, 1)]);
    expect(m.vista()).toEqual(formulario);
    expect(m.entradas).toEqual([null, resultados(5), formulario]);
  });
});

describe("entradas del historial", () => {
  test("una búsqueda aceptada desde el formulario añade resultados; el detalle y «Editar» añaden la suya", () => {
    const m = conResultados();
    m.navegacion.abrirDetalle(2);
    m.navegacion.editar();
    expect(m.entradas).toEqual([formulario, resultados(1), detalle(1, 2), formulario]);
    expect(m.vista()).toEqual(formulario);
  });

  test("solo guardan vista, época e índice, y nunca cambian la URL", () => {
    const m = conResultados();
    m.navegacion.abrirDetalle(0);
    expect(m.entradas.map((e) => Object.keys(e as object).sort())).toEqual([["vista"], ["epoca", "vista"], ["epoca", "indice", "vista"]]);
    expect(m.urls.every((u) => u === undefined)).toBe(true);
  });

  test("«generar más» no añade entradas, aunque lleguen más resultados", () => {
    const m = conResultados();
    llegar(m, 1, 6);
    expect(m.entradas).toHaveLength(2);
  });

  test("repetir la vista actual o abrir un detalle que no existe no añade nada", () => {
    const m = conResultados();
    m.navegacion.verResultados();
    m.navegacion.abrirDetalle(3);
    m.navegacion.abrirDetalle(1);
    m.navegacion.abrirDetalle(1);
    expect(m.entradas).toHaveLength(3);
  });

  test("sin búsqueda no hay resultados ni detalle a los que ir", () => {
    const m = montar();
    m.navegacion.verResultados();
    m.navegacion.abrirDetalle(0);
    expect(m.entradas).toEqual([formulario]);
  });

  test("atrás y adelante recorren las vistas sin crear entradas", () => {
    const m = conResultados();
    m.navegacion.abrirDetalle(1);
    const antes = structuredClone(m.entradas);
    m.atras();
    expect(m.vista()).toEqual(resultados(1));
    m.atras();
    expect(m.vista()).toEqual(formulario);
    m.adelante();
    m.adelante();
    expect(m.vista()).toEqual(detalle(1, 1));
    expect(m.entradas).toEqual(antes);
    expect(m.posicion()).toBe(2);
  });

  test("una entrada de una época anterior se corrige en su sitio", () => {
    const m = conResultados();
    m.navegacion.abrirDetalle(1);
    m.navegacion.editar();
    lanzar(m, 2, 1, 3);
    llegar(m, 2);
    m.atras(); // al formulario desde el que se lanzó
    m.atras(); // al detalle de la época 1
    expect(m.vista()).toEqual(resultados(2));
    expect(m.entradas[m.posicion()]).toEqual(resultados(2));
    expect(m.entradas).toHaveLength(5);
  });
});

describe("respuestas que llegan cuando el usuario ya está en otra parte", () => {
  test("lanzada desde el formulario y, antes de la respuesta, ida y vuelta: no navega", () => {
    const m = conResultados();
    m.navegacion.editar();
    lanzar(m, 2, 1, 3);
    m.atras();
    m.adelante();
    const antes = structuredClone(m.entradas);
    llegar(m, 2);
    expect(m.vista()).toEqual(formulario);
    expect(m.entradas).toEqual(antes);
  });

  test("lanzada desde el formulario y ya en los resultados anteriores: se actualizan en su sitio", () => {
    const m = conResultados();
    m.navegacion.editar();
    lanzar(m, 2, 1, 3);
    m.atras();
    llegar(m, 2);
    expect(m.vista()).toEqual(resultados(2));
    expect(m.entradas).toEqual([formulario, resultados(2), formulario]);
    expect(m.posicion()).toBe(1);
  });

  test("en un detalle de la búsqueda sustituida: pasa a los resultados nuevos sin añadir entrada", () => {
    const m = conResultados();
    lanzar(m, 2, 1, 3);
    m.navegacion.abrirDetalle(0);
    llegar(m, 2);
    expect(m.vista()).toEqual(resultados(2));
    expect(m.entradas).toEqual([formulario, resultados(1), resultados(2)]);
  });

  test("una búsqueda lanzada desde los resultados los sustituye sin añadir entrada", () => {
    const m = conResultados();
    lanzar(m, 2, 1, 3);
    llegar(m, 2);
    expect(m.entradas).toEqual([formulario, resultados(2)]);
  });

  // El selector de ubicación añade su propia entrada sobre la vista y la deshace al cerrarse.
  test("abrir y cerrar un panel sobre el formulario no cuenta como haberse movido", () => {
    const m = montar();
    lanzar(m, 1);
    m.navegacion.volver(formulario);
    llegar(m, 1);
    expect(m.vista()).toEqual(resultados(1));
  });

  test("un reintento vuelve a contar desde donde esté el usuario", () => {
    const m = montar();
    lanzar(m, 1);
    lanzar(m, 2);
    llegar(m, 1);
    expect(m.vista()).toEqual(resultados(1));
  });

  test.each([
    ["en los resultados", () => {}, resultados(1)],
    ["en un detalle", (m: Montaje) => m.navegacion.abrirDetalle(2), detalle(1, 2)],
    ["en el formulario", (m: Montaje) => m.navegacion.editar(), formulario],
  ])("si la búsqueda nueva falla, quien está %s se queda donde está", (_, mover, vista) => {
    const m = conResultados();
    lanzar(m, 2, 1, 3);
    mover(m);
    const antes = structuredClone(m.entradas);
    llegar(m, 1); // la misma época: solo dejó de haber una búsqueda en camino
    expect(m.vista()).toEqual(vista);
    expect(m.entradas).toEqual(antes);
  });

  test("sin búsqueda previa, una que falla deja en el formulario", () => {
    const m = montar();
    lanzar(m, 1);
    m.navegacion.sincronizar({ epoca: 0, total: null, lanzada: null });
    expect(m.entradas).toEqual([formulario]);
  });
});
