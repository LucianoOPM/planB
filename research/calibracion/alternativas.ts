// Alternativas con el catálogo real: invariante de duración en los ejemplos de Tampico y Altamira, y cuántos reemplazos se
// descartan por acortar una parada conservada, en particular cuando acortar la parada nueva habría bastado.
// Uso: bun research/calibracion/alternativas.ts
import { PARAMETROS, type Parametros } from "@config/parametros";
import { PLANTILLAS } from "@config/plantillas";
import { referenciasUsables } from "@config/referencias-economicas";
import { admite, bandaDe, ordenarCandidatos, puedeEntrar, type PlanGenerado } from "@plan/dominio/generar";
import { evaluar } from "@plan/dominio/evaluar";
import { crearContexto } from "@plan/dominio/experiencia";
import { haversineKm } from "@plan/dominio/geografia";
import type { Lugar } from "@plan/dominio/lugar";
import type { PeticionPlanes } from "@plan/servicio";
import { AHORA, ORIGENES, db, hora, nombrar, pct, peticion, repositorio, servicio, tanda } from "./comun";

async function pedir(p: PeticionPlanes, plan: PlanGenerado, ranura: string) {
  const r = await servicio.alternativas({
    ...p, inicio: plan.inicio, ranura,
    plan: { plantilla: plan.plantilla, actividades: plan.actividades.map((a) => ({ ranura: a.ranura, ref: a.lugar.ref })) },
  }, AHORA);
  if (r.tipo !== "alternativas") throw new Error(r.tipo);
  return r;
}

console.log("### Ejemplos de Tampico y Altamira: dos tandas por municipio y alternativas de cada parada");
for (const [nombre, origen] of [ORIGENES[0]!, ORIGENES[2]!]) {
  const p = peticion(origen);
  const una = await tanda(p);
  const planes = [...una.planes, ...(await tanda({ ...p, memoria: una.memoria })).planes];
  let paradas = 0, alternativas = 0, conservadas = 0, acortadas = 0, otraActividad = 0;
  for (const plan of planes) {
    for (const [i, parada] of plan.actividades.entries()) {
      paradas++;
      for (const a of (await pedir(p, plan, parada.ranura)).alternativas) {
        alternativas++;
        otraActividad += Number(!a.mismaActividad);
        a.evaluacion.actividades.forEach((e, j) => {
          if (j === i) return;
          conservadas++;
          acortadas += Number(e.tiempo!.duracionMin < plan.evaluacion.actividades[j]!.tiempo!.duracionMin);
        });
      }
    }
  }
  console.log(`  ${nombre}: ${planes.length} planes, ${paradas} paradas, ${alternativas} alternativas (${otraActividad} de otra actividad); `
    + `${conservadas} paradas conservadas comprobadas, ${acortadas} con menos duración`);
  if (nombre === "Tampico") {
    const compras = planes.find((x) => x.plantilla === "salida_compras")!;
    console.log(`    salida_compras actual: ${nombrar(compras)}`);
    for (const a of (await pedir(p, compras, "consumo")).alternativas) console.log(`      → ${nombrar(a)}`);
  }
}

console.log("\n### Altamira, un solo cine");
const cines = await repositorio.cargarCandidatos({ subcategorias: ["cine"], municipio: "003" });
const p = peticion(ORIGENES[2]![1], {}, 1020);
const solo = { plantilla: "salida_diversion", inicio: { fecha: p.cuando.modo === "indicada" ? p.cuando.fecha : "", minuto: 1020 }, actividades: [{ ranura: "diversion", lugar: cines[0]! }] };
const r = await pedir(p, solo as unknown as PlanGenerado, "diversion");
console.log(`  ${cines[0]!.nombre} → ${r.alternativas.map((a) => `${nombrar(a)}${a.mismaActividad ? "" : " (otra actividad)"}`).join(" · ")}`);

/** El orden de buscarAlternativas, incluidos los que luego se descartan. */
function ordenados(plan: PlanGenerado, i: number, lugares: Lugar[], contexto: ReturnType<typeof crearContexto>, actividadesDe: Map<string, string[]>, semilla: string) {
  const { ranura, lugar } = plan.actividades[i]!;
  const suRanura = PLANTILLAS.find((x) => x.id === plan.plantilla)!.ranuras.find((x) => x.id === ranura)!;
  const hacia = new Set(actividadesDe.get(lugar.subcategoria!));
  const enElPlan = new Set(plan.actividades.map((a) => a.lugar.ref));
  const { origen } = contexto;
  const vecinos = [i > 0 ? plan.actividades[i - 1]!.lugar : origen.tipo === "municipio" ? undefined : origen, plan.actividades[i + 1]?.lugar]
    .flatMap((v) => (v ? [{ lat: v.lat!, lon: v.lon! }] : []));
  const candidatos = lugares.filter((l) => !enElPlan.has(l.ref) && admite(suRanura, l) && puedeEntrar(l, contexto, PARAMETROS)
    && plan.actividades.every((a, j) => j === i || a.lugar.catalogo === l.catalogo));
  return ordenarCandidatos(candidatos, semilla, ranura, (l) => [
    Number(!actividadesDe.get(l.subcategoria!)?.some((x) => hacia.has(x))), Number(l.estado !== "recomendable"), 0,
    bandaDe(Math.max(0, ...vecinos.map((v) => haversineKm(v, { lat: l.lat!, lon: l.lon! }))), PARAMETROS),
  ]);
}

console.log("\n### Descartes por acortar una parada conservada (planes de varias paradas, Sorpréndeme, $1,000)");
const actividadesDe = await repositorio.cargarActividades();
for (const maxMinutos of [120, 150, 180, 240, null]) {
  let consultas = 0, validos = 0, porTiempo = 0, porCierre = 0, habriaCabido = 0, sinComprobar = 0, afectadas = 0, afectadasConCabida = 0, cortas = 0;
  let ejemplo = "";
  for (const [nombre, origen] of ORIGENES) {
    for (const minuto of [720, 1080]) {
      for (const semilla of ["a", "b", "c", "d", "e"]) {
        const p = peticion(origen, { maxMinutos, semilla }, minuto);
        const planes = (await tanda(p)).planes.filter((x) => x.actividades.length > 1);
        const contexto = crearContexto({ ...p, cuando: { modo: "indicada", fecha: "2026-12-12", minuto } }, AHORA, referenciasUsables("produccion"));
        for (const plan of planes) {
          const plantilla = PLANTILLAS.find((x) => x.id === plan.plantilla)!;
          for (const [i, parada] of plan.actividades.entries()) {
            consultas++;
            const suRanura = plantilla.ranuras.find((x) => x.id === parada.ranura)!;
            const zona = origen.tipo === "municipio" ? { municipio: origen.codigo } : {};
            const lugares = await repositorio.cargarCandidatos({ subcategorias: suRanura.subcategorias, contextuales: suRanura.contextuales ?? [], ...zona });
            let aceptadas = 0, antesDeLaTercera = false, antesConCabida = false;
            for (const lugar of ordenados(plan, i, lugares, contexto, actividadesDe, semilla)) {
              const actividades = plan.actividades.with(i, { ranura: parada.ranura, lugar });
              const e = evaluar({ plantilla, actividades }, contexto);
              if (!e.valida) continue;
              validos++;
              const reducidas = e.actividades.flatMap((x, j) => (j !== i && x.tiempo!.duracionMin < plan.evaluacion.actividades[j]!.tiempo!.duracionMin ? [j] : []));
              if (!reducidas.length) { aceptadas++; continue; }
              if (aceptadas < 3) antesDeLaTercera = true;
              if (!reducidas.some((j) => e.actividades[j]!.tiempo!.reducidaPor === "tiempo_maximo")) { porCierre++; continue; }
              porTiempo++;
              // ¿Cabría si las conservadas no pudieran bajar de su duración actual? Entonces bastaba acortar la nueva.
              const conservadas = plan.actividades.flatMap((a, j) => (j === i ? [] : [{ sub: a.lugar.subcategoria!, dura: plan.evaluacion.actividades[j]!.tiempo!.duracionMin }]));
              if (conservadas.some((c) => c.sub === lugar.subcategoria)) { sinComprobar++; continue; }
              const fijos: Parametros = { ...PARAMETROS, duraciones: { ...PARAMETROS.duraciones } };
              for (const c of conservadas) fijos.duraciones[c.sub] = { min: c.dura, tipica: PARAMETROS.duraciones[c.sub]!.tipica };
              const otra = evaluar({ plantilla, actividades }, contexto, fijos);
              const cabe = otra.valida && otra.actividades.every((x, j) => j === i || x.tiempo!.duracionMin >= plan.evaluacion.actividades[j]!.tiempo!.duracionMin);
              if (!cabe) continue;
              habriaCabido++;
              if (aceptadas < 3) antesConCabida = true;
              ejemplo ||= `[${nombre}, ${hora(minuto)}, máx. ${maxMinutos} min] ${nombrar(plan)}\n      actual: ${plan.evaluacion.actividades.map((x) => `${x.tiempo!.duracionMin}`).join(" + ")} min · con «${lugar.nombre}» en la parada ${i + 1}: `
                + `${e.actividades.map((x) => x.tiempo!.duracionMin).join(" + ")} (hoy se descarta) · acortando la nueva: ${otra.actividades.map((x) => x.tiempo!.duracionMin).join(" + ")}`;
            }
            cortas += Number(aceptadas < 3 && antesDeLaTercera);
            afectadas += Number(antesDeLaTercera);
            afectadasConCabida += Number(antesConCabida);
          }
        }
      }
    }
  }
  console.log(`  máximo ${maxMinutos ?? "sin límite"}: ${consultas} consultas, ${validos} reemplazos válidos según evaluar`);
  console.log(`    descartados por acortar: tiempo máximo ${porTiempo}, solo cierre ${porCierre}; habrían cabido acortando la nueva ${habriaCabido} (sin comprobar ${sinComprobar})`);
  console.log(`    consultas cuya lista de tres cambia por la regla: ${pct(afectadas, consultas)}; por el orden de recorte: ${pct(afectadasConCabida, consultas)}; se quedan con menos de tres: ${cortas}`);
  if (ejemplo) console.log(`    ejemplo: ${ejemplo}`);
}
await db.$client.close();
