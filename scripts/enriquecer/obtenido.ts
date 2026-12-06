// Escribe OBTENIDO.json en las cachés de la investigación (ATP y SIC) a partir de lo que la propia descarga registró:
// `fecha_obtencion` de cada fila de atp_zona.ndjson y sic_fichas.ndjson, y la corrida de ATP en su URL. No inventa fechas:
// si las filas no coinciden en una sola fecha, o falta el registro, falla. Reproduce los sidecars que lee main.ts.
//
// Uso: bun scripts/enriquecer/obtenido.ts [--raiz=research/samples/enriquecimiento]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = process.argv.find((a) => a.startsWith("--raiz="))?.slice(7) ?? "research/samples/enriquecimiento";
const leer = (ruta: string) => {
  if (!existsSync(ruta)) throw new Error(`${ruta}: falta; sin el registro de la descarga no se puede declarar su fecha.`);
  return readFileSync(ruta, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as { fecha_obtencion?: string; url?: string });
};
const unica = (filas: { fecha_obtencion?: string }[], ruta: string) => {
  const fechas = new Set(filas.map((f) => f.fecha_obtencion));
  const [fecha] = [...fechas];
  if (fechas.size !== 1 || !fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new Error(`${ruta}: la fecha de obtención no es única o no es válida (${[...fechas].join(", ")})`);
  return fecha;
};

const rutaAtp = join(RAIZ, "atp/atp_zona.ndjson"), atp = leer(rutaAtp);
const corridas = new Set(atp.map((f) => /\/runs\/([\d-]+)\//.exec(f.url ?? "")?.[1]));
const [corrida] = [...corridas];
if (corridas.size !== 1 || !corrida) throw new Error(`${rutaAtp}: la corrida de All The Places no es única o no se reconoce`);
const rutaSic = join(RAIZ, "sic/sic_fichas.ndjson");

const sidecars = [
  { dir: join(RAIZ, "cache/atp"), datos: { fecha: unica(atp, rutaAtp), corrida, fuente: "alltheplaces" } },
  { dir: join(RAIZ, "cache/sic"), datos: { fecha: unica(leer(rutaSic), rutaSic), fuente: "sic" } },
];
for (const { dir, datos } of sidecars) {
  if (!existsSync(dir)) throw new Error(`${dir}: la caché no existe`);
  writeFileSync(join(dir, "OBTENIDO.json"), JSON.stringify({ ...datos, nota: "Generado por scripts/enriquecer/obtenido.ts desde el registro de la descarga (fecha_obtencion). Reprocesar la caché no renueva esta fecha; si se descarga de nuevo, volver a generar tras repetir la investigación." }, null, 2) + "\n");
  console.log(`${join(dir, "OBTENIDO.json")}: ${JSON.stringify(datos)}`);
}
