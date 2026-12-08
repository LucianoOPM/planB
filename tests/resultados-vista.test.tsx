// La pantalla de resultados (PRODUCTO §2.5, DESIGN §8): qué se ve y qué se puede hacer en cada estado. Planes ficticios.
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import Resultados, { type AccionesDeResultados } from "@components/Resultados";
import { type Estado, estadoInicial } from "@lib/busqueda";
import { EJEMPLOS } from "@muestra/resultados";
import { condiciones, tanda } from "./fixtures-cliente";

type Activa = NonNullable<Estado["activa"]>;

const nada = () => {};
const acciones: AccionesDeResultados = {
  abrir: nada, editar: nada, cambiar: nada, generarMas: nada, reintentar: nada, descartar: nada, nueva: nada, ampliar: nada, salirAhora: nada,
};
const gps = (radioKm: number) => condiciones({ origen: { tipo: "gps", lat: 22.2455, lon: -97.86, radioKm } as never });

function html(activa: Partial<Activa> = {}, resto: Partial<Estado> = {}) {
  const estado = {
    ...estadoInicial(1), ...resto,
    activa: {
      condiciones: condiciones(), memoria: tanda([]).memoria, experiencias: [EJEMPLOS.estimado, EJEMPLOS.desconocido],
      cortes: [], motivo: null, pocaVariedad: false, ...activa,
    },
  };
  return renderToStaticMarkup(<Resultados estado={estado} acciones={acciones} />);
}
const vacia = (activa: Partial<Activa>, resto: Partial<Estado> = {}) => html({ experiencias: [], motivo: "agotado", ...activa }, resto);
/** El nombre de cada botón, como se lee. */
const botones = (marcado: string) => [...marcado.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, "").trim());

describe("con planes", () => {
  const marcado = html();

  test("cada plan dice su experiencia, sus paradas en orden y su costo", () => {
    for (const texto of ["Salir a comer", "Café y algo dulce", "Restaurante de ejemplo", "Restaurante", "$300 – $420 para 2", "Costo por confirmar", "Dentro del horario publicado"]) {
      expect(marcado).toContain(texto);
    }
    expect(botones(marcado)).toContain("Salir a comer");
  });

  test("resume las condiciones, dice los supuestos una vez y atribuye las fuentes", () => {
    expect(marcado).toContain("$600 en total · 2 personas");
    expect(marcado.match(/Transporte aparte/g)).toHaveLength(1);
    expect(marcado).toContain("INEGI (DENUE)");
  });

  test("la isla ofrece editar y más ideas", () => {
    expect(botones(marcado)).toEqual(expect.arrayContaining(["Editar", "Dame más ideas"]));
  });

  test("las tandas añadidas se separan sin quitar las anteriores", () => {
    const dos = html({ experiencias: [EJEMPLOS.estimado, EJEMPLOS.desconocido, EJEMPLOS.gratis], cortes: [2] });
    expect(dos.match(/>Más ideas</g)).toHaveLength(1);
    expect(dos).toContain("Se agregó 1 idea");
    expect(dos.indexOf("Café y algo dulce")).toBeLessThan(dos.indexOf("Paseo al aire libre"));
  });

  test("mientras llegan más, lo que había sigue y el botón no se puede repetir", () => {
    const cargando = html({}, { tanda: { estado: "cargando", id: 2 } });
    expect(cargando).toContain("Buscando más ideas…");
    expect(cargando).toContain("Las anteriores siguen disponibles.");
    expect(cargando).toContain("Salir a comer");
    expect(cargando).toContain('aria-disabled="true"');
  });

  test("si fallan, las ideas siguen y se reintenta desde la isla", () => {
    const fallida = html({}, { tanda: { estado: "fallida", causa: "red" } });
    expect(fallida).toContain("No hay conexión.");
    expect(fallida).toContain("Tus ideas anteriores siguen aquí.");
    expect(fallida).toContain("Salir a comer");
    // Etiqueta corta: la isla no cambia de alto entre pedir y reintentar.
    expect(botones(fallida)).toContain("Reintentar");
    expect(botones(fallida)).not.toContain("Dame más ideas");
  });

  test("una hora que ya pasó se resuelve con su aviso, sin un botón que volvería a fallar", () => {
    const pasada = html({}, { tanda: { estado: "rechazada", motivo: "hora_expirada" } });
    expect(botones(pasada)).toEqual(expect.arrayContaining(["Cambiar hora", "Salir desde ahora", "Editar"]));
    expect(botones(pasada)).not.toContain("Dame más ideas");
  });

  test("agotada: se dice y no queda el botón", () => {
    const agotada = html({ motivo: "agotado" });
    expect(agotada).toContain("Ya viste todo lo que sale con estas condiciones.");
    expect(botones(agotada)).not.toContain("Dame más ideas");
  });

  test("agotada: el porqué sigue a la vista aunque falle una búsqueda nueva", () => {
    const marcado = html({ motivo: "agotado" }, { pendiente: condiciones({ personas: 4 }), tanda: { estado: "saturada" } });
    expect(marcado).toContain("Ya viste todo lo que sale con estas condiciones.");
  });

  test("acotada no es agotada: puede haber más y se puede seguir pidiendo", () => {
    const acotada = html({ motivo: "limite_de_busqueda" });
    expect(acotada).toContain("Puede haber más.");
    expect(acotada).not.toContain("Ya viste todo");
    expect(botones(acotada)).toContain("Dame más ideas");
  });

  test("al límite de memoria: editar o empezar otra", () => {
    const llena = html({ motivo: "limite_de_memoria" });
    expect(llena).toContain("Llegamos al máximo de ideas para esta búsqueda.");
    expect(botones(llena)).toEqual(expect.arrayContaining(["Editar", "Búsqueda nueva"]));
    expect(botones(llena)).not.toContain("Dame más ideas");
  });

  test("una búsqueda nueva que falla deja ver la anterior y se puede descartar", () => {
    const otra = html({}, { pendiente: condiciones({ personas: 4 }), tanda: { estado: "saturada" } });
    expect(otra).toContain("Sigues viendo la búsqueda anterior.");
    expect(botones(otra)).toEqual(expect.arrayContaining(["Intentar de nuevo", "Descartar el cambio", "Dame más ideas"]));
    expect(otra).not.toContain("Tus ideas anteriores siguen aquí.");
  });
});

describe("sin planes", () => {
  test("agotada con radio: propone ampliarlo, sin hacerlo solo, y no hay isla", () => {
    const marcado = vacia({ condiciones: gps(5) });
    expect(marcado).toContain("Con estas condiciones no sale ningún plan.");
    expect(botones(marcado)).toEqual(["Buscar hasta 10 km", "Cambiar presupuesto", "Cambiar día u hora"]);
  });

  test("con el radio máximo no hay qué ampliar", () => {
    expect(botones(vacia({ condiciones: gps(50) }))).toEqual(["Cambiar presupuesto", "Cambiar día u hora"]);
  });

  test("en todo un municipio ofrece elegir un punto, sin hablar de un radio que no usa", () => {
    const marcado = vacia({});
    expect(marcado).toContain("Prueba un cambio. Nada cambia si no lo eliges.");
    expect(marcado).not.toContain("radio");
    expect(botones(marcado)).toEqual(["Cambiar presupuesto", "Cambiar día u hora", "Elegir un punto de referencia"]);
  });

  test("con un tiempo máximo ofrece cambiarlo", () => {
    expect(botones(vacia({ condiciones: condiciones({ maxMinutos: 30 }) }))).toEqual([
      "Cambiar tiempo disponible", "Cambiar presupuesto", "Cambiar día u hora", "Elegir un punto de referencia",
    ]);
  });

  test("acotada: podría haber alguno y se puede seguir buscando", () => {
    const marcado = vacia({ motivo: "limite_de_busqueda" });
    expect(marcado).toContain("Todavía no encontramos un plan.");
    expect(botones(marcado)).toEqual(["Buscar de nuevo", "Editar búsqueda"]);
  });

  test("si ese «buscar de nuevo» falla, se reintenta ahí mismo", () => {
    const marcado = vacia({ motivo: "limite_de_busqueda" }, { tanda: { estado: "saturada" } });
    expect(botones(marcado)).toContain("Intentar de nuevo");
  });
});
