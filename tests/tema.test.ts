// La preferencia de tema es lo único que se guarda, y la página funciona aunque no haya almacenamiento.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { elegirTema, temaActual } from "@lib/tema";

// El guion que va en línea en el <head>, ejecutado tal cual.
const guion = new Function(await Bun.file("src/lib/tema-inicial.js").text()) as () => void;

const global_ = globalThis as unknown as { document?: unknown; localStorage?: unknown };
const original = { document: global_.document, localStorage: global_.localStorage };
let guardado: Map<string, string>;
let datos: Record<string, string | undefined>;

beforeEach(() => {
  guardado = new Map();
  datos = {};
  global_.document = { documentElement: { dataset: datos } };
  global_.localStorage = {
    getItem: (k: string) => guardado.get(k) ?? null,
    setItem: (k: string, v: string) => void guardado.set(k, v),
    removeItem: (k: string) => void guardado.delete(k),
  };
});
// defineProperty: una de las pruebas deja localStorage como un accesor que lanza.
afterEach(() => {
  for (const [nombre, value] of Object.entries(original)) Object.defineProperty(globalThis, nombre, { configurable: true, writable: true, value });
});

function sinAlmacenamiento() {
  Object.defineProperty(global_, "localStorage", {
    configurable: true,
    get() {
      throw new Error("SecurityError");
    },
  });
}

describe("tema", () => {
  test("sin preferencia es sistema: no se marca la página ni se guarda nada", () => {
    guion();
    expect([temaActual(), datos.tema, guardado.size]).toEqual(["sistema", undefined, 0]);
  });

  test("elegir claro u oscuro se aplica, se guarda en una sola clave y el guion lo repone al recargar", () => {
    for (const tema of ["claro", "oscuro"] as const) {
      elegirTema(tema);
      expect([...guardado]).toEqual([["tema", tema]]);
      delete datos.tema; // recarga
      guion();
      expect([datos.tema, temaActual()]).toEqual([tema, tema]);
    }
  });

  test("volver a sistema borra la preferencia", () => {
    elegirTema("oscuro");
    elegirTema("sistema");
    expect([temaActual(), datos.tema, guardado.size]).toEqual(["sistema", undefined, 0]);
  });

  test("ignora un valor guardado que no reconoce", () => {
    guardado.set("tema", "<script>");
    guion();
    expect(datos.tema).toBeUndefined();
  });

  test("sin localStorage no falla y el tema elegido vale en la página", () => {
    sinAlmacenamiento();
    expect(guion).not.toThrow();
    expect(() => elegirTema("oscuro")).not.toThrow();
    expect(temaActual()).toBe("oscuro");
  });
});
