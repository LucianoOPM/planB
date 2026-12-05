// Normaliza DENUE, Overture, OSM y SIC por separado (sin fusionar ni deduplicar entre fuentes).
// Uso (desde la raíz): DUCKDB_BIN=<ruta a duckdb> bun scripts/normalizar/main.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { cargarMunicipios, escribirSalidas, INTERMEDIO, resumirEmitidos, SALIDA, type Registro } from "./comun";
import { normalizarDenue, normalizarOsm, normalizarOverture, normalizarSic, type Resultado } from "./fuentes";

const EJEMPLOS = ["9043161", "9f65cd5e-9d3f-4605-ba46-2f6a69e3b79d", "way/164610661", "Museo de la Cultura Huasteca"];
const TOTAL_ENTRADA: Record<string, string> = { denue: "filas_csv", overture: "total", osm: "elementos", sic: "registros_estatales" };

// 1. Intermedios con DuckDB (municipios en WGS84 y Overture en NDJSON).
mkdirSync(INTERMEDIO, { recursive: true });
const duckdb = process.env.DUCKDB_BIN ?? "duckdb";
const prep = Bun.spawnSync([duckdb, "-no-agent", "-c", ".read scripts/normalizar/preparar.sql"], { stderr: "pipe" });
if (prep.exitCode !== 0) throw new Error(`DuckDB falló (${duckdb}): ${prep.stderr.toString()}`);

// 2. Normalización por fuente.
const municipios = cargarMunicipios();
const resultados: Resultado[] = [normalizarDenue, normalizarOverture, normalizarOsm, normalizarSic]
  .map((normalizar) => normalizar(municipios, EJEMPLOS));

const resumenes = resultados.map((r) => {
  const total = r.entrada[TOTAL_ENTRADA[r.fuente]];
  const noEmitidos = Object.values(r.no_emitidos).reduce((a, b) => a + b, 0);
  const conciliacion = { entrada: total, emitidos: r.registros.length, no_emitidos: noEmitidos, cuadra: total === r.registros.length + noEmitidos };
  if (!conciliacion.cuadra) throw new Error(`${r.fuente}: la entrada no concilia ${JSON.stringify(conciliacion)}`);
  const sin_mapear_principales = Object.fromEntries(Object.entries(r.sin_mapear).sort((a, b) => b[1] - a[1]).slice(0, 25));
  const resumen = {
    fuente: r.fuente, edicion: r.edicion, crudos: r.crudos, entrada: r.entrada, no_emitidos: r.no_emitidos,
    conciliacion, ...resumirEmitidos(r.registros), sin_mapear_principales, diagnostico: r.diagnostico,
  };
  escribirSalidas(`${SALIDA}/${r.fuente}/${r.fuente}_${r.edicion}`, r.registros, resumen);
  return resumen;
});

// 3. Reporte legible.
const ESTADOS = ["recomendable", "contextual", "pendiente", "excluido"];
const tabla = (titulo: string, filas: Record<string, Record<string, number>>) => [
  `| ${titulo} | ${ESTADOS.join(" | ")} | total |`, `|---|${ESTADOS.map(() => "---:").join("|")}|---:|`,
  ...Object.entries(filas).map(([k, v]) => `| ${k} | ${ESTADOS.map((e) => v[e] ?? 0).join(" | ")} | ${Object.values(v).reduce((a, b) => a + b, 0)} |`),
].join("\n");
const pares = (o: Record<string, unknown>) => Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(" · ");
const ejemplosMotivo = (regs: Registro[], motivo: string, estado: string) =>
  regs.filter((x) => x.motivo_estado === motivo && x.estado_uso === estado).slice(0, 3).map((x) => `«${x.nombre ?? "(sin nombre)"}»`).join(", ");

const md: string[] = [
  "# Reporte de normalización",
  "",
  "Generado por `scripts/normalizar/main.ts`. Cada fuente se normaliza por separado; no hay fusión ni deduplicación entre proveedores. Detalle por fuente en `<fuente>/<fuente>_<edicion>.resumen.json`.",
  "",
  "## Totales",
  "",
  tabla("Fuente", Object.fromEntries(resumenes.map((r) => [r.fuente, r.por_estado]))),
];
for (const [k, r] of resumenes.entries()) {
  const regs = resultados[k].registros;
  md.push("", `## ${r.fuente} (${r.edicion})`, "",
    `- Conciliación: entrada ${r.conciliacion.entrada} = emitidos ${r.conciliacion.emitidos} + no emitidos ${r.conciliacion.no_emitidos} (${r.conciliacion.cuadra ? "cuadra" : "NO cuadra"}).`,
    `- Entrada: ${pares(r.entrada)}.`,
    `- No emitidos: ${pares(r.no_emitidos)}.`,
    "", tabla("Municipio (polígono INEGI)", r.por_municipio),
    "", tabla("Subcategoría", r.por_subcategoria),
    "", "| Estado:motivo | registros | ejemplos |", "|---|---:|---|",
    ...Object.entries(r.por_motivo).filter(([m]) => !m.endsWith(":subcategoria")).map(([m, n]) => {
      const [estado, motivo] = m.split(":");
      return `| ${m} | ${n} | ${ejemplosMotivo(regs, motivo, estado)} |`;
    }));
  for (const [nombre, valor] of Object.entries(r.diagnostico)) md.push("", `- ${nombre}: ${typeof valor === "object" ? pares(valor as Record<string, unknown>) : valor}`);
}
md.push("", "## Ejemplos antes y después", "");
for (const r of resultados) for (const [id, crudo] of Object.entries(r.antes)) {
  const despues = r.registros.find((x) => x.id === id);
  md.push(`### ${id}`, "", "Antes (crudo):", "", "```json", JSON.stringify(crudo, null, 1), "```", "",
    "Después (NDJSON):", "", "```json", JSON.stringify(despues, null, 1), "```", "");
}
writeFileSync(`${SALIDA}/REPORTE.md`, md.join("\n") + "\n", "utf8");

for (const r of resumenes) console.log(`${r.fuente}: ${pares(r.por_estado)} (emitidos ${r.emitidos}, no emitidos ${r.conciliacion.no_emitidos})`);
