// Medición de solo lectura de la generación con el catálogo real (ROADMAP F4): la matriz de 45 escenarios desde seis
// orígenes y las salidas nocturnas, con los topes actuales y con los de búsqueda multiplicados por 10. No son aserciones.
// Uso: bun scripts/medir/medir-generacion.ts [candidatos|matriz|noche|variedad]   (sin argumento, todo; tarda varios minutos)
import { PARAMETROS } from "@config/parametros";
import { PLANTILLAS } from "@config/plantillas";
import { referenciasUsables } from "@config/referencias-economicas";
import { crearDbLectura } from "@db/lectura";
import { crearContexto } from "@plan/dominio/experiencia";
import { admite, puedeEntrar, type PlanGenerado } from "@plan/dominio/generar";
import type { Lugar } from "@plan/dominio/lugar";
import { CatalogoRepositorio } from "@plan/repositorio";
import { PlanServicio, type Memoria, type PeticionPlanes } from "@plan/servicio";

const db = crearDbLectura();
const repositorio = new CatalogoRepositorio(db);
// Lo que cargó la última generación, tal como lo pidió el servicio.
let cargados: Lugar[] = [];
const cargar = repositorio.cargarCandidatos.bind(repositorio);
repositorio.cargarCandidatos = async (filtro) => (cargados = await cargar(filtro));
const servicio = new PlanServicio(repositorio);
const AHORA = new Date("2026-12-06T18:00:00Z");
const FECHA = "2026-12-12"; // sábado
const SEMILLAS = ["a", "b", "c"];
const TRES_INTERESES = ["comer", "arte_cultura", "compras"];

/** Municipios completos y coordenadas de tres puntos conocidos (radio predeterminado), lejos de sus centroides en dos casos. */
const ORIGENES: [string, Exclude<PeticionPlanes["origen"], { tipo: "punto" }>][] = [
  ["Tampico", { tipo: "municipio", codigo: "038" }],
  ["Madero", { tipo: "municipio", codigo: "009" }],
  ["Altamira", { tipo: "municipio", codigo: "003" }],
  ["Plaza de Armas", { tipo: "gps", lat: 22.2157, lon: -97.8578 }],
  ["Playa Miramar", { tipo: "gps", lat: 22.2898, lon: -97.8004 }],
  ["Centro de Altamira", { tipo: "gps", lat: 22.3915, lon: -97.9367 }],
];

const ACTUALES = { ...PARAMETROS.topes };
const DE_BUSQUEDA = ["candidatosPorRanura", "candidatosPorOpcional", "evaluaciones", "evaluacionesPorTurno"] as const;
function topes(ampliados: readonly (typeof DE_BUSQUEDA)[number][]) {
  Object.assign(PARAMETROS.topes, ACTUALES);
  for (const t of ampliados) PARAMETROS.topes[t] = ACTUALES[t] * 10;
}

type Escenario = { origen: string; etiqueta: string; peticion: PeticionPlanes };
function escenario(
  [origen, donde]: (typeof ORIGENES)[number], minuto: number, pesos: number, personas: number, maxMinutos: number | null,
  semilla: string, intereses: string[],
): Escenario {
  return {
    origen,
    etiqueta: `${origen}, $${pesos}, ${personas} p, ${maxMinutos ? `${maxMinutos / 60} h` : "sin límite"}, semilla ${semilla}`,
    peticion: {
      presupuesto: { pesos, modalidad: "total" }, personas, menores: null, cuando: { modo: "indicada", fecha: FECHA, minuto },
      origen: donde, maxMinutos, caminando: false, intereses, semilla,
    },
  };
}

async function generar(peticion: PeticionPlanes) {
  const t = performance.now();
  const r = await servicio.generar(peticion, AHORA);
  if (r.tipo !== "tanda") throw new Error(r.tipo);
  return { ...r, ms: performance.now() - t };
}
type Resultado = Awaited<ReturnType<typeof generar>>;

const percentil = (valores: number[], p: number) => {
  const orden = [...valores].sort((a, b) => a - b);
  return Math.round(orden[Math.min(orden.length - 1, Math.floor(p * orden.length))]!);
};
const reparto = (v: number[]) => `mediana ${percentil(v, 0.5)} · p95 ${percentil(v, 0.95)} · máx. ${percentil(v, 1)}`;
const contar = (claves: string[]) =>
  [...Map.groupBy(claves, (c) => c)].sort((a, b) => b[1].length - a[1].length).map(([c, x]) => `${c} ${x.length}`).join(", ") || "—";
const clave = (p: PlanGenerado) => p.actividades.map((a) => a.lugar.ref).sort().join();
const nombrar = (p: PlanGenerado) => `${p.plantilla}: ${p.actividades.map((a) => a.lugar.nombre).join(" → ")}`;

function resumir(titulo: string, rs: Resultado[]) {
  const incompletas = rs.filter((r) => r.planes.length < 3);
  console.log(`  ${titulo}: ${rs.length} tandas · ${incompletas.length} incompletas (${rs.filter((r) => !r.planes.length).length} vacías)`
    + ` · limite_de_busqueda ${rs.filter((r) => r.motivo === "limite_de_busqueda").length} · agotado ${rs.filter((r) => r.motivo === "agotado").length}`);
  console.log(`    evaluaciones: ${reparto(rs.map((r) => r.evaluaciones))}`);
  console.log(`    ms (carga incluida): ${reparto(rs.map((r) => r.ms))}`);
  const invalidos = rs.flatMap((r) => r.planes).filter((p) => !p.evaluacion.valida).length;
  if (invalidos) console.log(`    PLANES INVÁLIDOS: ${invalidos}`);
}

/** Mide los escenarios con los topes actuales y ×10, y compara; después, qué tope explica las diferencias. */
async function comparar(nombre: string, escenarios: Escenario[]) {
  console.log(`\n### ${nombre} (${escenarios.length} escenarios)`);
  const medir = async (ampliados: readonly (typeof DE_BUSQUEDA)[number][], cuales = escenarios) => {
    topes(ampliados);
    const rs: Resultado[] = [];
    for (const e of cuales) rs.push(await generar(e.peticion));
    return rs;
  };
  const uno = await medir([]);
  const diez = await medir(DE_BUSQUEDA);
  resumir("topes actuales", uno);
  resumir("topes ×10", diez);

  console.log("  incompletas por origen (actuales → ×10):");
  for (const [origen] of ORIGENES) {
    const suyas = escenarios.flatMap((e, i) => (e.origen === origen ? [i] : []));
    const n = (rs: Resultado[]) => suyas.filter((i) => rs[i]!.planes.length < 3).length;
    const limite = (rs: Resultado[]) => suyas.filter((i) => rs[i]!.motivo === "limite_de_busqueda").length;
    console.log(`    ${origen}: ${n(uno)} → ${n(diez)} de ${suyas.length} (limite_de_busqueda ${limite(uno)} → ${limite(diez)})`);
  }

  const mas = escenarios.flatMap((_, i) => (diez[i]!.planes.length > uno[i]!.planes.length ? [i] : []));
  const menos = escenarios.flatMap((_, i) => (diez[i]!.planes.length < uno[i]!.planes.length ? [i] : []));
  const otros = escenarios.flatMap((_, i) =>
    (diez[i]!.planes.length === uno[i]!.planes.length && diez[i]!.planes.map(clave).sort().join(";") !== uno[i]!.planes.map(clave).sort().join(";") ? [i] : []));
  const nuevos = mas.flatMap((i) => diez[i]!.planes.filter((p) => !uno[i]!.planes.some((q) => clave(q) === clave(p))).map((p) => ({ i, p })));
  console.log(`  ×10 da más planes en ${mas.length} escenarios, menos en ${menos.length} y otros distintos con la misma cantidad en ${otros.length}`);
  console.log(`  limite_de_busqueda que ×10 convierte: en agotado ${uno.filter((r, i) => r.motivo === "limite_de_busqueda" && diez[i]!.motivo === "agotado").length}, en tanda completa ${uno.filter((r, i) => r.motivo === "limite_de_busqueda" && !diez[i]!.motivo).length}`);
  console.log(`  planes que aparecen al ampliar, por plantilla: ${contar(nuevos.map((x) => x.p.plantilla))}`);
  for (const { i, p } of [...new Map(nuevos.map((x) => [clave(x.p), x])).values()].slice(0, 6)) {
    console.log(`    [${escenarios[i]!.etiqueta}] ${nombrar(p)}`);
  }
  const cortas = diez.filter((r) => r.planes.length < 3);
  console.log(`  causas en las incompletas ×10, descartes: ${contar(cortas.flatMap((r) => Object.keys(r.descartes)))}`);
  console.log(`  incompletas ×10 sin ningún candidato en alguna plantilla: ${cortas.filter((r) => r.plantillasSinCandidatos.length).length} de ${cortas.length}`);

  const distintos = [...mas, ...menos, ...otros];
  if (distintos.length) {
    console.log("  cada tope ampliado por separado, sobre los escenarios que cambian (cuántos reproducen la tanda ×10):");
    for (const tope of DE_BUSQUEDA) {
      const solo = await medir([tope], distintos.map((i) => escenarios[i]!));
      const igual = solo.filter((r, j) => r.planes.map(clave).sort().join(";") === diez[distintos[j]!]!.planes.map(clave).sort().join(";")).length;
      console.log(`    ${tope}: ${igual} de ${distintos.length} · más planes que hoy en ${solo.filter((r, j) => r.planes.length > uno[distintos[j]!]!.planes.length).length}`);
    }
  }
  topes([]);
}

const parte = process.argv[2];
await generar(escenario(ORIGENES[0]!, 720, 1000, 2, null, "a", []).peticion); // conexión y compilación calientes

if (!parte || parte === "candidatos") {
  // La hora, la semilla y los intereses no cambian la carga ni el filtro: bastan origen, presupuesto, personas y tiempo.
  const PRESUPUESTOS = [0, 200, 500, 1000, 2000];
  console.log("\n### Candidatos: cargados por el repositorio y elegibles tras el filtro previo (45 escenarios por origen)");
  const ranuras = Map.groupBy(PLANTILLAS.flatMap((p) => p.ranuras.map((r) => ({ nombre: `${p.id}.${r.id}`, r }))),
    ({ r }) => [...r.subcategorias, ...(r.contextuales ?? [])].join());
  for (const origen of ORIGENES) {
    const medidos: { pesos: number; elegibles: Lugar[] }[] = [];
    for (const pesos of PRESUPUESTOS) {
      for (const personas of [1, 2, 4]) {
        for (const max of [120, 300, null]) {
          const { peticion } = escenario(origen, 720, pesos, personas, max, "a", []);
          await generar(peticion);
          const cuando = { modo: "indicada" as const, fecha: FECHA, minuto: 720 };
          const contexto = crearContexto({ ...peticion, origen: origen[1], cuando }, AHORA, referenciasUsables("produccion"));
          medidos.push({ pesos, elegibles: cargados.filter((l) => puedeEntrar(l, contexto, PARAMETROS)) });
        }
      }
    }
    const rango = (cuales: typeof medidos, cuenta: (l: Lugar[]) => number) => {
      const v = cuales.map((m) => cuenta(m.elegibles));
      const [min, max] = [Math.min(...v), Math.max(...v)];
      return min === max ? `${min}` : `${min}–${max}`;
    };
    const gratis = medidos.filter((m) => m.pesos === 0);
    const conDinero = medidos.filter((m) => m.pesos > 0);
    console.log(`  ${origen[0]}: cargados ${cargados.length} · elegibles con $0 ${rango(gratis, (l) => l.length)} · con $200 o más ${rango(conDinero, (l) => l.length)}`);
    for (const [, suyas] of ranuras) {
      const { r } = suyas[0]!;
      const de = (l: Lugar[]) => l.filter((x) => admite(r, x)).length;
      console.log(`    ${suyas.map((x) => x.nombre).join(", ")}: ${de(cargados)} → ${rango(gratis, de)} / ${rango(conDinero, de)}`);
    }
  }
}

if (!parte || parte === "matriz") {
  for (const [modo, intereses] of [["Sorpréndeme", []], [`intereses ${TRES_INTERESES.join(", ")}`, TRES_INTERESES]] as const) {
    await comparar(`Matriz a las 12:00, ${modo}`, ORIGENES.flatMap((o) => [0, 200, 500, 1000, 2000].flatMap((pesos) =>
      [1, 2, 4].flatMap((personas) => [120, 300, null].flatMap((max) =>
        SEMILLAS.map((s) => escenario(o, 720, pesos, personas, max, s, [...intereses])))))));
  }
}

if (!parte || parte === "noche") {
  for (const [hora, minuto] of [["23:30", 1410], ["03:00", 180]] as const) {
    await comparar(`Salida a las ${hora}, Sorpréndeme`, ORIGENES.flatMap((o) => [0, 1000].flatMap((pesos) =>
      [120, null].flatMap((max) => SEMILLAS.map((s) => escenario(o, minuto, pesos, 2, max, s, []))))));
  }
}

if (!parte || parte === "variedad") {
  topes([]);
  const SEMILLAS_VARIEDAD = Array.from({ length: 20 }, (_, i) => `v${i}`);
  const familiaDe = new Map(PLANTILLAS.map((p) => [p.id, p.familia]));
  console.log("\n### Variedad: 5 tandas seguidas, $1,000, 2 personas, 12:00, 20 semillas por origen municipal");
  for (const [modo, intereses] of [
    ["Sorpréndeme", []], ["comer", ["comer"]], ["arte_cultura", ["arte_cultura"]], ["aire_libre", ["aire_libre"]],
    ["noche", ["noche"]], ["comer + arte_cultura + compras", TRES_INTERESES],
  ] as const) {
    const primeras: PlanGenerado[][] = [];
    const todas: PlanGenerado[] = [];
    for (const o of ORIGENES.slice(0, 3)) {
      for (const s of SEMILLAS_VARIEDAD) {
        let memoria: Memoria | undefined;
        for (let g = 0; g < 5; g++) {
          const r = await generar({ ...escenario(o, 720, 1000, 2, null, s, [...intereses]).peticion, memoria });
          memoria = r.memoria;
          if (!g) primeras.push(r.planes);
          todas.push(...r.planes);
        }
      }
    }
    const familias = (ps: PlanGenerado[]) => new Set(ps.map((p) => familiaDe.get(p.plantilla)!)).size;
    const porcentaje = (n: number) => `${Math.round((100 * n) / todas.length)} %`;
    const conComida = todas.filter((p) => p.actividades.some((a) => a.lugar.categoria === "comida")).length;
    const soloConsumo = todas.filter((p) => p.actividades.every((a) => a.lugar.categoria === "comida" || a.lugar.categoria === "cafe_postres")).length;
    console.log(`  ${modo}: familias distintas en la primera tanda ${(primeras.reduce((s, p) => s + familias(p), 0) / primeras.length).toFixed(1)} de 3`
      + ` · experiencias solo de comida o café ${porcentaje(soloConsumo)} · con alguna comida ${porcentaje(conComida)}`);
    console.log(`    ${contar(todas.map((p) => p.plantilla))}`);
    console.log(`    nunca: ${PLANTILLAS.filter((p) => !todas.some((x) => x.plantilla === p.id)).map((p) => p.id).join(", ") || "—"}`);
  }
}

await db.$client.close();
