// Control de carga de las Actions (src/features/plan/carga.ts): cupos por Action y plazo cooperativo de carga, con reloj
// inyectado y un repositorio falso. Sin base de datos.
import { describe, expect, test } from "bun:test";
import { conPlazo, crearCupo, crearPlazo, Interrumpida } from "@plan/carga";
import { PlanServicio, type PeticionAlternativas, type PeticionPlanes } from "@plan/servicio";
import { DOMINGO, hhmm, lugar } from "./fixtures-plan";

function pendiente() {
  let resolver!: () => void;
  const promesa = new Promise<void>((r) => (resolver = r));
  return { promesa, resolver };
}

describe("cupos", () => {
  test("admite hasta el máximo y rechaza la siguiente sin ejecutarla", async () => {
    const cupo = crearCupo(2);
    const [a, b] = [pendiente(), pendiente()];
    const dentro = [cupo(() => a.promesa), cupo(() => b.promesa)];
    let ejecutada = false;
    await expect(cupo(async () => void (ejecutada = true))).rejects.toMatchObject({ motivo: "saturado" });
    expect(ejecutada).toBe(false);
    a.resolver();
    b.resolver();
    await Promise.all(dentro);
  });

  test("cada contador es independiente", async () => {
    const [generar, alternativas] = [crearCupo(1), crearCupo(1)];
    const a = pendiente();
    const ocupado = generar(() => a.promesa);
    expect(await alternativas(async () => "libre")).toBe("libre");
    await expect(generar(async () => {})).rejects.toMatchObject({ motivo: "saturado" });
    a.resolver();
    await ocupado;
  });

  test.each([
    ["un resultado", async () => {}],
    ["un error", async () => { throw new Error("consulta fallida"); }],
    ["un error lanzado antes de devolver la promesa", (() => { throw new Error("fallo inmediato"); }) as () => Promise<void>],
    ["el plazo agotado", async () => { throw new Interrumpida("plazo_agotado"); }],
    ["la desconexión", async () => { throw new Interrumpida("desconectado"); }],
  ])("libera el cupo tras %s", async (_, tarea) => {
    const cupo = crearCupo(1);
    await cupo(tarea).catch(() => {});
    expect(await cupo(async () => "libre")).toBe("libre");
  });
});

describe("plazo", () => {
  test("pasa antes del límite y falla al alcanzarlo", () => {
    let ahora = 500;
    const comprobar = crearPlazo(10_000, new AbortController().signal, () => ahora);
    ahora = 10_499;
    expect(comprobar).not.toThrow();
    ahora = 10_500;
    expect(comprobar).toThrow(new Interrumpida("plazo_agotado"));
  });

  test("falla si el cliente ya cerró la conexión", () => {
    const control = new AbortController();
    const comprobar = crearPlazo(10_000, control.signal, () => 0);
    control.abort();
    expect(comprobar).toThrow(new Interrumpida("desconectado"));
  });
});

describe("carga de un plan con plazo", () => {
  const lugares = [lugar("museo"), lugar("cafeteria_neveria")];
  const AHORA = new Date(`${DOMINGO}T15:00:00Z`);
  const peticion: PeticionPlanes = {
    presupuesto: { pesos: 1000, modalidad: "total" }, personas: 2, menores: null, cuando: { modo: "indicada", fecha: DOMINGO, minuto: hhmm(12) },
    origen: { tipo: "municipio", codigo: "038" }, maxMinutos: null, caminando: false, intereses: ["comer"],
    memoria: { semilla: "s", generacion: 1, experiencias: [], anclas: [lugares[0]!.ref] },
  };
  const consulta: PeticionAlternativas = {
    ...peticion, semilla: "s", inicio: { fecha: DOMINGO, minuto: hhmm(12) }, ranura: "cafe",
    plan: { plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: lugares[0]!.ref }, { ranura: "cafe", ref: lugares[1]!.ref }] },
  };

  /** Repositorio falso: anota cada paso y ejecuta lo que se le pida antes de que termine. */
  function preparar({ conLimite = true } = {}) {
    let ahora = 0;
    const control = new AbortController();
    const pasos: string[] = [];
    const durante: Partial<Record<string, () => unknown>> = {};
    const paso = <T>(nombre: string, valor: T) => async () => {
      pasos.push(nombre);
      await durante[nombre]?.();
      return valor;
    };
    const falso = {
      cargarCandidatos: paso("candidatos", lugares),
      cargarPorRef: paso("referencias", new Map(lugares.map((l) => [l.ref, l]))),
      cargarIntereses: paso("intereses", new Map([["cafeteria_neveria", ["comer"]]])),
      cargarActividades: paso("actividades", new Map<string, string[]>()),
      cargarFichas: paso("fichas", new Map()),
    };
    const comprobar = conLimite ? crearPlazo(10_000, control.signal, () => ahora) : () => {};
    const servicio = new PlanServicio(conPlazo(falso, comprobar), undefined, () => {
      comprobar();
      pasos.push("motor");
    });
    return { servicio, pasos, durante, vencer: () => void (ahora = 10_000), desconectar: () => control.abort() };
  }

  test("dentro del plazo carga todo, ejecuta el motor y responde igual que sin plazo", async () => {
    const conLimite = preparar(), sinLimite = preparar({ conLimite: false });
    const respuesta = await conLimite.servicio.generar(peticion, AHORA);
    expect(respuesta).toEqual(await sinLimite.servicio.generar(peticion, AHORA));
    expect(conLimite.pasos).toEqual(["candidatos", "intereses", "referencias", "motor", "fichas"]);
    const otra = preparar();
    expect((await otra.servicio.alternativas(consulta, AHORA)).tipo).toBe("alternativas");
    expect(otra.pasos).toEqual(["referencias", "candidatos", "actividades", "intereses", "motor", "fichas"]);
  });

  test("vencido antes de empezar: no inicia ninguna carga", async () => {
    const p = preparar();
    p.vencer();
    await expect(p.servicio.generar(peticion, AHORA)).rejects.toMatchObject({ motivo: "plazo_agotado" });
    expect(p.pasos).toEqual([]);
  });

  test("vence durante un paso: ese paso termina, no empieza otro y no hay resultado parcial", async () => {
    const p = preparar();
    const espera = pendiente();
    let terminada = false;
    p.durante.candidatos = () => {
      p.vencer();
      return espera.promesa;
    };
    const generacion = p.servicio.generar(peticion, AHORA).finally(() => (terminada = true));
    await Bun.sleep(20);
    expect(terminada).toBe(false); // la consulta en curso no se cancela
    espera.resolver();
    await expect(generacion).rejects.toMatchObject({ motivo: "plazo_agotado" });
    expect(p.pasos).toEqual(["candidatos"]);
  });

  test("un paso que termina fuera de plazo no entrega su resultado", async () => {
    let ahora = 0;
    const comprobar = crearPlazo(10_000, new AbortController().signal, () => ahora);
    const lento = async <T>(valor: T) => ((ahora = 10_000), valor);
    const repositorio = conPlazo(
      { cargarCandidatos: () => lento(lugares), cargarPorRef: () => lento(new Map()), cargarIntereses: () => lento(new Map()), cargarActividades: () => lento(new Map()), cargarFichas: () => lento(new Map()) },
      comprobar,
    );
    await expect(repositorio.cargarCandidatos({ subcategorias: ["museo"] })).rejects.toMatchObject({ motivo: "plazo_agotado" });
  });

  test("vence después de la última carga: el motor no se ejecuta", async () => {
    let cargas = 0;
    const cargar = async <T>(valor: T) => (cargas++, valor);
    const sinMotor = new PlanServicio(
      { cargarCandidatos: () => cargar(lugares), cargarPorRef: () => cargar(new Map(lugares.map((l) => [l.ref, l]))), cargarIntereses: () => cargar(new Map()), cargarActividades: () => cargar(new Map()), cargarFichas: () => cargar(new Map()) },
      undefined,
      () => { throw new Interrumpida("plazo_agotado"); },
    );
    await expect(sinMotor.generar(peticion, AHORA)).rejects.toMatchObject({ motivo: "plazo_agotado" });
    await expect(sinMotor.alternativas(consulta, AHORA)).rejects.toMatchObject({ motivo: "plazo_agotado" });
    expect(cargas).toBeGreaterThan(0);
  });

  test.each([
    ["generar", "candidatos", ["candidatos"]],
    ["alternativas", "referencias", ["referencias"]],
  ] as const)("%s: el cliente se va durante un paso y no empieza el siguiente", async (operacion, nombre, hechos) => {
    const p = preparar();
    p.durante[nombre] = p.desconectar;
    const tarea = operacion === "generar" ? p.servicio.generar(peticion, AHORA) : p.servicio.alternativas(consulta, AHORA);
    await expect(tarea).rejects.toMatchObject({ motivo: "desconectado" });
    expect(p.pasos).toEqual([...hechos]);
  });

  test("el cupo sigue ocupado hasta que termina la consulta en curso, aunque el plazo ya venció y el cliente se fue", async () => {
    const p = preparar();
    const cupo = crearCupo(1);
    const espera = pendiente();
    p.durante.candidatos = () => espera.promesa;
    const dentro = cupo(() => p.servicio.generar(peticion, AHORA));
    await Bun.sleep(5);
    p.vencer();
    p.desconectar();
    await expect(cupo(async () => {})).rejects.toMatchObject({ motivo: "saturado" });
    espera.resolver();
    await expect(dentro).rejects.toMatchObject({ motivo: "desconectado" });
    expect(await cupo(async () => "libre")).toBe("libre");
  });
});
