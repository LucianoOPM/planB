// Coordinación de las peticiones del cliente (ARQUITECTURA §5.2): qué se envía, cuándo, y qué respuestas cuentan. Actions y
// temporizadores falsos; las solicitudes se validan con los contratos reales.
import { afterAll, beforeAll, describe, expect, setSystemTime, test } from "bun:test";
import type { actions } from "astro:actions";
import { type Accion, estadoInicial, reducir } from "@lib/busqueda";
import { type Acciones, crearPeticiones } from "@lib/peticiones";
import { CARGA } from "@config/carga";
import { peticionAlternativas } from "@contratos/alternativas";
import { peticionGenerar } from "@contratos/generar";
import { condiciones, plan, tanda } from "./fixtures-cliente";

// Solo tipos: `tsc` falla si el cliente de `astro:actions` deja de encajar en lo que se inyecta.
export const _clienteTipado = (cliente: typeof actions): Acciones => cliente;

beforeAll(() => void setSystemTime(new Date("2026-12-07T15:00:00Z")));
afterAll(() => void setSystemTime());

const turno = () => Bun.sleep(0);

type Llamada = {
  accion: "generar" | "alternativas";
  entrada: any;
  responder: (data: unknown) => Promise<void>;
  rechazar: (error: object) => Promise<void>;
  sinRed: () => Promise<void>;
};

function montar() {
  const llamadas: Llamada[] = [];
  const falsa = (accion: Llamada["accion"]) => (entrada: unknown) =>
    new Promise<any>((resolver, fallar) => llamadas.push({
      accion, entrada,
      responder: (data) => (resolver({ data, error: undefined }), turno()),
      rechazar: (error) => (resolver({ data: undefined, error }), turno()),
      sinRed: () => (fallar(new TypeError("Failed to fetch")), turno()),
    }));
  let siguiente = 0;
  const temporizadores = new Map<number, { vencer: () => void; ms: number }>();
  const despachadas: Accion[] = [];
  // `despachar` no refresca nada: las guardias no pueden depender de un render.
  const peticiones = crearPeticiones({
    acciones: { generar: falsa("generar"), alternativas: falsa("alternativas") },
    inicial: estadoInicial(),
    despachar: (a) => void despachadas.push(a),
    programar: (vencer, ms) => (temporizadores.set(++siguiente, { vencer, ms }), siguiente),
    cancelar: (t) => void temporizadores.delete(t as number),
  });
  const vencer = () => {
    for (const [t, { vencer: f }] of [...temporizadores]) (temporizadores.delete(t), f());
  };
  return { peticiones, llamadas, temporizadores, despachadas, vencer, estado: peticiones.estado };
}

/** Con una búsqueda activa de dos experiencias. */
async function conActiva(respuesta = tanda([plan(1), plan(2)])) {
  const m = montar();
  m.peticiones.buscar(condiciones());
  await m.llamadas[0]!.responder(respuesta);
  return m;
}

const SATURADA = { type: "AstroActionError", code: "SERVICE_UNAVAILABLE" };
const INTERNA = { type: "AstroActionError", code: "INTERNAL_SERVER_ERROR" };

describe("lo que se envía", () => {
  test("la búsqueda nueva va sin memoria y cumple el contrato", () => {
    const { peticiones, llamadas } = montar();
    expect(peticiones.buscar(condiciones())).toBe("enviada");
    expect(llamadas[0]!.entrada).toEqual(condiciones());
    expect(peticionGenerar.safeParse(llamadas[0]!.entrada).success).toBe(true);
  });

  test("generar más usa las condiciones activas y la última memoria aceptada, tal cual", async () => {
    const respuesta = tanda([plan(1), plan(2)]);
    const { peticiones, llamadas } = await conActiva(respuesta);
    // Una búsqueda distinta que falla no cambia ni las condiciones ni la memoria de «generar más».
    peticiones.buscar(condiciones({ personas: 5 }));
    await llamadas[1]!.rechazar(SATURADA);
    peticiones.generarMas();
    expect(llamadas[2]!.entrada).toEqual({ ...condiciones(), memoria: respuesta.memoria });
    expect(llamadas[2]!.entrada.memoria).toBe(respuesta.memoria);
    expect(peticionGenerar.safeParse(llamadas[2]!.entrada).success).toBe(true);
  });

  test("las alternativas llevan las condiciones, la semilla, el plan en referencias, su inicio y la ranura", async () => {
    const { peticiones, llamadas } = await conActiva();
    peticiones.consultar(1, "cafe");
    expect(llamadas[1]!.entrada).toEqual({
      ...condiciones(), semilla: "semilla-del-servidor", inicio: plan(2).inicio, ranura: "cafe",
      plan: { plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: "denue:21" }, { ranura: "cafe", ref: "denue:22" }] },
    });
    expect(peticionAlternativas.safeParse(llamadas[1]!.entrada).success).toBe(true);
  });

  test.each([["una experiencia que no existe", 9, "cafe"], ["una ranura que el plan no tiene", 0, "cena"]])(
    "no consulta %s", async (_, indice, ranura) => {
      const { peticiones, llamadas } = await conActiva();
      peticiones.consultar(indice as number, ranura as string);
      expect(llamadas).toHaveLength(1);
    });
});

describe("duplicados, antes de cualquier render", () => {
  test("dos veces la misma búsqueda, también como búsqueda nueva explícita, envían una", () => {
    const { peticiones, llamadas } = montar();
    peticiones.buscar(condiciones());
    expect(peticiones.buscar(condiciones())).toBe("ignorada");
    expect(peticiones.buscar(condiciones(), { nueva: true })).toBe("ignorada");
    expect(llamadas).toHaveLength(1);
  });

  test("dos veces «generar más», y dos consultas de la misma ranura, envían una de cada", async () => {
    const { peticiones, llamadas } = await conActiva();
    peticiones.generarMas();
    peticiones.generarMas();
    peticiones.consultar(0, "cafe");
    peticiones.consultar(0, "cafe");
    expect(llamadas.slice(1).map((l) => l.accion)).toEqual(["generar", "alternativas"]);
  });

  test("las de distintas ranuras van en paralelo y cada respuesta queda en la suya", async () => {
    const { peticiones, llamadas, estado } = await conActiva();
    peticiones.consultar(0, "cafe");
    peticiones.consultar(0, "exposicion");
    await llamadas[2]!.responder({ tipo: "alternativas", alternativas: [], motivo: "agotado" });
    await llamadas[1]!.rechazar(SATURADA);
    expect(estado().alternativas).toEqual({
      "0:cafe": { estado: "saturada" }, "0:exposicion": { estado: "lista", alternativas: [], motivo: "agotado" },
    });
    peticiones.consultar(0, "cafe"); // reintento explícito de una consulta fallida
    expect(llamadas).toHaveLength(4);
  });
});

describe("búsquedas equivalentes", () => {
  test("repetir la activa no pide nada; con «nueva» sí, sin memoria", async () => {
    const { peticiones, llamadas } = await conActiva();
    expect(peticiones.buscar(condiciones({ presupuesto: { pesos: 300, modalidad: "persona" } }))).toBe("vigente");
    expect(llamadas).toHaveLength(1);
    expect(peticiones.buscar(condiciones(), { nueva: true })).toBe("enviada");
    expect(llamadas[1]!.entrada).toEqual(condiciones());
  });

  test("sin resultados, repetirla vuelve a pedir", async () => {
    const { peticiones, llamadas } = await conActiva(tanda([], { motivo: "agotado" }));
    expect(peticiones.buscar(condiciones())).toBe("enviada");
    expect(llamadas).toHaveLength(2);
  });

  test("volver a las condiciones activas descarta la pendiente, y su respuesta no cuenta", async () => {
    const { peticiones, llamadas, estado, temporizadores } = await conActiva();
    peticiones.buscar(condiciones({ personas: 5 }));
    expect(peticiones.buscar(condiciones())).toBe("vigente");
    expect(temporizadores.size).toBe(0);
    await llamadas[1]!.responder(tanda([plan(3)]));
    expect(estado()).toMatchObject({ epoca: 1, pendiente: null, tanda: { estado: "inactiva" } });
  });

  test("repetir la activa no interrumpe un «generar más»", async () => {
    const { peticiones, estado, temporizadores } = await conActiva();
    peticiones.generarMas();
    peticiones.buscar(condiciones());
    expect(estado().tanda.estado).toBe("cargando");
    expect(temporizadores.size).toBe(1);
  });
});

describe("sustitución y respuestas obsoletas", () => {
  test.each([
    ["exitosa", (l: Llamada) => l.responder(tanda([plan(3)]))],
    ["fallida", (l: Llamada) => l.rechazar(INTERNA)],
    ["sin red", (l: Llamada) => l.sinRed()],
  ])("una búsqueda distinta sustituye a la pendiente; la respuesta %s de la anterior no cambia nada", async (_, terminar) => {
    const { peticiones, llamadas, estado, despachadas, temporizadores } = montar();
    peticiones.buscar(condiciones());
    peticiones.buscar(condiciones({ personas: 5 }));
    expect(llamadas).toHaveLength(2);
    expect(temporizadores.size).toBe(1); // el de la sustituida se liberó
    const antes = despachadas.length;
    await terminar(llamadas[0]!);
    expect(despachadas).toHaveLength(antes);
    await llamadas[1]!.responder(tanda([plan(4)]));
    expect(estado().activa!.condiciones.personas).toBe(5);
  });

  test("una búsqueda nueva sustituye a un «generar más» en curso", async () => {
    const { peticiones, llamadas, estado } = await conActiva();
    peticiones.generarMas();
    peticiones.buscar(condiciones({ personas: 5 }));
    await llamadas[1]!.responder(tanda([plan(3)]));
    expect(estado().activa!.experiencias).toEqual([plan(1), plan(2)]);
    await llamadas[2]!.responder(tanda([plan(4)]));
    expect(estado().activa!.experiencias).toEqual([plan(4)]);
  });

  test("al aceptar una búsqueda nueva se invalidan las alternativas en curso", async () => {
    const { peticiones, llamadas, estado, temporizadores } = await conActiva();
    peticiones.consultar(0, "cafe");
    peticiones.buscar(condiciones({ personas: 5 }));
    await llamadas[2]!.responder(tanda([plan(3)]));
    expect(temporizadores.size).toBe(0);
    await llamadas[1]!.responder({ tipo: "alternativas", alternativas: [], motivo: null });
    expect(estado().alternativas).toEqual({});
  });

  test("el estado del coordinador es el que produce el reducer con lo despachado", async () => {
    const { peticiones, llamadas, estado, despachadas } = await conActiva();
    peticiones.consultar(0, "cafe");
    peticiones.generarMas();
    await llamadas[2]!.responder(tanda([plan(3)]));
    expect(despachadas.reduce(reducir, estadoInicial())).toEqual(estado());
  });
});

describe("fallos y resultados", () => {
  test.each([
    ["saturación", (l: Llamada) => l.rechazar(SATURADA), { estado: "saturada" }],
    ["fallo interno", (l: Llamada) => l.rechazar(INTERNA), { estado: "fallida", causa: "interno" }],
    ["cuerpo rechazado por tamaño", (l: Llamada) => l.rechazar({ type: "AstroActionError", code: "CONTENT_TOO_LARGE" }), { estado: "fallida", causa: "interno" }],
    ["excepción de red", (l: Llamada) => l.sinRed(), { estado: "fallida", causa: "red" }],
    ["error de entrada", (l: Llamada) => l.rechazar({ type: "AstroActionInputError", code: "BAD_REQUEST", issues: [{ path: ["personas"], code: "too_big" }] }),
      { estado: "invalida", issues: [{ path: ["personas"], code: "too_big" }] }],
    ["hora expirada", (l: Llamada) => l.responder({ tipo: "hora_expirada" }), { estado: "rechazada", motivo: "hora_expirada" }],
    ["fuera de cobertura", (l: Llamada) => l.responder({ tipo: "fuera_de_cobertura" }), { estado: "rechazada", motivo: "fuera_de_cobertura" }],
    ["punto no disponible", (l: Llamada) => l.responder({ tipo: "punto_no_disponible" }), { estado: "rechazada", motivo: "punto_no_disponible" }],
  ])("%s: se distingue y conserva resultados y memoria, sin reintentar", async (_, terminar, esperado) => {
    const { peticiones, llamadas, estado, temporizadores } = await conActiva();
    const activa = estado().activa;
    for (const lanzar of [() => peticiones.generarMas(), () => peticiones.buscar(condiciones({ personas: 5 }))]) {
      lanzar();
      await terminar(llamadas.at(-1)!);
      expect(estado().tanda).toEqual(esperado as never);
      expect(estado().activa).toBe(activa);
    }
    expect(llamadas).toHaveLength(3);
    expect(temporizadores.size).toBe(0);
  });

  test("un plan no disponible al consultar alternativas no toca el plan", async () => {
    const { peticiones, llamadas, estado } = await conActiva();
    const activa = estado().activa;
    peticiones.consultar(0, "cafe");
    await llamadas[1]!.responder({ tipo: "plan_no_disponible" });
    expect(estado().alternativas["0:cafe"]).toEqual({ estado: "rechazada", motivo: "plan_no_disponible" });
    expect(estado().activa).toBe(activa);
  });

  test("reintentar «generar más» reenvía la misma memoria", async () => {
    const { peticiones, llamadas } = await conActiva();
    peticiones.generarMas();
    await llamadas[1]!.sinRed();
    peticiones.reintentar();
    expect(llamadas[2]!.entrada).toEqual(llamadas[1]!.entrada);
  });

  test("reintentar una búsqueda nueva fallida la reenvía sin memoria, aunque equivalga a la activa", async () => {
    const { peticiones, llamadas } = await conActiva();
    peticiones.buscar(condiciones(), { nueva: true });
    await llamadas[1]!.rechazar(SATURADA);
    peticiones.reintentar();
    expect(llamadas[2]!.entrada).toEqual(condiciones());
  });

  test("reintentar sin un fallo no hace nada", async () => {
    const { peticiones, llamadas } = await conActiva();
    peticiones.reintentar();
    expect(llamadas).toHaveLength(1);
  });
});

describe("plazo de espera del cliente", () => {
  test("es de 20 s por solicitud", async () => {
    const { peticiones, temporizadores } = await conActiva();
    peticiones.generarMas();
    peticiones.consultar(0, "cafe");
    expect(CARGA.esperaClienteMs).toBe(20_000);
    expect([...temporizadores.values()].map((t) => t.ms)).toEqual([20_000, 20_000]);
  });

  test.each([
    ["exitosa", (l: Llamada) => l.responder(tanda([plan(3)]))],
    ["fallida", (l: Llamada) => l.rechazar(SATURADA)],
  ])("vencido, falla como sin respuesta y la respuesta %s que llega tarde se descarta", async (_, terminar) => {
    const { peticiones, llamadas, estado, vencer, despachadas } = await conActiva();
    peticiones.generarMas();
    peticiones.consultar(0, "cafe");
    vencer();
    const sinRespuesta = { estado: "fallida", causa: "sin_respuesta" };
    expect(estado().tanda).toEqual(sinRespuesta as never);
    expect(estado().alternativas["0:cafe"]).toEqual(sinRespuesta as never);
    const antes = despachadas.length;
    await terminar(llamadas[1]!);
    await llamadas[2]!.responder({ tipo: "alternativas", alternativas: [], motivo: null });
    expect(despachadas).toHaveLength(antes);
  });

  test("el temporizador de una solicitud terminada o sustituida no afecta a la siguiente", async () => {
    const { peticiones, llamadas, temporizadores, estado } = await conActiva();
    peticiones.generarMas();
    const [viejo] = [...temporizadores.values()];
    await llamadas[1]!.responder(tanda([plan(3)]));
    peticiones.generarMas();
    viejo!.vencer(); // aunque el temporizador cancelado llegara a dispararse
    expect(estado().tanda.estado).toBe("cargando");
    expect(temporizadores.size).toBe(1);
  });

  test("al desmontar se liberan los temporizadores y ninguna respuesta se despacha", async () => {
    const { peticiones, llamadas, temporizadores, despachadas } = await conActiva();
    peticiones.generarMas();
    peticiones.consultar(0, "cafe");
    peticiones.liberar();
    expect(temporizadores.size).toBe(0);
    const antes = despachadas.length;
    await llamadas[1]!.responder(tanda([plan(3)]));
    await llamadas[2]!.sinRed();
    expect(despachadas).toHaveLength(antes);
  });

  test("sigue sirviendo tras liberar: React puede montar, limpiar y volver a montar", async () => {
    const { peticiones, llamadas, estado } = montar();
    peticiones.liberar();
    peticiones.buscar(condiciones());
    await llamadas[0]!.responder(tanda([plan(1)]));
    expect(estado().epoca).toBe(1);
  });
});

describe("descartar una búsqueda nueva", () => {
  test("deja la activa sin aviso y deja de esperar la que estaba en camino", async () => {
    const m = await conActiva();
    m.peticiones.buscar(condiciones({ personas: 4 }));
    m.peticiones.descartar();
    expect(m.estado()).toMatchObject({ pendiente: null, tanda: { estado: "inactiva" } });
    expect(m.temporizadores.size).toBe(0);
    await m.llamadas[1]!.responder(tanda([plan(9)]));
    expect(m.estado().activa!.experiencias).toHaveLength(2);
  });

  test("sin nada pendiente no hace nada, tampoco con «Generar más» en camino", async () => {
    const m = await conActiva();
    m.peticiones.generarMas();
    m.peticiones.descartar();
    expect(m.estado().tanda).toMatchObject({ estado: "cargando" });
  });
});
