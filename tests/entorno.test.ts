import { expect, test } from "bun:test";
import { urlBaseDeDatos } from "../src/config/entorno";

test("usa DATABASE_URL tal cual", () => {
  const url = "postgres://u:p%40ss@localhost:5432/hangout";
  expect(urlBaseDeDatos({ DATABASE_URL: url, PGHOST: "otro" })).toBe(url);
});

test("sin DATABASE_URL la compone con las credenciales codificadas", () => {
  const clave = "p@ss:w#rd/?%$ 'x\"";
  const url = new URL(
    urlBaseDeDatos({ PGHOST: "db", PGUSER: "us@r", PGPASSWORD: clave, PGDATABASE: "hangout" }),
  );
  expect(url.hostname).toBe("db");
  expect(url.port).toBe("5432");
  expect(url.pathname).toBe("/hangout");
  expect(decodeURIComponent(url.username)).toBe("us@r");
  expect(decodeURIComponent(url.password)).toBe(clave);
});

test("falla con un mensaje claro si la variable falta o está vacía", () => {
  expect(() => urlBaseDeDatos({})).toThrow("Falta DATABASE_URL");
  expect(() => urlBaseDeDatos({ DATABASE_URL: "" })).toThrow("Falta DATABASE_URL");
  expect(() => urlBaseDeDatos({ PGHOST: "db", PGUSER: "u", PGDATABASE: "d" })).toThrow("Falta DATABASE_URL");
});
