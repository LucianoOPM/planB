// Medición de solo lectura con el catálogo real (ROADMAP F2). No son requisitos ni aserciones: son datos para ajustar el
// pool y los tiempos. Uso: bun scripts/medir/medir.ts
import { crearDbLectura } from "@db/lectura";
import { categories, osmPlaces, places } from "@db/schema";
import { cobertura } from "@plan/dominio/cobertura";
import { evaluar } from "@plan/dominio/evaluar";
import { crearContexto } from "@plan/dominio/experiencia";
import { CatalogoRepositorio, type Filtro } from "@plan/repositorio";
import { CatalogoServicio } from "@plan/servicio";

let consultas: { query: string; params: unknown[] }[] = [];
const db = crearDbLectura({ logger: { logQuery: (query, params) => void consultas.push({ query, params }) } });
const ms = (n: number) => `${n.toFixed(0)} ms`;

const [{ base }] = (await db.$client`select current_database() as base`) as [{ base: string }];
console.log(`base: ${base}`);

const subcategorias = (await db.select().from(categories)).filter((c) => c.defaultStatus === "recomendable").map((c) => c.subcategory);
const todo: Filtro = { subcategorias, contextuales: ["arcade"] };
const repositorio = new CatalogoRepositorio(db);
const servicio = new CatalogoServicio(repositorio);
const refs = (await repositorio.cargarCandidatos(todo)).slice(0, 30).map((l) => l.ref);

/** Tiempo total de la operación (todas sus consultas y su transformación) y el de la consulta más lenta en PostgreSQL. */
async function medir(nombre: string, operacion: () => Promise<{ length?: number; size?: number }>, veces = 5) {
  const tiempos: number[] = [];
  let filas = 0;
  for (let i = 0; i < veces; i++) {
    consultas = [];
    const t = performance.now();
    const r = await operacion();
    tiempos.push(performance.now() - t);
    filas = r.size ?? r.length ?? 0;
  }
  const hechas = consultas;
  let peor = 0;
  for (const { query, params } of hechas) {
    const [plan] = (await db.$client.unsafe(`explain (analyze, format json) ${query}`, params)) as { "QUERY PLAN": { "Planning Time": number; "Execution Time": number }[] }[];
    const p = plan!["QUERY PLAN"][0]!;
    peor = Math.max(peor, p["Planning Time"] + p["Execution Time"]);
  }
  const orden = [...tiempos].sort((a, b) => a - b);
  console.log(`${nombre}: ${filas} resultados, ${hechas.length} consultas · total ${ms(orden[Math.floor(veces / 2)]!)} (mediana), ${ms(orden.at(-1)!)} (máx.) · consulta más lenta ${ms(peor)}`);
}

await medir("candidatos, todas las ranuras", () => repositorio.cargarCandidatos(todo));
await medir("candidatos, un municipio (009)", () => repositorio.cargarCandidatos({ ...todo, municipio: "009" }));
await medir("candidatos, caja de ≈ 6 km", () => repositorio.cargarCandidatos({ ...todo, caja: { sur: 22.22, norte: 22.274, oeste: -97.89, este: -97.832 } }));
await medir("30 referencias", () => repositorio.cargarPorRef(refs));
await medir("puntos de referencia", () => servicio.puntosReferencia());

// Concurrencia: cargas completas a la vez contra el pool.
for (const n of [1, 5, 10, 20]) {
  const t = performance.now();
  const r = await Promise.allSettled(Array.from({ length: n }, () => repositorio.cargarCandidatos(todo)));
  console.log(`${n} cargas completas a la vez: ${ms(performance.now() - t)}, ${r.filter((x) => x.status === "rejected").length} fallos`);
}

// Evaluador: cada candidato como plan de una sola actividad, hoy a las 12:00 en su municipio y para dos personas.
const candidatos = await repositorio.cargarCandidatos(todo);
const ranura = { id: "unica", obligatoria: true, subcategorias, contextuales: todo.contextuales };
const contar = (claves: string[]) => [...Map.groupBy(claves, (c) => c)].map(([c, x]) => `${c} ${x.length}`).sort().join(", ");
for (const pesos of [0, 1000]) {
  const t = performance.now();
  const resultados = candidatos.map((lugar) => {
    const contexto = crearContexto({
      presupuesto: { pesos, modalidad: "total" }, personas: 2, menores: null, cuando: { modo: "hoy_ahora" },
      origen: { tipo: "municipio", codigo: lugar.municipio! }, maxMinutos: null, caminando: false,
    }, new Date());
    return evaluar(
      { plantilla: { id: "medicion", ranuras: [ranura] }, actividades: [{ ranura: ranura.id, lugar }] },
      { ...contexto, inicio: { ...contexto.inicio, minuto: 720 } },
    );
  });
  const porPlan = (performance.now() - t) / candidatos.length * 1000;
  console.log(`evaluador con $${pesos}: ${resultados.filter((r) => r.valida).length} válidos de ${resultados.length} · ${porPlan.toFixed(0)} µs por plan`);
  console.log(`  costos: ${contar(resultados.map((r) => r.actividades[0]!.costo.estado))}`);
  console.log(`  motivos de rechazo: ${contar(resultados.flatMap((r) => r.hallazgos.filter((h) => h.gravedad === "incompatible").map((h) => h.codigo))) || "ninguno"}`);
}

// La copia versionada de polígonos debe asignar el mismo municipio que ya tiene el catálogo.
for (const [nombre, tabla] of [["principal", places], ["OSM", osmPlaces]] as const) {
  const filas = (await db.select({ id: tabla.id, lat: tabla.lat, lon: tabla.lon, municipio: tabla.municipalityCode, metodo: tabla.municipalityMethod }).from(tabla))
    .filter((f) => f.municipio && f.lat !== null);
  const t = performance.now();
  const distintos = filas.filter((f) => cobertura({ lat: f.lat!, lon: f.lon! })?.municipio !== f.municipio);
  console.log(`cobertura frente al catálogo ${nombre}: ${filas.length} lugares (${filas.filter((f) => f.metodo === "tolerancia_costera").length} por tolerancia), ${distintos.length} distintos · ${((performance.now() - t) / filas.length * 1000).toFixed(0)} µs por comprobación`);
  for (const f of distintos.slice(0, 5)) console.log("  ", f.id, f.municipio, "→", cobertura({ lat: f.lat!, lon: f.lon! })?.municipio ?? "fuera");
}
await db.$client.close();
