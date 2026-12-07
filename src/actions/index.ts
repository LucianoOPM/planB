// Controlador (ARQUITECTURA §2.1 y §5.1): valida con el contrato, llama al servicio y devuelve su respuesta.
import { ActionError, defineAction } from "astro:actions";
import { peticionAlternativas, respuestaAlternativas } from "@contratos/alternativas";
import { peticionGenerar, respuestaGenerar } from "@contratos/generar";
import { crearDbLectura } from "@db/lectura";
import { CatalogoRepositorio } from "@plan/repositorio";
import { PlanServicio } from "@plan/servicio";

// Se crea con la primera solicitud válida: compilar no exige la conexión.
let servicio: PlanServicio | undefined;
const planes = () => (servicio ??= new PlanServicio(new CatalogoRepositorio(crearDbLectura())));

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
      protegida("generar", "No pudimos generar planes.", async () => respuestaGenerar(await planes().generar(peticion, new Date()))),
  }),
  alternativas: defineAction({
    input: peticionAlternativas,
    handler: (peticion) =>
      protegida("alternativas", "No pudimos consultar alternativas.", async () =>
        respuestaAlternativas(await planes().alternativas(peticion, new Date()))),
  }),
};
