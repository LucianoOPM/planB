// Coordinación de las peticiones (ARQUITECTURA §5.2): arma las solicitudes, llama a las Actions, clasifica lo que vuelve,
// deja de esperar a los 20 s e ignora duplicados. Sin React: las Actions y los temporizadores llegan inyectados.
// Lleva su propia copia del estado (mismo reducer, mismas acciones) para decidir sin esperar al siguiente render.
import { CARGA } from "@config/carga";
import type { peticionAlternativas, RespuestaAlternativas } from "@contratos/alternativas";
import type { RespuestaGenerar } from "@contratos/generar";
import type { z } from "zod";
import {
  type Accion, admiteGenerarMas, claveAlternativas, type Condiciones, type Estado, type Fallo, mismasCondiciones, reducir,
} from "./busqueda";

type ErrorDeAccion = { code: string; type?: string; issues?: unknown[] };
type Resultado<T> = Promise<{ data: T; error: undefined } | { data: undefined; error: ErrorDeAccion }>;

export type Acciones = {
  generar: (entrada: Condiciones & { memoria?: NonNullable<Estado["activa"]>["memoria"] }) => Resultado<RespuestaGenerar>;
  alternativas: (entrada: z.input<typeof peticionAlternativas>) => Resultado<RespuestaAlternativas>;
};

/** El cliente de `astro:actions` devuelve `{ error }` ante un HTTP de error, y lanza si no hubo respuesta que leer. */
function clasificar({ code, type, issues = [] }: ErrorDeAccion): Fallo {
  if (code === "SERVICE_UNAVAILABLE") return { estado: "saturada" };
  if (type === "AstroActionInputError") return { estado: "invalida", issues };
  return { estado: "fallida", causa: "interno" };
}

type Opciones = {
  acciones: Acciones;
  despachar: (accion: Accion) => void;
  inicial: Estado;
  programar?: (alVencer: () => void, ms: number) => unknown;
  cancelar?: (temporizador: unknown) => void;
};

export function crearPeticiones({
  acciones, despachar, inicial,
  programar = (alVencer, ms) => setTimeout(alVencer, ms),
  cancelar = (t) => clearTimeout(t as ReturnType<typeof setTimeout>),
}: Opciones) {
  let estado = inicial;
  let ultimoId = 0;
  /** Las solicitudes que todavía se esperan, con su temporizador. Lo que no está aquí ya no cuenta. */
  const enCurso = new Map<number, unknown>();

  const aplicar = (accion: Accion) => {
    estado = reducir(estado, accion);
    despachar(accion);
  };
  const soltar = (id: number) => {
    cancelar(enCurso.get(id));
    enCurso.delete(id);
  };
  const liberar = () => [...enCurso.keys()].forEach(soltar);

  function enviar<T>(id: number, llamada: Resultado<T>, alResponder: (data: T) => void, alFallar: (fallo: Fallo) => void) {
    enCurso.set(id, programar(() => {
      if (enCurso.delete(id)) alFallar({ estado: "fallida", causa: "sin_respuesta" });
    }, CARGA.esperaClienteMs));
    const terminar = (hacer: () => void) => {
      if (!enCurso.has(id)) return;
      soltar(id);
      hacer();
    };
    llamada.then(
      ({ data, error }) => terminar(() => (error ? alFallar(clasificar(error)) : alResponder(data))),
      () => terminar(() => alFallar({ estado: "fallida", causa: "red" })),
    );
  }

  function pedirTanda(abrir: Extract<Accion, { tipo: "buscar" | "generarMas" }>, entrada: Parameters<Acciones["generar"]>[0]) {
    const { id } = abrir;
    if (estado.tanda.estado === "cargando") soltar(estado.tanda.id); // la sustituida ya no se espera
    aplicar(abrir);
    enviar(id, acciones.generar(entrada), (respuesta) => {
      if (respuesta.tipo !== "tanda") return aplicar({ tipo: "falloTanda", id, fallo: { estado: "rechazada", motivo: respuesta.tipo } });
      const { epoca } = estado;
      aplicar({ tipo: "tanda", id, respuesta });
      if (estado.epoca !== epoca) liberar(); // las alternativas en curso eran de la búsqueda anterior
    }, (fallo) => aplicar({ tipo: "falloTanda", id, fallo }));
  }

  /**
   * `vigente`: los resultados actuales ya responden a esas condiciones y no se pide nada. `ignorada`: la misma ya está en
   * camino. `nueva` fuerza el reinicio aunque equivalgan.
   */
  function buscar(condiciones: Condiciones, { nueva = false } = {}): "enviada" | "vigente" | "ignorada" {
    const { activa, pendiente, tanda } = estado;
    if (tanda.estado === "cargando" && pendiente && mismasCondiciones(pendiente, condiciones)) return "ignorada";
    if (!nueva && activa?.experiencias.length && mismasCondiciones(activa.condiciones, condiciones)) {
      descartar(); // volvió a lo que ya ve: la búsqueda que no llegó deja de interesar
      return "vigente";
    }
    pedirTanda({ tipo: "buscar", id: ++ultimoId, condiciones }, condiciones);
    return "enviada";
  }

  /** Abandona la búsqueda nueva que falló o sigue en camino: quedan los resultados que ya había. */
  function descartar() {
    const { pendiente, tanda } = estado;
    if (!pendiente) return;
    if (tanda.estado === "cargando") soltar(tanda.id);
    aplicar({ tipo: "descartarPendiente" });
  }

  function generarMas() {
    if (!admiteGenerarMas(estado)) return;
    const { condiciones, memoria } = estado.activa!;
    pedirTanda({ tipo: "generarMas", id: ++ultimoId }, { ...condiciones, memoria });
  }

  /** Repite la tanda que falló, con las mismas condiciones y memoria. Las alternativas se reintentan consultando otra vez. */
  function reintentar() {
    const { tanda, pendiente } = estado;
    if (tanda.estado === "inactiva" || tanda.estado === "cargando") return;
    if (pendiente) buscar(pendiente, { nueva: true });
    else generarMas();
  }

  function consultar(indice: number, ranura: string) {
    const { activa, epoca, alternativas } = estado;
    const plan = activa?.experiencias[indice];
    const clave = claveAlternativas(indice, ranura);
    if (!plan?.actividades.some((a) => a.ranura === ranura) || alternativas[clave]?.estado === "cargando") return;
    const id = ++ultimoId;
    aplicar({ tipo: "consultar", id, clave });
    const fallar = (fallo: Fallo) => aplicar({ tipo: "falloAlternativas", id, epoca, clave, fallo });
    enviar(id, acciones.alternativas({
      ...activa!.condiciones,
      semilla: activa!.memoria.semilla,
      plan: { plantilla: plan.plantilla, actividades: plan.actividades.map((a) => ({ ranura: a.ranura, ref: a.lugar.ref })) },
      inicio: plan.inicio,
      ranura,
    }), (respuesta) => {
      if (respuesta.tipo !== "alternativas") return fallar({ estado: "rechazada", motivo: respuesta.tipo });
      aplicar({ tipo: "alternativas", id, epoca, clave, alternativas: respuesta.alternativas, motivo: respuesta.motivo });
    }, fallar);
  }

  return { estado: () => estado, buscar, generarMas, reintentar, descartar, consultar, liberar };
}
