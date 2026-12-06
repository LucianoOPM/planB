// Normaliza el enriquecimiento disponible localmente (horarios de All The Places y OSM; horarios y precios del SIC) y
// lo asocia a registros de origen del catálogo actual. Escribe data/enrichment/ (no versionado); NO toca PostgreSQL ni el
// catálogo: el importador es otra etapa. Idempotente: sin marcas de tiempo, y la fecha de comprobación de cada dato es la
// de su descarga real (OBTENIDO.json de cada carpeta de entrada, o la de consulta de OSM), nunca la de esta ejecución.
//
// Uso: bun scripts/enriquecer/main.ts [--atp=<carpeta>] [--sic=<carpeta>] [--salida=<carpeta>]
// Por omisión lee las descargas de la investigación en research/samples/enriquecimiento/cache/{atp,sic}.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { validarSemana } from "../../src/db/semana";
import { UMBRALES } from "./coincidencia";
import { GIROS_ATP, normalizarAtp, normalizarOsm, normalizarSic, type Descarte, type Obtenido, type LugarPrincipal } from "./fuentes";

const arg = (n: string, def: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? def;
const CACHE = "research/samples/enriquecimiento/cache";
const DIR_ATP = arg("atp", `${CACHE}/atp`), DIR_SIC = arg("sic", `${CACHE}/sic`), SALIDA = arg("salida", "data/enrichment");
const ndjson = (xs: object[]) => xs.map((x) => JSON.stringify(x)).join("\n") + (xs.length ? "\n" : "");
const leerNdjson = (ruta: string) => readFileSync(ruta, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));

function obtenido(dir: string): Obtenido {
  const ruta = join(dir, "OBTENIDO.json");
  if (!existsSync(ruta)) throw new Error(`${ruta}: falta. Se genera con «bun run enriquecer:obtenido» a partir del registro de la descarga; sin ella no se sabe cuándo se comprobó el dato.`);
  const o = JSON.parse(readFileSync(ruta, "utf8"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.fecha)) throw new Error(`${ruta}: «fecha» inválida`);
  return o;
}

// ---------- Catálogo actual ----------
const lugares = leerNdjson("data/consolidated/lugares.ndjson");
const osmLugares = leerNdjson("data/consolidated/osm/lugares_osm.ndjson");
if (!lugares.length || !osmLugares.length) throw new Error("data/consolidated/ vacío: ejecutar scripts/consolidar/main.ts");
const catalogo: LugarPrincipal[] = lugares.map((l) => ({
  id: l.id, nombre: l.nombre, subcategoria: l.subcategoria, lat: l.lat, lon: l.lon, telefonos: l.telefonos, direccion: l.direccion,
  ancla: l.ancla, estado_uso: l.estado_uso, registros: l.registros_origen.map((r: any) => r.id),
}));
const registroALugar = new Map(catalogo.flatMap((l) => l.registros.map((r) => [r, l] as const)));
const osmPorRegistro = new Map(osmLugares.map((l) => [l.registros_origen[0].id as string, { id: l.id as string, nombre: l.nombre as string | null }]));

// ---------- Entradas ----------
const oAtp = obtenido(DIR_ATP), oSic = obtenido(DIR_SIC);
const spidersPresentes: Record<string, any[]> = {}, spidersAusentes: string[] = [];
for (const spider of Object.keys(GIROS_ATP)) {
  const ruta = join(DIR_ATP, `${spider}.geojson`);
  if (existsSync(ruta)) spidersPresentes[spider] = JSON.parse(readFileSync(ruta, "utf8")).features ?? []; else spidersAusentes.push(spider);
}
const registrosSic = new Map([...registroALugar].filter(([r]) => r.startsWith("sic:")));
const fichas = new Map<string, string>();
for (const r of registrosSic.keys()) { const [, tabla, id] = r.split(":"); const ruta = join(DIR_SIC, `${tabla}_${id}.html`); if (existsSync(ruta)) fichas.set(r, readFileSync(ruta, "utf8")); }
const archivoOsm = readdirSync("data/normalized/osm").filter((f) => /^osm_.*\.ndjson$/.test(f)).sort().at(-1)!;
const registrosOsm = leerNdjson(join("data/normalized/osm", archivoOsm));

// ---------- Normalización ----------
const atp = normalizarAtp(spidersPresentes, oAtp, catalogo);
const sic = normalizarSic(fichas, registrosSic, oSic);
const osm = normalizarOsm(registrosOsm, osmPorRegistro);

const clave = (f: { source_id: string; source_ref: string }) => `${f.source_id}|${f.source_ref}`;
const horarios = [...atp.filas, ...sic.horarios, ...osm.filas].sort((a, b) => clave(a).localeCompare(clave(b)));
const precios = [...sic.precios].sort((a, b) => (clave(a) + a.condition).localeCompare(clave(b) + b.condition));
const descartes: Descarte[] = [...atp.descartes, ...sic.descartes, ...osm.descartes].sort((a, b) => `${a.fuente}|${a.motivo}|${a.ref}`.localeCompare(`${b.fuente}|${b.motivo}|${b.ref}`));

// Validación final antes de escribir: contrato de la semana, destino existente y observaciones únicas.
const vistos = new Set<string>();
for (const h of horarios) {
  validarSemana(h.week);
  const destino = h.place_record_id ? registroALugar.has(h.place_record_id) : osmPorRegistro.has(h.osm_record_id!);
  if (!destino || (h.place_record_id == null) === (h.osm_record_id == null)) throw new Error(`${clave(h)}: destino inválido`);
  if (vistos.has(clave(h))) throw new Error(`${clave(h)}: observación repetida`);
  vistos.add(clave(h));
}
const vistosP = new Set<string>();
for (const p of precios) {
  const k = `${clave(p)}|${p.unit}|${p.condition}`;
  if (!registroALugar.has(p.place_record_id) || vistosP.has(k) || p.min_cents < 0 || !Number.isInteger(p.min_cents)) throw new Error(`${k}: precio inválido`);
  vistosP.add(k);
}

// ---------- Cobertura y reporte ----------
const lugarDe = (r: { place_record_id: string | null; osm_record_id?: string | null }) => r.place_record_id ? registroALugar.get(r.place_record_id)!.id : osmPorRegistro.get(r.osm_record_id!)!.id;
const conHorario = new Set(horarios.map(lugarDe)), conPrecio = new Set(precios.map(lugarDe));
const porFuente = (xs: { source_id: string }[]) => xs.reduce<Record<string, number>>((a, x) => ((a[x.source_id] = (a[x.source_id] ?? 0) + 1), a), {});
const motivos = (fuente: string) => descartes.filter((d) => d.fuente === fuente).reduce<Record<string, number>>((a, d) => ((a[d.motivo.split(":")[0]!] = (a[d.motivo.split(":")[0]!] ?? 0) + 1), a), {});
const recomendables = catalogo.filter((l) => l.estado_uso === "recomendable");
const cobertura = (ids: Set<string>) => ({ lugares: ids.size, recomendables: recomendables.filter((l) => ids.has(l.id)).length });
const pct = (n: number, d: number) => `${((100 * n) / d).toFixed(2)} %`;
const categoriaDe = new Map(lugares.map((l) => [l.id as string, l.categoria as string | null]));
const porCategoria = Object.fromEntries([...new Set(recomendables.map((l) => categoriaDe.get(l.id) ?? "sin_categoria"))].sort().map((c) => {
  const lugaresC = recomendables.filter((l) => (categoriaDe.get(l.id) ?? "sin_categoria") === c);
  return [c, { recomendables: lugaresC.length, con_horario: lugaresC.filter((l) => conHorario.has(l.id)).length, con_precio: lugaresC.filter((l) => conPrecio.has(l.id)).length }];
}));
const cuentaAtp = (e: string) => atp.evaluadas.filter((x) => x.resultado.estado === e).length;
const reglas = atp.evaluadas.reduce<Record<string, number>>((a, x) => (x.resultado.estado === "confiable" ? ((a[x.resultado.regla] = (a[x.resultado.regla] ?? 0) + 1), a) : a), {});

const resumen = {
  entradas: {
    atp: { carpeta: DIR_ATP, corrida: oAtp.corrida, obtenido: oAtp.fecha, spiders_de_giro_leidos: Object.keys(spidersPresentes).length, spiders_ausentes: spidersAusentes, ...atp.conteo },
    sic: { carpeta: DIR_SIC, obtenido: oSic.fecha, ...sic.conteo },
    osm: { archivo: `data/normalized/osm/${archivoOsm}`, registros: registrosOsm.length, con_horario: registrosOsm.filter((r) => r.horario_fuente).length },
  },
  parametros_coincidencia: UMBRALES,
  atp_evaluacion: { evaluadas: atp.evaluadas.length, confiables: cuentaAtp("confiable"), ambiguas: cuentaAtp("ambigua"), sin_coincidencia: cuentaAtp("sin_coincidencia"), confiables_por_regla: reglas },
  salida: { opening_hours: horarios.length, opening_hours_por_fuente: porFuente(horarios), prices: precios.length, prices_por_fuente: porFuente(precios), events: 0, descartes: descartes.length },
  descartes_por_fuente_y_motivo: { alltheplaces: motivos("alltheplaces"), sic: motivos("sic"), osm: motivos("osm") },
  cobertura: {
    catalogo: { lugares: catalogo.length, recomendables: recomendables.length },
    con_horario: { ...cobertura(conHorario), pct_de_recomendables: pct(cobertura(conHorario).recomendables, recomendables.length) },
    con_precio_especifico: { ...cobertura(conPrecio), pct_de_recomendables: pct(cobertura(conPrecio).recomendables, recomendables.length) },
    recomendables_por_categoria: porCategoria,
  },
  referencias_economicas: "sin entradas (evidencia insuficiente); ver src/config/referencias-economicas.ts",
};

mkdirSync(SALIDA, { recursive: true });
writeFileSync(join(SALIDA, "opening_hours.ndjson"), ndjson(horarios));
writeFileSync(join(SALIDA, "prices.ndjson"), ndjson(precios));
writeFileSync(join(SALIDA, "descartes.ndjson"), ndjson(descartes));
writeFileSync(join(SALIDA, "resumen.json"), JSON.stringify(resumen, null, 2) + "\n");

const fila = (xs: (string | number | null)[]) => `| ${xs.map((x) => String(x ?? "—").replace(/\|/g, "/")).join(" | ")} |`;
const evidencia = (c: any) => `${c.lugar.nombre} [${c.lugar.subcategoria}] ${c.evidencia.distancia_m} m · s=${c.evidencia.similitud} · tel ${c.evidencia.telefono} · dir ${c.evidencia.direccion}${c.contradicho ? " · CONTRADICHO" : ""}${c.regla ? ` · ${c.regla}` : ""}`;
const lineas = [
  "# Normalización del enriquecimiento", "",
  "Generado por `scripts/enriquecer/main.ts`. No modifica el catálogo ni PostgreSQL. Cada fila de `opening_hours.ndjson` y `prices.ndjson` usa las columnas de su tabla (`src/db/schema.ts`) más `contexto` (solo para revisión).", "",
  "## Resumen", "", "```json", JSON.stringify({ entradas: resumen.entradas, atp_evaluacion: resumen.atp_evaluacion, salida: resumen.salida, descartes_por_fuente_y_motivo: resumen.descartes_por_fuente_y_motivo }, null, 2), "```", "",
  "## Cobertura", "", fila(["Dato", "Lugares", "Recomendables", "% de recomendables"]), fila(["---", "---:", "---:", "---:"]),
  fila(["Horario", resumen.cobertura.con_horario.lugares, resumen.cobertura.con_horario.recomendables, resumen.cobertura.con_horario.pct_de_recomendables]),
  fila(["Precio específico", resumen.cobertura.con_precio_especifico.lugares, resumen.cobertura.con_precio_especifico.recomendables, resumen.cobertura.con_precio_especifico.pct_de_recomendables]), "",
  fila(["Categoría", "Recomendables", "Con horario", "Con precio"]), fila(["---", "---:", "---:", "---:"]),
  ...Object.entries(porCategoria).map(([c, v]) => fila([c, v.recomendables, v.con_horario, v.con_precio])), "",
  "## All The Places: evaluación de cada sucursal con horario", "", `Parámetros: ${JSON.stringify(UMBRALES)}`, "",
  fila(["Sucursal", "Resultado", "Mejor candidato / lugar asociado"]), fila(["---", "---", "---"]),
  ...atp.evaluadas.map((e) => {
    const r = e.resultado;
    if (r.estado === "confiable") return fila([`${e.id} ${e.nombre} · ${e.direccion ?? ""}`.slice(0, 110), `**confiable** (${r.regla})`, evidencia({ lugar: r.lugar, evidencia: r.evidencia, regla: null, contradicho: false })]);
    return fila([`${e.id} ${e.nombre} · ${e.direccion ?? ""}`.slice(0, 110), `${r.estado}: ${r.motivo}`, r.candidatos.slice(0, 2).map(evidencia).join(" ‖ ") || "sin candidatos"]);
  }), "",
  "## Descartes", "", fila(["Fuente", "Motivo", "Cantidad"]), fila(["---", "---", "---:"]),
  ...Object.entries(resumen.descartes_por_fuente_y_motivo).flatMap(([f, m]) => Object.entries(m).map(([motivo, n]) => fila([f, motivo, n]))), "",
];
writeFileSync(join(SALIDA, "REPORTE.md"), lineas.join("\n") + "\n");
console.log(JSON.stringify(resumen, null, 2));
