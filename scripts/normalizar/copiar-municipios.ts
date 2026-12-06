// Copia versionada de los polígonos de la zona para la aplicación (src/features/plan/dominio/municipios.json), a partir de
// los intermedios de preparar.sql (Marco Geoestadístico del INEGI). Determinista; no modifica data/.
// Uso, desde la raíz: bun scripts/normalizar/copiar-municipios.ts
//
// Costa marítima: el borde exterior de la zona (las aristas que no comparte con ningún municipio de Tamaulipas) es una sola
// línea. Su vértice más oriental es la bocana del Pánuco: hacia el norte está el mar, hasta la unión con Aldama; hacia el
// otro lado, el río (límite con Veracruz). Cualquier forma distinta aborta en vez de adivinar.
import { huella, cargarMunicipios, INTERMEDIO, type Municipio } from "./comun";

const SALIDA = "src/features/plan/dominio/municipios.json";
const ALDAMA = "002";
const DECIMALES = 5; // ≈ 1 m

const zona = cargarMunicipios(`${INTERMEDIO}/municipios_4326.ndjson`);
const vecinos = cargarMunicipios(`${INTERMEDIO}/municipios_vecinos_4326.ndjson`);
const clave = (p: number[]) => `${p[0]},${p[1]}`;
const aristas = (ms: Municipio[]) => ms.flatMap((m) => m.poligonos.flatMap((p) => p.flatMap((anillo) =>
  anillo.slice(1).map((b, i) => ({ a: anillo[i]!, b, k: [clave(anillo[i]!), clave(b)].sort().join("|") })))));

const propias = aristas(zona);
const veces = new Map<string, number>();
for (const { k } of [...propias, ...aristas(vecinos)]) veces.set(k, (veces.get(k) ?? 0) + 1);
const contiguos = new Map<string, number[][]>();
for (const { a, b, k } of propias) {
  if (veces.get(k) !== 1) continue; // compartida: límite entre municipios
  contiguos.set(clave(a), [...(contiguos.get(clave(a)) ?? []), b]);
  contiguos.set(clave(b), [...(contiguos.get(clave(b)) ?? []), a]);
}
if ([...contiguos.values()].some((l) => l.length > 2)) throw new Error("el borde exterior de la zona se ramifica");

const bocana = [...contiguos.keys()].map((k) => k.split(",").map(Number)).reduce((m, p) => (p[0]! > m[0]! ? p : m));
const costa = [bocana, contiguos.get(clave(bocana))!.reduce((a, b) => (b[1]! > a[1]! ? b : a))];
for (;;) {
  const siguiente = contiguos.get(clave(costa.at(-1)!))!.find((p) => clave(p) !== clave(costa.at(-2)!));
  if (!siguiente) break;
  costa.push(siguiente);
}
const fin = clave(costa.at(-1)!);
const aldama = vecinos.find((m) => m.cve === ALDAMA);
if (!aldama?.poligonos.some((p) => p.some((anillo) => anillo.some((q) => clave(q) === fin))))
  throw new Error(`la costa no termina en el límite con Aldama (termina en ${fin})`);

const redondear = (p: number[]) => p.map((n) => Number(n.toFixed(DECIMALES)));
await Bun.write(SALIDA, JSON.stringify({
  origen: "INEGI, Marco Geoestadístico 2026 (estado 28). Transformado: EPSG:4326 y coordenadas a 5 decimales; la costa se deriva de los límites. Generado por scripts/normalizar/copiar-municipios.ts.",
  entradas: ["municipios_4326.ndjson", "municipios_vecinos_4326.ndjson"].map((f) => ({ archivo: f, sha256: huella(`${INTERMEDIO}/${f}`).sha256 })),
  municipios: zona.map((m) => ({ cve: m.cve, nombre: m.nombre, poligonos: m.poligonos.map((p) => p.map((anillo) => anillo.map(redondear))) })),
  costa: costa.map(redondear),
}) + "\n");
console.log(`${SALIDA}: ${zona.length} municipios, costa de ${costa.length} vértices, ${Bun.file(SALIDA).size} bytes`);
