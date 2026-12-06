// Se carga con --preload antes del servidor compilado: sin conexión configurada, o si PostgreSQL no responde, el proceso no
// arranca. Solo importa de ./ y de Bun (la imagen final no incluye tsconfig.json).
import { SQL } from "bun";
import { exigirConexion } from "./entorno";

const SEGUNDOS_PARA_CONECTAR = 5;
const MOTIVOS: Record<string, string> = { "28P01": "usuario o contraseña incorrectos", "3D000": "la base de datos no existe" };

exigirConexion(process.env);
try {
  const sql = new SQL({ url: process.env.DATABASE_URL || undefined, max: 1, connectionTimeout: SEGUNDOS_PARA_CONECTAR });
  await sql`select 1`;
  await sql.close();
} catch (e) {
  // Solo códigos: el error original podría traer la URL o el usuario.
  const { errno, code } = e as { errno?: string; code?: string };
  const motivo = errno && MOTIVOS[errno] ? `${MOTIVOS[errno]} (${errno})` : String(errno ?? code ?? "error desconocido");
  throw new Error(`No se pudo conectar a PostgreSQL: ${motivo}. Revisa DATABASE_URL o las variables PG*.`);
}
