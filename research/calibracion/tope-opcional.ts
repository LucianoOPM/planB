// Por qué cambia la composición de las tandas al subir candidatosPorOpcional: matriz de las 12:00 con 5, 10, 20 y 50.
// Uso: bun research/calibracion/tope-opcional.ts
import { PARAMETROS } from "@config/parametros";
import type { PlanGenerado } from "@plan/dominio/generar";
import { ORIGENES, db, nombrar, peticion, repositorio, tanda } from "./comun";

const porSubcategoria = await repositorio.cargarIntereses();
const clave = (planes: PlanGenerado[]) => planes.map((x) => x.actividades.map((a) => a.lugar.ref).sort().join()).sort().join(";");

for (const intereses of [[], ["comer", "arte_cultura", "compras"]]) {
  const escenarios = ORIGENES.flatMap(([, origen]) => [0, 200, 500, 1000, 2000].flatMap((pesos) => [1, 2, 4].flatMap((personas) =>
    [120, 300, null].flatMap((maxMinutos) => ["a", "b", "c"].map((semilla) =>
      peticion(origen, { presupuesto: { pesos, modalidad: "total" }, personas, maxMinutos, semilla, intereses }))))));
  const medir = async (tope: number) => {
    PARAMETROS.topes.candidatosPorOpcional = tope;
    const rs: PlanGenerado[][] = [];
    for (const e of escenarios) rs.push((await tanda(e)).planes);
    return rs;
  };
  const base = await medir(5);
  console.log(`\n### ${intereses.length ? intereses.join(", ") : "Sorpréndeme"} (${escenarios.length} escenarios)`);
  for (const tope of [10, 20, 50]) {
    const otro = await medir(tope);
    const distintos = otro.flatMap((x, i) => (clave(x) === clave(base[i]!) ? [] : [i]));
    // En los escenarios que cambian: actividades, planes de una sola parada, tramo más largo, desconocidos e intereses.
    const resumen = (rs: PlanGenerado[][]) => {
      const planes = distintos.flatMap((i) => rs[i]!);
      const actividades = planes.flatMap((x) => x.evaluacion.actividades);
      const tramos = planes.filter((x) => x.actividades.length > 1)
        .map((x) => Math.max(...x.evaluacion.actividades.slice(1).map((a) => a.distanciaM!))).sort((a, b) => a - b);
      const cubiertos = distintos.reduce((s, i) => s + new Set(rs[i]!.flatMap((x) => x.actividades.flatMap((a) =>
        (porSubcategoria.get(a.lugar.subcategoria!) ?? []).filter((n) => intereses.includes(n))))).size, 0);
      return `${actividades.length} paradas, ${planes.filter((x) => x.actividades.length === 1).length} planes de una, `
        + `tramo más largo mediano ${tramos[Math.floor(tramos.length / 2)] ?? 0} m, `
        + `costo desconocido ${actividades.filter((a) => a.costo.estado === "desconocido").length}`
        + (intereses.length ? `, intereses cubiertos ${cubiertos}` : "");
    };
    console.log(`  tope ${tope}: ${distintos.length} tandas distintas`);
    if (!distintos.length) continue;
    console.log(`    con 5:  ${resumen(base)}`);
    console.log(`    con ${tope}: ${resumen(otro)}`);
    if (tope === 50) {
      const i = distintos[0]!;
      console.log(`    ejemplo, 5:  ${base[i]!.map(nombrar).join(" | ")}`);
      console.log(`    ejemplo, 50: ${otro[i]!.map(nombrar).join(" | ")}`);
    }
  }
}
await db.$client.close();
