// Controlador (ARQUITECTURA §2.1 y §5.1): valida con el contrato, llama al servicio y devuelve su respuesta. Aplica los
// cupos y el plazo de carga (ARQUITECTURA §7).
import { ActionError, defineAction } from "astro:actions";
import { CARGA } from "@config/carga";
import { peticionAlternativas, respuestaAlternativas } from "@contratos/alternativas";
import { peticionGenerar, respuestaGenerar } from "@contratos/generar";
import { peticionPuntosReferencia, respuestaPuntosReferencia } from "@contratos/puntos-referencia";
import { crearDbLectura } from "@db/lectura";
import { conPlazo, crearCupo, crearPlazo, Interrumpida } from "@plan/carga";
import { CatalogoRepositorio } from "@plan/repositorio";
import { CatalogoServicio, PlanServicio } from "@plan/servicio";

// Se crea con la primera solicitud válida (compilar no exige la conexión); todas las Actions comparten sus conexiones.
let repositorio: CatalogoRepositorio | undefined;
const catalogo = () => (repositorio ??= new CatalogoRepositorio(crearDbLectura()));

const cupos = { generar: crearCupo(CARGA.simultaneas.generar), alternativas: crearCupo(CARGA.simultaneas.alternativas) };

/** Un servicio por solicitud: deja de cargar si vence su plazo o si el cliente se va. */
function planes(signal: AbortSignal) {
  const comprobar = crearPlazo(CARGA.plazoCargaMs, signal);
  return new PlanServicio(conPlazo(catalogo(), comprobar), undefined, comprobar);
}

const SATURADO = "Hay muchas solicitudes en este momento. Intenta de nuevo en unos segundos.";

/** El error original trae la consulta y sus parámetros (la zona del usuario): ni al cliente ni al registro. */
async function protegida<T>(accion: string, mensaje: string, tarea: () => Promise<T>): Promise<T> {
  try {
    return await tarea();
  } catch (e) {
    if (e instanceof Interrumpida) {
      // El motivo solo queda en el registro; al cliente, el mismo 503 (si se fue, ya nadie lo lee).
      console.warn(`${accion}: ${e.motivo}`);
      throw new ActionError({ code: "SERVICE_UNAVAILABLE", message: SATURADO });
    }
    const { name, cause } = e as Error & { cause?: { errno?: string; code?: string } };
    console.error(`${accion}: ${cause?.errno ?? cause?.code ?? name}`);
    throw new ActionError({ code: "INTERNAL_SERVER_ERROR", message: mensaje });
  }
}

export const server = {
  generar: defineAction({
    input: peticionGenerar,
    handler: (peticion, { request }) =>
      protegida("generar", "No pudimos generar planes.", () =>
        cupos.generar(async () => respuestaGenerar(await planes(request.signal).generar(peticion, new Date())))),
  }),
  alternativas: defineAction({
    input: peticionAlternativas,
    handler: (peticion, { request }) =>
      protegida("alternativas", "No pudimos consultar alternativas.", () =>
        cupos.alternativas(async () => respuestaAlternativas(await planes(request.signal).alternativas(peticion, new Date())))),
  }),
  puntosReferencia: defineAction({
    input: peticionPuntosReferencia,
    handler: () =>
      protegida("puntosReferencia", "No pudimos cargar los puntos de referencia.", async () =>
        respuestaPuntosReferencia(await new CatalogoServicio(catalogo()).puntosReferencia())),
  }),
};
