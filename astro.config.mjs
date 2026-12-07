// @ts-check
import node from "@astrojs/node";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, envField } from "astro/config";

// 65,536 bytes (64 KiB), definitivo para el MVP: la solicitud válida más grande cabe (medido en F5).
const LIMITE_CUERPO = 64 * 1024;

// Opcionales: se exige DATABASE_URL o las variables PG*, regla que está en src/config/entorno.ts.
const secreto = envField.string({ context: "server", access: "secret", optional: true });

export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone", bodySizeLimit: LIMITE_CUERPO }),
  integrations: [react()],
  // El servidor no guarda estado de búsquedas ni planes.
  session: false,
  security: { actionBodySizeLimit: LIMITE_CUERPO },
  env: { schema: { DATABASE_URL: secreto, PGHOST: secreto, PGUSER: secreto, PGPASSWORD: secreto, PGDATABASE: secreto } },
  vite: { plugins: [tailwindcss()] },
});
