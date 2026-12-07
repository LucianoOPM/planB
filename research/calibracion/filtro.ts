// Costo del filtro previo, de `evaluar` y de la generación sin la base: carga cada origen una vez y repite en memoria. Las
// huellas resumen filtrados, hallazgos y tandas, para comprobar que un cambio de código no altera ningún resultado.
// Uso: bun research/calibracion/filtro.ts
import { PARAMETROS } from "@config/parametros";
import { PLANTILLAS } from "@config/plantillas";
import { referenciasUsables } from "@config/referencias-economicas";
import { evaluar } from "@plan/dominio/evaluar";
import { crearContexto } from "@plan/dominio/experiencia";
import { generarTanda, puedeEntrar } from "@plan/dominio/generar";
import type { Lugar } from "@plan/dominio/lugar";
import { AHORA, FECHA, ORIGENES, db, peticion, repositorio, tanda } from "./comun";

let cargados: Lugar[] = [];
const cargar = repositorio.cargarCandidatos.bind(repositorio);
repositorio.cargarCandidatos = async (filtro) => (cargados = await cargar(filtro));

const escenarios = [];
for (const [, origen] of ORIGENES) {
  await tanda(peticion(origen));
  const lugares = cargados;
  for (const pesos of [0, 500]) {
    for (const maxMinutos of [60, 120, null]) {
      for (const minuto of [720, 180]) {
        const cuando = { modo: "indicada" as const, fecha: FECHA, minuto };
        const solicitud = { ...peticion(origen, { presupuesto: { pesos, modalidad: "total" }, maxMinutos }), cuando };
        escenarios.push({ lugares, contexto: crearContexto(solicitud, AHORA, referenciasUsables("produccion")) });
      }
    }
  }
}
await db.$client.close();

type Escenario = (typeof escenarios)[number];
function medir(nombre: string, unidad: (e: Escenario) => string) {
  const ms: number[] = [];
  let huella = "";
  for (let vuelta = 0; vuelta < 7; vuelta++) {
    const t = performance.now();
    const salida = escenarios.map(unidad);
    ms.push(performance.now() - t);
    huella = Bun.hash(salida.join("\n")).toString(16);
  }
  ms.sort((a, b) => a - b);
  console.log(`${nombre}: mediana ${ms[3]!.toFixed(0)} ms (${ms[0]!.toFixed(0)}–${ms[6]!.toFixed(0)}) · huella ${huella}`);
}

console.log(`${escenarios.length} escenarios, 7 vueltas`);
medir("filtro previo", ({ lugares, contexto }) => lugares.map((l) => Number(puedeEntrar(l, contexto, PARAMETROS))).join(""));
medir("evaluar cada lugar solo", ({ lugares, contexto }) => lugares.map((l) => evaluar({
  plantilla: { id: "uno", ranuras: [{ id: "r", obligatoria: true, subcategorias: [l.subcategoria!] }] },
  actividades: [{ ranura: "r", lugar: l }],
}, contexto).hallazgos.map((h) => h.codigo).join()).join(";"));
medir("generar tandas", ({ lugares, contexto }) => {
  const { planes, motivo, evaluaciones, descartes } = generarTanda({ plantillas: PLANTILLAS, lugares, contexto, semilla: "demo" });
  return JSON.stringify({ planes: planes.map((p) => p.evaluacion), motivo, evaluaciones, descartes: Object.entries(descartes).sort() });
});
