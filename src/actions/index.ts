// Controlador (ARQUITECTURA §2.1 y §5.1): valida con el contrato, llama al servicio y devuelve su respuesta.
import { ActionError, defineAction } from "astro:actions";
import { peticionGenerar, respuestaGenerar } from "@contratos/generar";
import { crearDbLectura } from "@db/lectura";
import { CatalogoRepositorio } from "@plan/repositorio";
import { PlanServicio } from "@plan/servicio";

// Se crea con la primera solicitud válida: compilar no exige la conexión.
let servicio: PlanServicio | undefined;
const planes = () => (servicio ??= new PlanServicio(new CatalogoRepositorio(crearDbLectura())));

export const server = {
  generar: defineAction({
    input: peticionGenerar,
    handler: async (peticion) => {
      try {
        return respuestaGenerar(await planes().generar(peticion, new Date()));
      } catch (e) {
        // El error original trae la consulta y sus parámetros (la zona del usuario): ni al cliente ni al registro.
        const { name, cause } = e as Error & { cause?: { errno?: string; code?: string } };
        console.error(`generar: ${cause?.errno ?? cause?.code ?? name}`);
        throw new ActionError({ code: "INTERNAL_SERVER_ERROR", message: "No pudimos generar planes." });
      }
    },
  }),
};
