// Contratos de los datos estructurados del modelo relacional: contactos, conflictos, coincidencia y semana ↔ filas.
// Puras: no usan PostgreSQL ni los datos del catálogo.
import { describe, expect, test } from "bun:test";
import { validarConflictos } from "../src/db/conflictos";
import { sitioPrincipal, validarContactos } from "../src/db/contactos";
import { validarMatch } from "../src/db/match";
import { guardaBasePruebas } from "./fixtures-catalogo";
import { filasASemana, semanaAFilas, validarSemana, type Semana } from "../src/db/semana";

const REG = new Set(["denue:1", "overture:a"]);

describe("contactos", () => {
  test("acepta {} y valores con procedencia del propio lugar, con un sitio principal", () => {
    expect(validarContactos({}, REG)).toEqual({});
    const c = { phone: [{ value: "+528330000001", source_records: ["denue:1"] }], website: [{ value: "https://a.mx", source_records: ["denue:1", "overture:a"], primary: true as const }, { value: "https://b.mx", source_records: ["overture:a"] }] };
    expect(validarContactos(c, REG)).toEqual(c);
    expect(sitioPrincipal(c)!.value).toBe("https://a.mx");
    expect(sitioPrincipal({ phone: c.phone })).toBeNull();
  });
  test("rechaza tipos desconocidos (incluido email), listas vacías, valores vacíos o repetidos", () => {
    const malo = (x: unknown, m: RegExp) => expect(() => validarContactos(x, REG)).toThrow(m);
    malo([], /objeto/); malo({ email: [{ value: "a@b.c", source_records: ["denue:1"] }] }, /no admitido/);
    malo({ phone: [] }, /no vacía/); malo({ phone: "833" }, /no vacía/); malo({ phone: [{ value: " ", source_records: ["denue:1"] }] }, /texto no vacío/);
    malo({ phone: [{ value: "1", source_records: ["denue:1"] }, { value: "1", source_records: ["overture:a"] }] }, /repetido/);
    malo({ phone: [{ value: "1", source_records: ["denue:1"], extra: 1 }] }, /propiedad/);
  });
  test("la procedencia es obligatoria y debe ser del lugar; en OSM no existe", () => {
    const malo = (x: unknown, r: ReadonlySet<string> | null, m: RegExp) => expect(() => validarContactos(x, r)).toThrow(m);
    malo({ phone: [{ value: "1" }] }, REG, /source_records/);
    malo({ phone: [{ value: "1", source_records: [] }] }, REG, /source_records/);
    malo({ phone: [{ value: "1", source_records: ["sic:9"] }] }, REG, /no pertenece/);
    malo({ phone: [{ value: "1", source_records: ["denue:1", "denue:1"] }] }, REG, /repite/);
    expect(validarContactos({ phone: [{ value: "1" }] }, null)).toEqual({ phone: [{ value: "1" }] });
    malo({ phone: [{ value: "1", source_records: ["osm:node/1"] }] }, null, /OSM no lleva/);
  });
  test("«primary» solo en website, solo true y a lo sumo uno", () => {
    const w = (extra: object, otro = {}) => ({ website: [{ value: "a", source_records: ["denue:1"], ...extra }, { value: "b", source_records: ["denue:1"], ...otro }] });
    expect(() => validarContactos(w({ primary: true }, { primary: true }), REG)).toThrow(/a lo sumo un sitio/);
    expect(() => validarContactos(w({ primary: false }), REG)).toThrow(/solo puede ser true/);
    expect(() => validarContactos({ phone: [{ value: "1", source_records: ["denue:1"], primary: true }] }, REG)).toThrow(/solo existe en website/);
  });
});

describe("conflictos", () => {
  const coords = { campo: "coordenadas", detalle: "d", valores: [{ registro: "denue:1", valor: [22.2, -97.8] }, { registro: "overture:a", valor: [22.3, -97.9] }] };
  const sub = { campo: "subcategoria", detalle: "d", valores: [{ registro: "denue:1", valor: "comida/restaurante" }, { registro: "overture:a", valor: "comida/mariscos" }] };
  test("acepta [] y conflictos de texto o de coordenadas", () => {
    expect(validarConflictos([], REG)).toEqual([]);
    expect(validarConflictos([coords, sub], REG)).toHaveLength(2);
  });
  test("rechaza campos ajenos, registros ajenos o repetidos y valores del tipo equivocado", () => {
    const malo = (x: unknown, m: RegExp) => expect(() => validarConflictos(x, REG)).toThrow(m);
    malo({}, /lista/); malo([{ ...sub, campo: "telefono" }], /no admitido/); malo([{ ...sub, detalle: "" }], /detalle/);
    malo([{ ...sub, valores: [sub.valores[0]] }], /al menos dos/);
    malo([{ ...sub, valores: [sub.valores[0], { registro: "sic:9", valor: "x/y" }] }], /no pertenece/);
    malo([{ ...sub, valores: [sub.valores[0], sub.valores[0]] }], /dos veces/);
    malo([{ ...coords, valores: [coords.valores[0], { registro: "overture:a", valor: "22,-97" }] }], /inválido/);
    malo([{ ...sub, valores: [sub.valores[0], { registro: "overture:a", valor: [1, 2] }] }], /inválido/);
  });
});

describe("coincidencia (match)", () => {
  const prox = { metodo: "proximidad_nombre", distancia_m: 107, similitud: 0.75, regla: "direccion", telefono: "sin_dato", direccion: "coincide" };
  test("acepta las dos variantes", () => {
    expect(validarMatch({ metodo: "identificador" })).toEqual({ metodo: "identificador" });
    expect(validarMatch(prox)).toEqual(prox as never);
  });
  test("rechaza lo que no cumple el contrato", () => {
    const malo = (x: unknown, m: RegExp) => expect(() => validarMatch(x)).toThrow(m);
    malo(null, /objeto/); malo([], /objeto/); malo({ metodo: "magia" }, /no admitido/); malo({ metodo: "identificador", regla: "direccion" }, /más propiedades/);
    malo({ ...prox, regla: "otra" }, /regla/); malo({ ...prox, telefono: "si" }, /telefono/); malo({ ...prox, direccion: "x" }, /direccion/);
    malo({ ...prox, similitud: 1.5 }, /similitud/); malo({ ...prox, distancia_m: -1 }, /distancia_m/); malo({ ...prox, distancia_m: "7" }, /distancia_m/);
    malo({ ...prox, extra: 1 }, /propiedad/);
  });
});

describe("semana ↔ filas de días y franjas", () => {
  const SEMANA: Semana = [[[540, 1080]], [[0, 1440]], [[1320, 1560]], [[600, 840], [1080, 1440]], [], null, [[1380, 1560]]];
  test("un día desconocido no tiene fila, uno cerrado la tiene sin franjas, y 24:00 y el cruce de medianoche se representan", () => {
    const { dias, franjas } = semanaAFilas(SEMANA);
    expect(dias).toEqual([1, 2, 3, 4, 5, 7].map((weekday) => ({ weekday, is_closed: weekday === 5 })));
    expect(franjas).toEqual([
      { weekday: 1, opens_at: "09:00:00", closes_at: "18:00:00", closes_next_day: false },
      { weekday: 2, opens_at: "00:00:00", closes_at: "24:00:00", closes_next_day: false },
      { weekday: 3, opens_at: "22:00:00", closes_at: "02:00:00", closes_next_day: true },
      { weekday: 4, opens_at: "10:00:00", closes_at: "14:00:00", closes_next_day: false },
      { weekday: 4, opens_at: "18:00:00", closes_at: "24:00:00", closes_next_day: false },
      { weekday: 7, opens_at: "23:00:00", closes_at: "02:00:00", closes_next_day: true },
    ]);
    expect(filasASemana(dias, franjas)).toEqual(SEMANA);
  });
  test("el viaje de ida y vuelta es exacto, también con la hora que devuelve PostgreSQL y franjas desordenadas", () => {
    const { dias, franjas } = semanaAFilas(SEMANA);
    expect(filasASemana(dias, [...franjas].reverse())).toEqual(SEMANA);
    const [una] = semanaAFilas([[[600, 1500]], null, null, null, null, null, null]).franjas; // 10:00 → 01:00 del día siguiente
    expect(una).toMatchObject({ opens_at: "10:00:00", closes_at: "01:00:00", closes_next_day: true });
    expect(filasASemana([{ weekday: 1, is_closed: false }], [{ weekday: 1, opens_at: "10:00", closes_at: "18:00", closes_next_day: false }])[0]).toEqual([[600, 1080]]);
  });
  test("las filas incoherentes no se convierten en una semana", () => {
    expect(() => filasASemana([{ weekday: 1, is_closed: true }], [{ weekday: 1, opens_at: "09:00:00", closes_at: "10:00:00", closes_next_day: false }])).toThrow(/no concuerda/);
    expect(() => filasASemana([], [{ weekday: 1, opens_at: "09:00:00", closes_at: "10:00:00", closes_next_day: false }])).toThrow(/no tiene fila de día/);
    expect(() => filasASemana([{ weekday: 1, is_closed: false }, { weekday: 1, is_closed: false }], [])).toThrow(/repetido/);
    expect(() => filasASemana([{ weekday: 8, is_closed: false }], [])).toThrow(/fuera de 1–7/);
  });
  test("traslapes entre días: lo que un intervalo nocturno invade del día siguiente no puede traslapar sus franjas", () => {
    const sem = (...dias: Semana) => [...dias, ...Array.from({ length: 7 - dias.length }, () => null)] as Semana;
    expect(() => validarSemana(sem([[1320, 1560]], [[60, 300]]))).toThrow(/traslapa/); // lunes 22:00-02:00 y martes 01:00-05:00
    expect(() => validarSemana(sem([[1320, 1560]], [[120, 300]]))).not.toThrow(); // martes abre cuando el lunes ya cerró
    expect(() => validarSemana(sem([[1320, 1560]], [[0, 100]]))).toThrow(/traslapa/);
    expect(() => validarSemana(sem([[1320, 1560]], [], null))).not.toThrow(); // día siguiente cerrado: no hay franjas que traslapar
    expect(() => validarSemana(sem([[1320, 1560]], null))).not.toThrow(); // día siguiente desconocido
    expect(() => validarSemana([[[540, 1080]], null, null, null, null, null, [[1380, 1560]]])).not.toThrow(); // domingo 23:00-02:00, lunes 09:00
    expect(() => validarSemana([[[60, 300]], null, null, null, null, null, [[1380, 1560]]])).toThrow(/traslapa/); // el domingo invade el lunes (la semana da la vuelta)
    expect(() => validarSemana(sem([[600, 2040]], [[0, 1]]))).toThrow(/traslapa/); // 24 h exactas llegan hasta las 10:00 del día siguiente
  });
});

describe("guarda de la base de pruebas (TEST_DATABASE_URL)", () => {
  const dev = "postgres://u:p@localhost:5432/hangout";
  test("acepta una base aislada que termina en _test y es distinta de la de desarrollo", () => {
    expect(() => guardaBasePruebas("postgres://u:p@localhost:5432/hangout_test", dev)).not.toThrow();
    expect(() => guardaBasePruebas("postgres://u:p@localhost:5432/hangout_esquema_test", undefined)).not.toThrow();
  });
  test("rechaza la de desarrollo, nombres sin el sufijo, rutas anidadas y URLs inválidas", () => {
    const malo = (url: string, desarrollo: string | undefined = dev) => expect(() => guardaBasePruebas(url, desarrollo)).toThrow(/_test|URL válida/);
    malo(dev); // la misma base que la de desarrollo
    malo("postgres://u:p@localhost:5432/hangout_test", "postgres://u:p@localhost:5432/hangout_test"); // iguales aunque terminen en _test
    malo("postgres://u:p@localhost:5432/hangout_rediseno"); malo("postgres://u:p@localhost:5432/test_hangout");
    malo("postgres://u:p@localhost:5432/"); malo("postgres://u:p@localhost:5432/a/hangout_test"); malo("no es una url");
  });
  test("rechaza que Bun SQL vaya a usar una base distinta de la de la URL (PGDATABASE o ?dbname=)", () => {
    const url = "postgres://u:p@localhost:5432/hangout_test";
    const previa = process.env.PGDATABASE;
    try {
      process.env.PGDATABASE = "hangout";
      expect(() => guardaBasePruebas(url, dev)).toThrow("Bun SQL usaría la base «hangout»");
      process.env.PGDATABASE = "otra_test"; // aunque termine en _test, es ambiguo
      expect(() => guardaBasePruebas(url, dev)).toThrow("Bun SQL usaría la base «otra_test»");
      process.env.PGDATABASE = "hangout_test";
      expect(() => guardaBasePruebas(url, dev)).not.toThrow();
      delete process.env.PGDATABASE;
      expect(() => guardaBasePruebas(`${url}?dbname=hangout`, dev)).toThrow("Bun SQL usaría la base «hangout»");
    } finally {
      if (previa === undefined) delete process.env.PGDATABASE;
      else process.env.PGDATABASE = previa;
    }
  });
  test("el mensaje de error no incluye la URL ni sus credenciales", () => {
    try { guardaBasePruebas("postgres://usuario:secreto@localhost:5432/hangout", dev); } catch (e) { expect(String((e as Error).message)).not.toMatch(/secreto|usuario/); }
  });
});
