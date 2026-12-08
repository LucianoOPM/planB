// Qué se dice mientras se busca y cuando la búsqueda no llega (PRODUCTO §2.1, DESIGN §8).
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import EstadoEnvio from "@components/EstadoEnvio";
import type { Estado } from "@lib/busqueda";

const nada = () => {};
const html = (tanda: Estado["tanda"], modo: "hoy_ahora" | "indicada" | "propuesta" = "hoy_ahora") =>
  renderToStaticMarkup(<EstadoEnvio tanda={tanda} modo={modo} reintentar={nada} salirAhora={nada} cambiarHora={nada} elegirOtro={nada} />);
const rechazada = (motivo: "hora_expirada" | "punto_no_disponible" | "fuera_de_cobertura") => ({ estado: "rechazada", motivo }) as const;

describe("estado de la búsqueda pedida", () => {
  test("sin nada pendiente no ocupa sitio", () => {
    expect(html({ estado: "inactiva" })).toBe("");
  });

  test("mientras llega se anuncia", () => {
    expect(html({ estado: "cargando", id: 1 })).toContain('role="status"');
    expect(html({ estado: "cargando", id: 1 })).toContain("Armando tu plan…");
  });

  test.each([
    [{ estado: "saturada" }, "Hay muchas búsquedas en este momento."],
    [{ estado: "fallida", causa: "red" }, "No hay conexión."],
    [{ estado: "fallida", causa: "sin_respuesta" }, "La búsqueda tardó demasiado."],
    [{ estado: "fallida", causa: "interno" }, "Algo falló de nuestro lado."],
  ] as const)("%o se explica y se puede reintentar", (tanda, texto) => {
    expect(html(tanda)).toContain('role="alert"');
    expect(html(tanda)).toContain(texto);
    expect(html(tanda)).toContain("Intentar de nuevo");
  });

  test("hora pasada: cambiarla o salir desde ahora; no se sustituye sola", () => {
    const marcado = html(rechazada("hora_expirada"), "indicada");
    expect(marcado).toContain("Esa hora ya pasó.");
    expect(marcado).toContain("Cambiar hora");
    expect(marcado).toContain("Salir desde ahora");
    expect(marcado).not.toContain("Intentar de nuevo");
  });

  test("«solo la fecha» para hoy no habla de una hora que no se eligió", () => {
    const marcado = html(rechazada("hora_expirada"), "propuesta");
    expect(marcado).toContain("«Solo la fecha» es para otro día.");
    expect(marcado).toContain("Salir desde ahora");
  });

  test("origen que ya no sirve: elegir otro", () => {
    expect(html(rechazada("punto_no_disponible"))).toContain("Ese punto de referencia ya no está disponible.");
    expect(html(rechazada("fuera_de_cobertura"))).toContain("Ese origen está fuera de la zona.");
    expect(html(rechazada("fuera_de_cobertura"))).toContain("Elegir un punto");
  });

  test("una solicitud rechazada se dice aunque sus avisos vayan en los campos", () => {
    expect(html({ estado: "invalida", issues: [{ path: ["menores"] }] })).toContain("Revisa lo marcado en el formulario.");
    expect(html({ estado: "invalida", issues: [{ path: ["origen"] }] })).toContain("Vuelve a elegir desde dónde salen.");
  });
});
