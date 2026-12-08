// @ts-check
import node from "@astrojs/node";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, envField, fontProviders } from "astro/config";

// 65,536 bytes (64 KiB), definitivo para el MVP: la solicitud válida más grande cabe (medido en F5).
const LIMITE_CUERPO = 64 * 1024;

// Opcionales: se exige DATABASE_URL o las variables PG*, regla que está en src/config/entorno.ts.
const secreto = envField.string({ context: "server", access: "secret", optional: true });

export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone", bodySizeLimit: LIMITE_CUERPO }),
  integrations: [
    react(),
    // Páginas temporales (componentes y comprobación técnica): solo en desarrollo, no se compilan ni se despliegan.
    {
      name: "muestra",
      hooks: {
        "astro:config:setup": ({ command, injectRoute }) => {
          if (command !== "dev") return;
          for (const pagina of ["muestra", "comprobacion"]) injectRoute({ pattern: `/${pagina}`, entrypoint: `./src/muestra/${pagina}.astro` });
        },
      },
    },
  ],
  // El servidor no guarda estado de búsquedas ni planes.
  session: false,
  security: { actionBodySizeLimit: LIMITE_CUERPO },
  env: { schema: { DATABASE_URL: secreto, PGHOST: secreto, PGUSER: secreto, PGPASSWORD: secreto, PGDATABASE: secreto } },
  // Fuente local y servida por la propia aplicación; Astro genera además el respaldo con métricas ajustadas.
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Plus Jakarta Sans",
      cssVariable: "--font-plus-jakarta",
      options: { variants: [{ src: ["./src/assets/fonts/PlusJakartaSans-variable.woff2"], weight: "200 800", style: "normal" }] },
    },
  ],
  vite: { plugins: [tailwindcss()] },
});
