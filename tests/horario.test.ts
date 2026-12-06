// Horario semanal frente a una estancia (PRODUCTO §3.2 y §3.6): compatible, desconocido o incompatible.
import { describe, expect, test } from "bun:test";
import { aperturas, cierres, consultarHorario } from "@plan/dominio/horario";
import { DOMINGO, hhmm, horario, semana, todosLosDias } from "./fixtures-plan";

const consultar = (semanas: ReturnType<typeof horario>[], desde: number, hasta: number) => consultarHorario(semanas, DOMINGO, desde, hasta);
const diario = (abre: number, cierra: number, fuente = "a") => horario(todosLosDias([[abre, cierra]]), fuente);

describe("una fuente", () => {
  const museo = [diario(hhmm(10), hhmm(18))];

  test("la estancia completa dentro del horario es compatible y da la hora de cierre", () => {
    expect(consultar(museo, hhmm(10), hhmm(18))).toEqual({ estado: "compatible", cierra: hhmm(18), discrepante: false });
  });
  test("antes de abrir o después de cerrar es incompatible", () => {
    expect(consultar(museo, hhmm(9, 59), hhmm(11)).estado).toBe("incompatible");
    expect(consultar(museo, hhmm(17), hhmm(18, 1)).estado).toBe("incompatible");
  });
  test("sin horario es desconocido, no cerrado", () => {
    expect(consultar([], hhmm(3), hhmm(4))).toEqual({ estado: "desconocido", cierra: null, discrepante: false });
  });
  test("un día cerrado declarado es incompatible; un día sin dato, desconocido", () => {
    expect(consultar([horario(semana({ 6: [] }))], hhmm(12), hhmm(13)).estado).toBe("incompatible");
    expect(consultar([horario(semana({ 0: [[hhmm(10), hhmm(18)]] }))], hhmm(12), hhmm(13)).estado).toBe("desconocido");
  });
  test("el cruce de medianoche pertenece al día en que abre", () => {
    const sabado = [horario(semana({ 5: [[hhmm(20), hhmm(26)]], 6: [] }))];
    expect(consultar(sabado, hhmm(0, 30), hhmm(1, 30))).toMatchObject({ estado: "compatible", cierra: hhmm(2) });
  });
  test("la salida del día usa el día siguiente de la semana al pasar la medianoche", () => {
    const domingoYLunes = [horario(semana({ 6: [[hhmm(12), hhmm(24)]], 0: [[hhmm(12), hhmm(24)]] }))];
    expect(consultar(domingoYLunes, hhmm(23, 40), hhmm(24, 55)).estado).toBe("incompatible");
  });
  test("franjas contiguas de dos días se unen", () => {
    expect(consultar([diario(0, hhmm(24))], hhmm(23), hhmm(25))).toEqual({ estado: "compatible", cierra: null, discrepante: false });
  });
  test("con el día anterior desconocido, la madrugada es desconocida y no cerrada", () => {
    const soloDomingo = [horario(semana({ 6: [[hhmm(10), hhmm(18)]] }))];
    expect(consultar(soloDomingo, hhmm(1), hhmm(2)).estado).toBe("desconocido");
    expect(consultar(soloDomingo, hhmm(7), hhmm(8)).estado).toBe("incompatible");
  });
  test("cerrar a medianoche con el día siguiente desconocido no afirma una hora de cierre", () => {
    const soloDomingo = [horario(semana({ 6: [[hhmm(18), hhmm(24)]] }))];
    expect(consultar(soloDomingo, hhmm(22), hhmm(23))).toEqual({ estado: "compatible", cierra: null, discrepante: false });
  });
});

describe("varias fuentes", () => {
  test("si coinciden en que cabe, manda el cierre más temprano", () => {
    expect(consultar([diario(hhmm(10), hhmm(20)), diario(hhmm(10), hhmm(18), "b")], hhmm(11), hhmm(12)).cierra).toBe(hhmm(18));
  });
  test("si todas lo contradicen es incompatible; si discrepan, desconocido y señalado", () => {
    const tarde = diario(hhmm(14), hhmm(20), "b");
    expect(consultar([diario(hhmm(15), hhmm(20)), tarde], hhmm(10), hhmm(11)).estado).toBe("incompatible");
    expect(consultar([diario(hhmm(9), hhmm(20)), tarde], hhmm(10), hhmm(11))).toEqual({ estado: "desconocido", cierra: null, discrepante: true });
  });
});

test("cierres de lo que está abierto a una hora, del más tardío al más temprano", () => {
  const fuentes = [diario(hhmm(9), hhmm(18)), diario(hhmm(10), hhmm(20), "b"), diario(hhmm(14), hhmm(22), "c")];
  expect(cierres(fuentes, DOMINGO, hhmm(11))).toEqual([hhmm(20), hhmm(18)]);
  expect(cierres(fuentes, DOMINGO, hhmm(8))).toEqual([]);
});

test("aperturas posteriores a la llegada dentro de la espera permitida, de menor a mayor y sin repetir", () => {
  const fuentes = [diario(hhmm(9, 20), hhmm(18)), diario(hhmm(9, 10), hhmm(18), "b"), diario(hhmm(9, 20), hhmm(18), "c")];
  expect(aperturas(fuentes, DOMINGO, hhmm(9), hhmm(9, 20))).toEqual([hhmm(9, 10), hhmm(9, 20)]);
  expect(aperturas(fuentes, DOMINGO, hhmm(9, 10), hhmm(9, 19))).toEqual([]);
});
