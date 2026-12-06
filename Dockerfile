FROM oven/bun:1.4.4-slim AS base
WORKDIR /app
COPY package.json bun.lock ./

FROM base AS compilacion
RUN bun install --frozen-lockfile
COPY . .
ENV ASTRO_TELEMETRY_DISABLED=1
RUN bun run build

FROM base AS dependencias
RUN bun install --frozen-lockfile --production

FROM base
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
COPY --from=dependencias /app/node_modules node_modules
COPY --from=compilacion /app/dist dist
COPY src/config/arranque.ts src/config/entorno.ts src/config/
USER bun
EXPOSE 4321
# Igual que el script "start", sin proceso intermedio.
CMD ["bun", "--no-install", "--preload", "./src/config/arranque.ts", "./dist/server/entry.mjs"]
