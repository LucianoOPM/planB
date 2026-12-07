// Conexión de la aplicación: solo lectura. Solo servidor. Los importadores usan ./client (escriben).
// La sesión de solo lectura evita escrituras accidentales; no es un permiso: el rol de PostgreSQL llega en F9.
import type { Logger } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { exigirConexion } from "@config/entorno";

// Provisionales (ROADMAP F2); se comprueban con scripts/medir/medir.ts.
const MAX_CONEXIONES = 5;
const SEGUNDOS_PARA_CONECTAR = 5;
// Límite de PostgreSQL para CADA consulta. No acota una carga completa (varias consultas en serie) ni la espera del pool.
const MS_POR_CONSULTA = 5_000;

export function crearDbLectura({ url = process.env.DATABASE_URL || undefined, statementTimeoutMs = MS_POR_CONSULTA, logger }: { url?: string; statementTimeoutMs?: number; logger?: Logger } = {}) {
  if (!url) exigirConexion(process.env);
  return drizzle({
    connection: {
      url,
      max: MAX_CONEXIONES,
      connectionTimeout: SEGUNDOS_PARA_CONECTAR,
      connection: { default_transaction_read_only: "on", statement_timeout: statementTimeoutMs },
    },
    logger,
  });
}

export type DbLectura = ReturnType<typeof crearDbLectura>;
