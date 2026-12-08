// Semántica de los componentes compartidos: lo que dan el teclado y los lectores de pantalla.
import { describe, expect, test } from "bun:test";
import type { ComponentProps, ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Boton from "@components/Boton";
import { Campo, Selector } from "@components/Campo";
import Cargando from "@components/Cargando";
import Chip from "@components/Chip";
import Contador from "@components/Contador";
import ControlTema, { BotonApariencia } from "@components/ControlTema";
import Icono from "@components/Icono";
import Panel from "@components/Panel";
import Segmentado from "@components/Segmentado";
import SelectorUbicacion from "@components/SelectorUbicacion";

const html = renderToStaticMarkup;
const atributo = (marcado: string, nombre: string) => [...marcado.matchAll(new RegExp(` ${nombre}="([^"]*)"`, "gi"))].map((m) => m[1]);

describe("componentes compartidos", () => {
  test("el botón no envía formularios salvo que se pida", () => {
    expect(html(<Boton>Editar</Boton>)).toContain('type="button"');
    expect(html(<Boton type="submit">Encontrar</Boton>)).toContain('type="submit"');
  });

  test("el segmentado es un grupo de radios con leyenda", () => {
    const marcado = html(<Segmentado leyenda="Presupuesto" valor="total" onCambio={() => {}} opciones={[{ valor: "total", texto: "En total" }, { valor: "persona", texto: "Por persona" }]} />);
    expect(marcado).toStartWith("<fieldset");
    expect(marcado).toContain("Presupuesto</legend>");
    expect(atributo(marcado, "type")).toEqual(["radio", "radio"]);
    expect(new Set(atributo(marcado, "name")).size).toBe(1);
    expect(marcado.match(/checked=""/g)).toHaveLength(1);
  });

  test("el botón compacto de apariencia muestra y nombra la preferencia elegida", () => {
    const boton = (tema: "sistema" | "claro" | "oscuro" | null) => html(<BotonApariencia tema={tema} />);
    for (const [tema, etiqueta, icono] of [["sistema", "Apariencia: Sistema", "monitor"], ["claro", "Apariencia: Claro", "sol"], ["oscuro", "Apariencia: Oscuro", "luna"]] as const) {
      expect(boton(tema)).toContain(`aria-label="${etiqueta}"`);
      expect(boton(tema)).toContain(html(<Icono nombre={icono} />));
    }
    // Antes de leer la preferencia: el icono de la predeterminada, sin afirmarla en la etiqueta.
    expect(boton(null)).toContain('aria-label="Apariencia"');
    expect(boton(null)).toContain(html(<Icono nombre="monitor" />));
  });

  test("el chip es una casilla, o un radio, con su texto como etiqueta", () => {
    const marcado = html(<Chip defaultChecked>Comer</Chip>);
    expect(marcado).toStartWith("<label");
    expect(marcado).toContain('type="checkbox"');
    expect(marcado).toContain("Comer</span></label>");
    expect(html(<Chip type="radio" name="radio">3</Chip>)).toContain('type="radio"');
    // Dos clases pegadas dejan de existir sin que nada falle.
    expect(/<span class="([^"]*)"/.exec(marcado)![1]!.split(" ")).toContainValues(["wrap-anywhere", "text-[0.9375rem]"]);
  });

  test("los botones del contador centran su signo", () => {
    const marcado = html(<Contador valor={1} min={1} max={9} que="una persona" onCambio={() => {}} />);
    for (const clases of atributo(marcado.match(/<button[^>]*>/g)!.join(""), "class")) {
      expect(clases.split(" ")).toContainValues(["shrink-0", "items-center", "justify-center"]);
    }
  });

  test("un campo respeta el aviso puesto fuera de él, como el que comparten horas y minutos", () => {
    const marcado = html(<Campo etiqueta="Horas" aria-invalid aria-describedby="aviso-comun" />);
    expect(marcado).toContain('aria-invalid="true"');
    expect(marcado).toContain('aria-describedby="aviso-comun"');
    expect(marcado).toContain("border-error");
  });

  test("un campo puede ocultar a la vista su etiqueta, no a los lectores de pantalla", () => {
    expect(html(<Campo etiqueta="Busca un punto" etiquetaOculta />)).toMatch(/<label[^>]* class="sr-only">Busca un punto<\/label>/);
  });

  test("el campo une etiqueta y error con el control", () => {
    const marcado = html(<Campo etiqueta="Presupuesto" error="Escribe un monto" />);
    const id = atributo(marcado, "id")[0]!;
    expect(atributo(marcado, "for")).toEqual([id]);
    expect(marcado).toContain('aria-invalid="true"');
    expect(marcado).toContain(`aria-describedby="${id}-error"`);
    expect(marcado).toContain(`id="${id}-error"`);
    expect(html(<Campo etiqueta="Punto" />)).not.toContain("aria-invalid");
  });

  test("el selector es un select nativo con etiqueta", () => {
    const marcado = html(
      <Selector etiqueta="Tiempo">
        <option>1 h</option>
      </Selector>,
    );
    expect(marcado).toContain("<select");
    expect(atributo(marcado, "for")).toEqual(atributo(marcado, "id"));
  });

  test("el icono es decorativo y la carga se anuncia", () => {
    expect(html(<Icono nombre="pin" />)).toContain('aria-hidden="true"');
    const carga = html(<Cargando>Armando tu plan…</Cargando>);
    expect(carga).toContain('role="status"');
    expect(carga).toContain("Armando tu plan…");
  });

  // Un <dialog> sin `open` está cerrado, salvo que una clase le dé `display`.
  const cerrado = (marcado: string) => {
    const dialogo = /<dialog[^>]*>/.exec(marcado)![0];
    expect(dialogo).not.toContain(" open");
    expect(atributo(dialogo, "class")[0]!.split(" ")).not.toContainAnyValues(["flex", "grid", "block", "inline-block", "inline-flex"]);
  };

  test("apariencia: botón con nombre que abre un panel cerrado al cargar; en el servidor no marca ninguna opción", () => {
    const marcado = html(<ControlTema />);
    expect(marcado).toContain('aria-label="Apariencia"');
    expect(marcado).toContain('aria-haspopup="dialog"');
    expect(marcado).toMatch(/<dialog[^>]* aria-label="Apariencia"/);
    cerrado(marcado);
    expect(marcado).toMatch(/<form method="dialog">.*Cerrar<\/button>/);
    expect(marcado).not.toContain("popover");
    expect(marcado).not.toContain('checked=""');
    // Dos grupos (cabecera ancha y panel), cada uno con su propio nombre.
    expect(new Set(atributo(marcado, "name")).size).toBe(2);
  });

  test("ubicación: la cabecera abre un panel con título, cerrado al cargar", () => {
    const marcado = html(<SelectorUbicacion nombre="Plaza de Armas">contenido</SelectorUbicacion>);
    expect(marcado).toContain("Plaza de Armas");
    expect(marcado).toContain('aria-haspopup="dialog"');
    cerrado(marcado);
    const [titulo] = atributo(marcado, "aria-labelledby");
    expect(marcado).toContain(`<h2 id="${titulo}"`);
    expect(marcado).toMatch(/<form method="dialog"><button[^>]* aria-label="Cerrar"/);
    expect(marcado).not.toContain("popover");
  });

  test("el panel solo se cierra al pulsar fuera de su contenido", () => {
    let cierres = 0;
    const dialogo = { close: () => cierres++ };
    const { onClick } = (Panel({}) as ReactElement<ComponentProps<"dialog">>).props;
    onClick!({ target: {}, currentTarget: dialogo } as never);
    expect(cierres).toBe(0);
    onClick!({ target: dialogo, currentTarget: dialogo } as never);
    expect(cierres).toBe(1);
  });
});
