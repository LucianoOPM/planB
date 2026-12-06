// src/config/arranque.ts, cargado con --preload como en producción: sin una conexión que funcione, el proceso no arranca y
// el mensaje no muestra credenciales.
import { describe, expect, test } from "bun:test";
import { guardaBasePruebas } from "./fixtures-catalogo";

const SECRETO = "clave-ficticia-no-mostrar";

async function arrancar(url: string) {
  const env: Record<string, string | undefined> = { ...process.env, DATABASE_URL: url };
  for (const v of ["PGHOST", "PGPORT", "PGUSER", "PGPASSWORD", "PGDATABASE"]) delete env[v];
  const p = Bun.spawn([process.execPath, "--preload", "./src/config/arranque.ts", "-e", "console.log('servidor arrancado')"], { env, stdout: "pipe", stderr: "pipe" });
  const [salida, error, codigo] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  return { codigo, salida, todo: salida + error };
}

async function falla(url: string, motivo: RegExp) {
  const r = await arrancar(url);
  expect(r.codigo).not.toBe(0);
  expect(r.salida).not.toContain("servidor arrancado");
  expect(r.todo).toMatch(motivo);
  expect(r.todo).not.toContain(SECRETO);
}

describe("sin servidor", () => {
  test("puerto cerrado", () => falla(`postgres://u:${SECRETO}@127.0.0.1:1/x`, /No se pudo conectar a PostgreSQL/));
  test("servidor que no responde: se rinde por tiempo", () => falla(`postgres://u:${SECRETO}@10.255.255.1:5432/x`, /No se pudo conectar a PostgreSQL/), 20_000);
  test("URL mal formada", () => falla(`${SECRETO} no es una url`, /No se pudo conectar a PostgreSQL/));
});

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)("con PostgreSQL (base de pruebas)", () => {
  if (url) guardaBasePruebas(url, process.env.DATABASE_URL);
  const con = (cambio: (u: URL) => void) => { const u = new URL(url!); cambio(u); return u.href; };

  test("arranca si la base responde", async () => {
    const r = await arrancar(url!);
    expect(r).toMatchObject({ codigo: 0 });
    expect(r.salida).toContain("servidor arrancado");
  });
  test("contraseña incorrecta", () => falla(con((u) => { u.password = SECRETO; }), /usuario o contraseña incorrectos \(28P01\)/));
  test("base inexistente", () => falla(con((u) => { u.pathname = "/no_existe_test"; }), /la base de datos no existe \(3D000\)/));
});
