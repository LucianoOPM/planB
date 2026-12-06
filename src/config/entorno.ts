// Solo servidor: nunca importar desde componentes del cliente.

// El cliente SQL de Bun lee DATABASE_URL o las variables PG* (PGPORT incluida) por sí mismo. Aquí solo se exige que
// haya una conexión configurada: sin ninguna, Bun probaría localhost con valores por omisión.
export function exigirConexion(env: Record<string, string | undefined>): void {
  if (env.DATABASE_URL || (env.PGHOST && env.PGUSER && env.PGPASSWORD && env.PGDATABASE)) return;
  throw new Error("Falta DATABASE_URL (o PGHOST, PGUSER, PGPASSWORD y PGDATABASE). Ver .env.example.");
}
