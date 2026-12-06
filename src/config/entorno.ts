// Solo servidor: nunca importar desde componentes del cliente.
type Variables = Record<string, string | undefined>;

// DATABASE_URL manda. Sin ella (contenedor de compose.yaml) se compone con las variables PG*, codificando las
// credenciales para que admitan cualquier carácter.
export function urlBaseDeDatos(env: Variables): string {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  const { PGHOST, PGUSER, PGPASSWORD, PGDATABASE } = env;
  if (PGHOST && PGUSER && PGPASSWORD && PGDATABASE) {
    const [usuario, clave, base] = [PGUSER, PGPASSWORD, PGDATABASE].map(encodeURIComponent);
    return `postgres://${usuario}:${clave}@${PGHOST}:5432/${base}`;
  }
  throw new Error("Falta DATABASE_URL (o PGHOST, PGUSER, PGPASSWORD y PGDATABASE). Ver .env.example.");
}
