import { expect, test } from "bun:test";
import { exigirConexion } from "../src/config/entorno";

test("acepta DATABASE_URL", () => {
  expect(() => exigirConexion({ DATABASE_URL: "postgres://u:p@localhost:5432/hangout" })).not.toThrow();
});

test("sin DATABASE_URL acepta las cuatro variables PG*", () => {
  expect(() => exigirConexion({ PGHOST: "db", PGUSER: "u", PGPASSWORD: "p", PGDATABASE: "d" })).not.toThrow();
});

test("falla con un mensaje claro si la variable falta o está vacía", () => {
  expect(() => exigirConexion({})).toThrow("Falta DATABASE_URL");
  expect(() => exigirConexion({ DATABASE_URL: "" })).toThrow("Falta DATABASE_URL");
  expect(() => exigirConexion({ PGHOST: "db", PGUSER: "u", PGDATABASE: "d" })).toThrow("Falta DATABASE_URL");
});
