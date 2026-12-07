// Controlador (ARQUITECTURA §2.1 y §5.1): valida con el contrato, llama al servicio y devuelve su respuesta.
import { ActionError, defineAction } from "astro:actions";
import { peticionAlternativas, respuestaAlternativas } from "@contratos/alternativas";
import { peticionGenerar, respuestaGenerar } from "@contratos/generar";
import { peticionPuntosReferencia, respuestaPuntosReferencia } from "@contratos/puntos-referencia";
import { crearDbLectura } from "@db/lectura";
import { CatalogoRepositorio } from "@plan/repositorio";
import { CatalogoServicio, PlanServicio } from "@plan/servicio";

// Se crean con la primera solicitud válida (compilar no exige la conexión) y comparten repositorio y conexiones.
let servicios: { planes: PlanServicio; catalogo: CatalogoServicio } | undefined;
function crear() {
  const repositorio = new CatalogoRepositorio(crearDbLectura());
  return { planes: new PlanServicio(repositorio), catalogo: new CatalogoServicio(repositorio) };
}
const servicio = () => (servicios ??= crear());

/** El error original trae la consulta y sus parámetros (la zona del usuario): ni al cliente ni al registro. */
async function protegida<T>(accion: string, mensaje: string, tarea: () => Promise<T>): Promise<T> {
  try {
    return await tarea();
  } catch (e) {
    const { name, cause } = e as Error & { cause?: { errno?: string; code?: string } };
    console.error(`${accion}: ${cause?.errno ?? cause?.code ?? name}`);
    throw new ActionError({ code: "INTERNAL_SERVER_ERROR", message: mensaje });
  }
}

export const server = {
  generar: defineAction({
    input: peticionGenerar,
    handler: (peticion) =>
      protegida("generar", "No pudimos generar planes.", async () => respuestaGenerar(await servicio().planes.generar(peticion, new Date()))),
  }),
  alternativas: defineAction({
    input: peticionAlternativas,
    handler: (peticion) =>
      protegida("alternativas", "No pudimos consultar alternativas.", async () =>
        respuestaAlternativas(await servicio().planes.alternativas(peticion, new Date()))),
  }),
  puntosReferencia: defineAction({
    input: peticionPuntosReferencia,
    handler: () =>
      protegida("puntosReferencia", "No pudimos cargar los puntos de referencia.", async () =>
        respuestaPuntosReferencia(await servicio().catalogo.puntosReferencia())),
  }),
};
