// Contexto de la solicitud (límite grupal en centavos y hora local), distancia Haversine y coherencia de la configuración.
import { expect, test } from "bun:test";
import { PARAMETROS } from "@config/parametros";
import { SIN_COSTO } from "@config/sin-costo";
import { crearContexto, type Solicitud } from "@plan/dominio/experiencia";
import { haversineKm } from "@plan/dominio/geografia";

const AHORA = new Date("2026-12-06T23:30:00-06:00");
const solicitud = (o: Partial<Solicitud> = {}): Solicitud => ({
  presupuesto: { pesos: 600, modalidad: "total" }, personas: 4, menores: null, cuando: { modo: "hoy_ahora" },
  origen: { tipo: "municipio", codigo: "038" }, maxMinutos: null, caminando: false, ...o,
});

test("AC-01: el presupuesto por persona se multiplica por los asistentes, en centavos enteros", () => {
  expect(crearContexto(solicitud({ presupuesto: { pesos: 150, modalidad: "persona" } }), AHORA).limiteCentavos).toBe(60_000);
  expect(crearContexto(solicitud(), AHORA).limiteCentavos).toBe(60_000);
});
test("montos o personas que no son enteros válidos se rechazan, sin corregirlos", () => {
  expect(() => crearContexto(solicitud({ presupuesto: { pesos: 10.5, modalidad: "total" } }), AHORA)).toThrow();
  expect(() => crearContexto(solicitud({ presupuesto: { pesos: -1, modalidad: "total" } }), AHORA)).toThrow();
  expect(() => crearContexto(solicitud({ personas: 0 }), AHORA)).toThrow();
  expect(() => crearContexto(solicitud({ menores: 5 }), AHORA)).toThrow();
});
test("«hoy, desde ahora» usa la fecha y el minuto de America/Monterrey, no los de UTC", () => {
  // En UTC ya es 7 de diciembre a las 05:30.
  expect(crearContexto(solicitud(), AHORA)).toMatchObject({ inicio: { fecha: "2026-12-06", minuto: 1410 }, modo: "hoy_ahora", esFutura: false });
});
test("una fecha posterior a la de hoy es futura", () => {
  const futura = crearContexto(solicitud({ cuando: { modo: "indicada", fecha: "2026-12-07", minuto: 600 } }), AHORA);
  expect(futura).toMatchObject({ inicio: { fecha: "2026-12-07", minuto: 600 }, esFutura: true });
});
test("el origen preciso toma el radio predeterminado si no se indica otro", () => {
  const c = crearContexto(solicitud({ origen: { tipo: "gps", lat: 22.25, lon: -97.86 } }), AHORA);
  expect(c.origen).toMatchObject({ radioKm: PARAMETROS.radioKmPredeterminado });
});

test("Haversine: un grado de latitud son unos 111.2 km", () => {
  expect(haversineKm({ lat: 22, lon: -97.86 }, { lat: 23, lon: -97.86 })).toBeCloseTo(111.2, 1);
  expect(haversineKm({ lat: 22.25, lon: -97.86 }, { lat: 22.25, lon: -97.86 })).toBe(0);
});

test("las subcategorías con duración o con gratuidad inferida existen en el vocabulario", async () => {
  const [archivo] = [...new Bun.Glob("drizzle/*_seed-reference-data/migration.sql").scanSync(".")];
  const sql = await Bun.file(archivo!).text();
  const usadas = [...Object.keys(PARAMETROS.duraciones), ...Object.keys(SIN_COSTO.osm)];
  expect(usadas.filter((s) => !sql.includes(`'${s}'`))).toEqual([]);
});
