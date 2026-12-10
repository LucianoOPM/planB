// A dónde van el foco y la vista tras enviar el formulario.
import { expect, test } from "bun:test";
import { atenderAviso } from "@lib/foco";

/** Raíz simulada: responde a cada selector con lo que se le dé. */
const raiz = (invalido: object | null, alerta: object | null) =>
  ({ querySelector: (selector: string) => (selector === '[role="alert"]' ? alerta : invalido) }) as unknown as ParentNode;

test("el foco va al primer campo con aviso, abriendo las opciones donde esté", () => {
  const hechos: string[] = [];
  const campo = {
    closest: () => ({ setAttribute: (nombre: string) => hechos.push(nombre) }),
    focus: () => hechos.push("foco"),
  };
  atenderAviso(raiz(campo, null));
  expect(hechos).toEqual(["open", "foco"]);
});

// En Chromium scrollIntoView devuelve una promesa; un efecto de React la tomaría por su limpieza y se caería.
test("sin campo que corregir pone el fallo a la vista y no devuelve nada", () => {
  let desplazado = 0;
  const alerta = { scrollIntoView: () => (desplazado++, Promise.resolve()) };
  expect(atenderAviso(raiz(null, alerta)) as unknown).toBeUndefined();
  expect(desplazado).toBe(1);
});
