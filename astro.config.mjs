// @ts-check
import node from "@astrojs/node";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// Provisional: se fija al medir los contratos reales (F5).
const LIMITE_CUERPO = 64 * 1024;

export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone", bodySizeLimit: LIMITE_CUERPO }),
  integrations: [react()],
  // El servidor no guarda estado de búsquedas ni planes.
  session: false,
  security: { actionBodySizeLimit: LIMITE_CUERPO },
  vite: { plugins: [tailwindcss()] },
});
