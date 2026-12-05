// Conexión con el cliente SQL nativo de Bun. Bun carga .env automáticamente.
import { drizzle } from "drizzle-orm/bun-sql";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Falta DATABASE_URL (copia .env.example a .env)");

// Sin consultas relacionales (en Drizzle 1.0 requieren `relations`); se usan las tablas de ./schema directamente.
export const db = drizzle({ connection: { url } });
