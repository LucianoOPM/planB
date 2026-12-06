// Conexión con el cliente SQL nativo de Bun. Bun carga .env automáticamente.
import { drizzle } from "drizzle-orm/bun-sql";
import { exigirConexion } from "../config/entorno";

exigirConexion(process.env);

// Sin consultas relacionales (en Drizzle 1.0 requieren `relations`); se usan las tablas de ./schema directamente.
// Sin DATABASE_URL, Bun toma la conexión de las variables PG*.
export const db = drizzle({ connection: { url: process.env.DATABASE_URL || undefined } });
