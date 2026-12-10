// Las dependencias de la aplicación, armadas una sola vez: las comparten las Actions y las páginas que leen la base.
import { crearDbLectura } from "@db/lectura";
import { CatalogoRepositorio } from "./repositorio";
import { CatalogoServicio } from "./servicio";

// Se crea con la primera solicitud (compilar no exige la conexión).
let repositorio: CatalogoRepositorio | undefined;
export const catalogo = () => (repositorio ??= new CatalogoRepositorio(crearDbLectura()));

/** Para «Acerca de los datos»; null si no se pudo leer. Del error solo se registra el código: el original trae la consulta. */
export async function proveedores() {
  try {
    return await new CatalogoServicio(catalogo()).proveedores();
  } catch (e) {
    const { name, cause } = e as Error & { cause?: { errno?: string; code?: string } };
    console.error(`proveedores: ${cause?.errno ?? cause?.code ?? name}`);
    return null;
  }
}
