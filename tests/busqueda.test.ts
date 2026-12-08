// Reducer de la búsqueda (ARQUITECTURA §5.2): transiciones puras y equivalencia de condiciones.
import { describe, expect, test } from "bun:test";
import { type Accion, estadoInicial, mismasCondiciones, reducir } from "@lib/busqueda";
import { condiciones, plan, tanda } from "./fixtures-cliente";

const aplicar = (...acciones: Accion[]) => acciones.reduce(reducir, estadoInicial());
const buscar = (id: number, o = {}): Accion => ({ tipo: "buscar", id, condiciones: condiciones(o) });
const llega = (id: number, respuesta = tanda([plan(1), plan(2)])): Accion => ({ tipo: "tanda", id, respuesta });
const activa = () => aplicar(buscar(1), llega(1));
const saturada = { estado: "saturada" } as const;
const clave = "0:cafe";

describe("búsqueda nueva", () => {
  test("queda pendiente, separada de la activa, hasta que el servidor responde", () => {
    const e = [buscar(2, { personas: 4 })].reduce(reducir, activa());
    expect(e.activa).toEqual(activa().activa);
    expect(e.pendiente).toEqual(condiciones({ personas: 4 }));
    expect(e.tanda).toEqual({ estado: "cargando", id: 2 });
    expect(e.epoca).toBe(1);
  });

  test("al aceptarse sustituye resultados, condiciones y memoria, sube la época y descarta las alternativas", () => {
    const respuesta = tanda([plan(3)]);
    const e = [{ tipo: "consultar", id: 2, clave } as const, buscar(3, { personas: 4 }), llega(3, respuesta)].reduce(reducir, activa());
    expect(e.activa).toEqual({
      condiciones: condiciones({ personas: 4 }), experiencias: [plan(3)], cortes: [], memoria: respuesta.memoria, motivo: null, pocaVariedad: false,
    });
    expect(e).toMatchObject({ epoca: 2, pendiente: null, tanda: { estado: "inactiva" }, alternativas: {} });
  });

  test("una tanda vacía es un resultado: también sustituye y conserva el motivo", () => {
    const e = [buscar(2, { personas: 4 }), llega(2, tanda([], { motivo: "agotado" }))].reduce(reducir, activa());
    expect(e.activa).toMatchObject({ experiencias: [], motivo: "agotado" });
    expect(e).toMatchObject({ epoca: 2, tanda: { estado: "inactiva" } });
  });

  test("si falla, conserva la activa, su memoria, sus alternativas y las condiciones pendientes", () => {
    const antes = [{ tipo: "consultar", id: 2, clave } as const].reduce(reducir, activa());
    const e = [buscar(3, { personas: 4 }), { tipo: "falloTanda", id: 3, fallo: saturada } as const].reduce(reducir, antes);
    expect(e.activa).toBe(antes.activa);
    expect(e.alternativas).toBe(antes.alternativas);
    expect(e).toMatchObject({ epoca: 1, tanda: saturada, pendiente: condiciones({ personas: 4 }) });
  });

  test("la época sigue desde la inicial: tras recargar no coincide con la de entradas antiguas del historial", () => {
    expect([buscar(1), llega(1)].reduce(reducir, estadoInicial(500)).epoca).toBe(501);
  });

  test("descartar la pendiente deja la activa sin aviso", () => {
    const e = [buscar(2, { personas: 4 }), { tipo: "descartarPendiente" } as const].reduce(reducir, activa());
    expect(e).toEqual(activa());
  });
});

describe("generar más", () => {
  test("añade debajo, toma la memoria devuelta y conserva época, condiciones y alternativas", () => {
    const respuesta = tanda([plan(3)], { motivo: "limite_de_busqueda", pocaVariedad: true }, [plan(1), plan(2), plan(3)]);
    const antes = [{ tipo: "consultar", id: 2, clave } as const].reduce(reducir, activa());
    const e = [{ tipo: "generarMas", id: 3 } as const, llega(3, respuesta)].reduce(reducir, antes);
    expect(e.activa).toEqual({
      condiciones: condiciones(), experiencias: [plan(1), plan(2), plan(3)], cortes: [2], memoria: respuesta.memoria,
      motivo: "limite_de_busqueda", pocaVariedad: true,
    });
    expect(e.epoca).toBe(1);
    expect(e.alternativas).toBe(antes.alternativas);
  });

  test("al empezar abandona la búsqueda nueva que había fallado", () => {
    const e = [buscar(2, { personas: 4 }), { tipo: "falloTanda", id: 2, fallo: saturada } as const, { tipo: "generarMas", id: 3 } as const]
      .reduce(reducir, activa());
    expect(e).toMatchObject({ pendiente: null, tanda: { estado: "cargando", id: 3 } });
  });

  test.each([
    ["no hay búsqueda activa", estadoInicial()],
    ["hay otra tanda en curso", [buscar(2, { personas: 4 })].reduce(reducir, activa())],
    ["el servidor ya indicó el límite de memoria", aplicar(buscar(1), llega(1, tanda([plan(1)], { motivo: "limite_de_memoria" })))],
  ])("no cambia nada si %s", (_, antes) => {
    expect(reducir(antes, { tipo: "generarMas", id: 9 })).toBe(antes);
  });
});

describe("dónde empieza cada tanda añadida", () => {
  const mas = (e: ReturnType<typeof activa>, id: number, planes: Parameters<typeof tanda>[0]) =>
    [{ tipo: "generarMas", id } as const, llega(id, tanda(planes))].reduce(reducir, e);

  test("se marca solo si llegaron ideas, y una búsqueda nueva empieza sin marcas", () => {
    const dos = mas(mas(mas(activa(), 2, [plan(3)]), 3, []), 4, [plan(4)]);
    expect(activa().activa!.cortes).toEqual([]);
    expect(dos.activa!.cortes).toEqual([2, 3]);
    expect([buscar(5, { personas: 4 }), llega(5)].reduce(reducir, dos).activa!.cortes).toEqual([]);
  });
});

describe("respuestas obsoletas", () => {
  const enCurso = [buscar(2, { personas: 4 }), buscar(3, { personas: 5 })].reduce(reducir, activa());

  test.each([
    ["exitosa", llega(2)],
    ["fallida", { tipo: "falloTanda", id: 2, fallo: saturada } as const],
  ])("una tanda %s de una solicitud sustituida no cambia nada", (_, accion) => {
    expect(reducir(enCurso, accion)).toBe(enCurso);
  });

  test.each([
    ["de otra solicitud", { id: 9, epoca: 1, clave }],
    ["de una época anterior", { id: 2, epoca: 0, clave }],
    ["de una ranura que nadie consulta", { id: 2, epoca: 1, clave: "1:cafe" }],
  ])("una respuesta de alternativas %s se descarta, salga bien o mal", (_, o) => {
    const e = [{ tipo: "consultar", id: 2, clave } as const].reduce(reducir, activa());
    expect(reducir(e, { tipo: "alternativas", ...o, alternativas: [], motivo: null })).toBe(e);
    expect(reducir(e, { tipo: "falloAlternativas", ...o, fallo: saturada })).toBe(e);
  });
});

describe("alternativas", () => {
  test("cada ranura tiene su estado y no tocan experiencias, memoria ni la tanda", () => {
    const acciones: Accion[] = [
      { tipo: "consultar", id: 2, clave },
      { tipo: "consultar", id: 3, clave: "1:cafe" },
      { tipo: "alternativas", id: 2, epoca: 1, clave, alternativas: [], motivo: "agotado" },
      { tipo: "falloAlternativas", id: 3, epoca: 1, clave: "1:cafe", fallo: saturada },
    ];
    const e = acciones.reduce(reducir, activa());
    expect(e.alternativas).toEqual({ [clave]: { estado: "lista", alternativas: [], motivo: "agotado" }, "1:cafe": saturada });
    expect(e.activa).toEqual(activa().activa);
    expect(e.tanda).toEqual({ estado: "inactiva" });
  });
});

describe("condiciones equivalentes", () => {
  const iguales = (a: object, b: object) => mismasCondiciones(condiciones(a), condiciones(b));

  test.each([
    ["el mismo límite grupal en otra modalidad", {}, { presupuesto: { pesos: 300, modalidad: "persona" } }],
    ["los intereses en otro orden y repetidos", { intereses: ["comer", "compras"] }, { intereses: ["compras", "comer", "comer"] }],
    ["los valores por defecto escritos", {}, { menores: null, maxMinutos: null, caminando: false, intereses: [] }],
    ["«hoy, desde ahora» omitido", { cuando: undefined }, { cuando: { modo: "hoy_ahora" } }],
  ])("lo son con %s", (_, a, b) => expect(iguales(a, b)).toBe(true));

  const gps = (o: object = {}) => ({ origen: { tipo: "gps", lat: 22.25, lon: -97.86, ...o } });
  test.each([
    ["otro presupuesto", {}, { presupuesto: { pesos: 601, modalidad: "total" } }],
    ["otras personas, aunque el límite grupal coincida", {}, { personas: 3 }],
    ["menores sin especificar o ninguno", {}, { menores: 0 }],
    ["otra hora", {}, { cuando: { modo: "indicada", fecha: "2026-12-12", minuto: 721 } }],
    ["una latitud casi igual: no se redondea", gps(), gps({ lat: 22.2500001 })],
    ["otro radio", gps(), gps({ radioKm: 10 })],
    ["otro punto de referencia", { origen: { tipo: "punto", ref: "denue:1" } }, { origen: { tipo: "punto", ref: "denue:2" } }],
    ["otro municipio", {}, { origen: { tipo: "municipio", codigo: "009" } }],
    ["un tiempo máximo", {}, { maxMinutos: 120 }],
    ["caminando", {}, { caminando: true }],
    ["un interés", {}, { intereses: ["comer"] }],
  ])("no lo son con %s", (_, a, b) => expect(iguales(a, b)).toBe(false));
});
