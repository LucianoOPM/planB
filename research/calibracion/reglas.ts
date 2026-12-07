// Efecto de las reglas de opcionales y de orden nocturno: paradas por plan, opcionales y quién encabeza, con las semillas de
// la matriz (a, b, c) y las de los ejemplos (d0…). Se ejecuta antes y después de cambiar el generador.
// Uso: bun research/calibracion/reglas.ts
import { PARAMETROS } from "@config/parametros";
import { PLANTILLAS } from "@config/plantillas";
import { haversineKm } from "@plan/dominio/geografia";
import type { PlanGenerado } from "@plan/dominio/generar";
import type { PeticionPlanes } from "@plan/servicio";
import { ORIGENES, db, pct, peticion, repositorio, tanda } from "./comun";

const porSubcategoria = await repositorio.cargarIntereses();
const TRES = ["comer", "arte_cultura", "compras"];

/** Alguna parada fuera de su franja preferente a la hora de llegada y sin horario publicado. */
const aDeshora = (x: PlanGenerado) => x.actividades.some((a, i) => {
  const t = x.evaluacion.actividades[i]!.tiempo!;
  const m = t.llegadaMin % 1440;
  const { manana, tarde, noche } = PARAMETROS.franjas;
  const franja = m < manana ? "madrugada" : m < tarde ? "manana" : m < noche ? "tarde" : "noche";
  return t.horario === "desconocido" && PARAMETROS.nivelesPorCategoria[a.lugar.categoria!]![franja] !== "preferente";
});
const parqueOMonumento = (x: PlanGenerado) => x.actividades.some((a, i) =>
  (a.lugar.categoria === "aire_libre" || a.lugar.categoria === "patrimonio") && x.evaluacion.actividades[i]!.tiempo!.horario === "desconocido");

const VENTANA = { ...PARAMETROS.ordenNocturno };
/** La misma petición con la regla de orden apagada (ventana vacía). */
async function sinOrden(p: PeticionPlanes) {
  PARAMETROS.ordenNocturno = { desde: 24 * 60, hasta: 0 };
  const t = await tanda(p);
  PARAMETROS.ordenNocturno = VENTANA;
  return t;
}
const orden = (planes: PlanGenerado[]) => planes.map((x) => x.actividades.map((a) => a.lugar.ref).join()).join("|");

async function medir(nombre: string, peticiones: PeticionPlanes[], intereses: string[], noche = false) {
  const tandas: Awaited<ReturnType<typeof tanda>>[] = [];
  for (const p of peticiones) tandas.push(await tanda(p));
  const planes = tandas.flatMap((t) => t.planes);
  const paradas = [1, 2, 3].map((n) => planes.filter((x) => x.actividades.length === n).length);

  let conRanura = 0, ampliadas = 0, opcionales = 0, aportan = 0, lejos = 0;
  const porInteres = new Map<string, number>();
  for (const x of planes) {
    const { ranuras } = PLANTILLAS.find((p) => p.id === x.plantilla)!;
    if (!ranuras.some((r) => !r.obligatoria)) continue;
    conRanura++;
    const esOpcional = (ranura: string) => !ranuras.find((r) => r.id === ranura)!.obligatoria;
    const cubre = (sub: string | null) => (porSubcategoria.get(sub!) ?? []).filter((i) => intereses.includes(i));
    const cubiertos = new Set(x.actividades.filter((a) => !esOpcional(a.ranura)).flatMap((a) => cubre(a.lugar.subcategoria)));
    let tiene = false;
    for (const [j, { ranura, lugar }] of x.actividades.entries()) {
      if (!esOpcional(ranura)) continue;
      tiene = true;
      opcionales++;
      const nuevos = cubre(lugar.subcategoria).filter((i) => !cubiertos.has(i));
      for (const i of nuevos) {
        cubiertos.add(i);
        porInteres.set(i, (porInteres.get(i) ?? 0) + 1);
      }
      if (nuevos.length) aportan++;
      else if ([x.actividades[j - 1], x.actividades[j + 1]].some((v) =>
        v && haversineKm({ lat: lugar.lat!, lon: lugar.lon! }, { lat: v.lugar.lat!, lon: v.lugar.lon! }) > 0.5)) lejos++;
    }
    ampliadas += Number(tiene);
  }

  console.log(`\n  ${nombre}: ${tandas.length} tandas, ${planes.length} planes, ${tandas.filter((t) => t.planes.length < 3).length} incompletas `
    + `(${tandas.filter((t) => !t.planes.length).length} vacías), limite_de_busqueda ${tandas.filter((t) => t.motivo === "limite_de_busqueda").length}`);
  console.log(`    paradas 1 / 2 / 3: ${paradas.join(" / ")} · con opcional: ${pct(ampliadas, conRanura)} de los que tienen ranura`);
  console.log(`    opcionales: ${opcionales}; añaden interés ${aportan}${porInteres.size ? ` (${[...porInteres].map(([i, v]) => `${i} ${v}`).join(", ")})` : ""}; `
    + `no añaden ${opcionales - aportan}, de ellas a más de 500 m ${lejos}`);
  if (noche) {
    const conOpcion = tandas.filter((t) => t.planes.some((x) => !aDeshora(x)));
    const sinOpcion = tandas.filter((t) => t.planes.length && t.planes.every(aDeshora));
    console.log(`    parque o monumento sin horario: aparece en ${tandas.filter((t) => t.planes.some(parqueOMonumento)).length} tandas, encabeza ${tandas.filter((t) => t.planes[0] && parqueOMonumento(t.planes[0])).length}`);
    console.log(`    tandas con alguna opción sin la condición: ${conOpcion.length}; de ellas encabeza una con la condición: ${conOpcion.filter((t) => aDeshora(t.planes[0]!)).length}`);
    let iguales = 0;
    for (const t of sinOpcion) iguales += Number(orden(t.planes) === orden((await sinOrden(peticiones[tandas.indexOf(t)]!)).planes));
    console.log(`    tandas donde todos la tienen y el orden es el de la regla apagada: ${iguales} de ${sinOpcion.length}`);
    console.log(`    tandas donde todos la tienen: ${sinOpcion.length}, de ellas con aviso de horario desconocido en la primera: ${sinOpcion.filter((t) => t.planes[0]!.evaluacion.hallazgos.some((h) => h.codigo.startsWith("horario_"))).length}`);
  }
}

const matriz = (intereses: string[]) => ORIGENES.flatMap(([, origen]) => [0, 200, 500, 1000, 2000].flatMap((pesos) =>
  [1, 2, 4].flatMap((personas) => [120, 300, null].flatMap((maxMinutos) => ["a", "b", "c"].map((semilla) =>
    peticion(origen, { presupuesto: { pesos, modalidad: "total" }, personas, maxMinutos, semilla, intereses }))))));
const nocturnas = (minuto: number) => ORIGENES.flatMap(([, origen]) => [0, 1000].flatMap((pesos) => [120, null].flatMap((maxMinutos) =>
  ["a", "b", "c"].map((semilla) => peticion(origen, { presupuesto: { pesos, modalidad: "total" }, maxMinutos, semilla }, minuto)))));
const ejemplos = (n: number, intereses: string[], minuto = 720) => ORIGENES.flatMap(([, origen]) =>
  Array.from({ length: n }, (_, i) => peticion(origen, { semilla: `d${i}`, intereses }, minuto)));

console.log("### Matriz (semillas a, b, c)");
await medir("12:00 Sorpréndeme", matriz([]), []);
await medir("12:00 comer, arte_cultura, compras", matriz(TRES), TRES);
await medir("23:30", nocturnas(1410), [], true);
await medir("03:00", nocturnas(180), [], true);
console.log("\n### Ejemplos (semillas d0…, $1,000, 2 personas, sin tiempo máximo)");
for (const intereses of [[], ["arte_cultura"], TRES]) {
  await medir(`12:00 ${intereses.join(", ") || "Sorpréndeme"}, 10 semillas`, ejemplos(10, intereses), intereses);
}
await medir("23:30, 40 semillas", ejemplos(40, [], 1410), [], true);
console.log("### Orden por hora, regla apagada → actual ($1,000, 6 orígenes, semillas d0 a d19)");
for (const intereses of [[], ["noche"], ["aire_libre"]]) {
  for (const minuto of [720, 1080, 1139, 1140, 1199, 1230, 1319, 1410, 180, 359, 360]) {
    const peticiones = ejemplos(20, intereses, minuto);
    let distintas = 0, primero = 0, enTandaAntes = 0, enTanda = 0, antes = 0, despues = 0, cedibles = 0, encabezaAfectado = 0, todos = 0, todosIguales = 0, n = 0;
    const cubre = (x?: PlanGenerado) => Number(!!x?.actividades.some((a) => porSubcategoria.get(a.lugar.subcategoria!)?.some((i) => intereses.includes(i))));
    for (const p of peticiones) {
      const [apagada, actual] = [(await sinOrden(p)).planes, (await tanda(p)).planes];
      if (!actual.length) continue;
      n++;
      distintas += Number(orden(apagada) !== orden(actual));
      primero += Number(orden(apagada.slice(0, 1)) !== orden(actual.slice(0, 1)));
      enTandaAntes += Number(apagada.some((x) => cubre(x)));
      enTanda += Number(actual.some((x) => cubre(x)));
      antes += cubre(apagada[0]);
      despues += cubre(actual[0]);
      if (actual.some((x) => !aDeshora(x))) {
        cedibles++;
        encabezaAfectado += Number(aDeshora(actual[0]!));
      } else {
        todos++;
        todosIguales += Number(orden(apagada) === orden(actual));
      }
    }
    console.log(`  ${intereses[0] ?? "Sorpréndeme"} ${String(Math.floor(minuto / 60)).padStart(2, "0")}:${String(minuto % 60).padStart(2, "0")}: `
      + `${n} tandas, orden distinto ${distintas}, cambia el primero ${primero}${intereses.length ? `, primero cubre el interés ${antes} → ${despues}, algún plan afín en la tanda ${enTandaAntes} → ${enTanda}` : ""}; `
      + `afectado encabeza habiendo otra ${encabezaAfectado} de ${cedibles}; todos afectados ${todos} (orden intacto ${todosIguales})`);
  }
}
await db.$client.close();
