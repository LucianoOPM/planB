// Detección de coincidencias entre registros normalizados (no fusiona ni modifica data/normalized/).
// Uso (desde la raíz): bun scripts/deduplicar/main.ts
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  claveNombre, clasificar, compararDireccion, distanciaM, identificadores, relacionCategoria, similitudNombre,
  type Evidencia, type Nivel, type Rec,
} from "./comparar";

const ENTRADA = "data/normalized", SALIDA = "data/deduplication";
const FUENTES = ["denue", "overture", "sic", "osm"];
// OSM solo se compara consigo mismo (capa horizontal ODbL).
const AMBITOS = ["denue|denue", "overture|overture", "sic|sic", "osm|osm", "denue|overture", "denue|sic", "overture|sic"];
const ambito = (a: string, b: string) => AMBITOS.find((x) => x === `${a}|${b}` || x === `${b}|${a}`) ?? null;
const CELDA = 0.0025; // grados: la vecindad 3×3 cubre al menos 250 m en la zona
const MAX_POR_IDENTIFICADOR = 20; // claves con más registros son de cadena o centralita: no generan candidatos

// ---------- Entrada ----------

const crudos: { ruta: string; sha256: string }[] = [];
const recs: Rec[] = [];
for (const f of FUENTES) {
  const archivo = readdirSync(`${ENTRADA}/${f}`).find((x) => x.endsWith(".ndjson"))!;
  const ruta = `${ENTRADA}/${f}/${archivo}`, datos = readFileSync(ruta);
  crudos.push({ ruta, sha256: createHash("sha256").update(datos).digest("hex") });
  for (const l of datos.toString("utf8").split("\n")) if (l.trim()) recs.push(JSON.parse(l));
}
recs.sort((a, b) => (a.id < b.id ? -1 : 1));

const ids = recs.map(identificadores);
const conteoId: Record<string, Record<string, number>> = {};
recs.forEach((r, i) => ids[i].forEach((k) => { (conteoId[k] ??= {})[r.fuente] = ((conteoId[k] ??= {})[r.fuente] ?? 0) + 1; }));
const alcance = (k: string) => {
  const c = Object.values(conteoId[k]);
  return Math.max(...c) <= 2 && c.reduce((a, b) => a + b, 0) <= 4 ? "especifico" : "compartido";
};
const claves = recs.map((r) => claveNombre(r.nombre));
const conteoNombre: Record<string, number> = {};
recs.forEach((r, i) => { if (claves[i]) conteoNombre[`${r.fuente}|${claves[i]}`] = (conteoNombre[`${r.fuente}|${claves[i]}`] ?? 0) + 1; });
const esCadena = (i: number) => !!recs[i].extra?.brand || (claves[i] !== "" && conteoNombre[`${recs[i].fuente}|${claves[i]}`] >= 3);

// ---------- Candidatos: proximidad (rejilla) e identificadores comerciales ----------

const candidatos = new Set<string>();
const agregar = (i: number, j: number) => {
  if (i === j || !ambito(recs[i].fuente, recs[j].fuente)) return;
  candidatos.add(i < j ? `${i}-${j}` : `${j}-${i}`);
};
const rejilla = new Map<string, number[]>();
recs.forEach((r, i) => {
  if (r.lat === null || r.lon === null) return;
  const k = `${Math.floor(r.lat / CELDA)}:${Math.floor(r.lon / CELDA)}`;
  (rejilla.get(k) ?? rejilla.set(k, []).get(k)!).push(i);
});
for (const [k, lista] of rejilla) {
  const [y, x] = k.split(":").map(Number);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const vecinos = rejilla.get(`${y + dy}:${x + dx}`);
    if (vecinos) for (const i of lista) for (const j of vecinos) if (i < j) agregar(i, j);
  }
}
const porId = new Map<string, number[]>();
ids.forEach((ks, i) => ks.forEach((k) => (porId.get(k) ?? porId.set(k, []).get(k)!).push(i)));
let clavesOmitidas = 0;
for (const lista of porId.values()) {
  if (lista.length > MAX_POR_IDENTIFICADOR) { clavesOmitidas++; continue; }
  for (const i of lista) for (const j of lista) if (i < j) agregar(i, j);
}

// ---------- Evaluación de pares ----------

type Par = {
  id: string; ambito: string; id_a: string; id_b: string; fuente_a: string; fuente_b: string;
  nombre_a: string | null; nombre_b: string | null; nivel: Nivel; distancia_m: number | null;
  evidencias: Evidencia; motivos: string[];
  subcategoria_a: string | null; subcategoria_b: string | null; estado_uso_a: string; estado_uso_b: string;
};
const pares: Par[] = [];
const indicePar = new Map<string, Par>();
for (const c of candidatos) {
  const [i, j] = c.split("-").map(Number), a = recs[i], b = recs[j];
  const d = a.lat !== null && b.lat !== null ? Math.round(distanciaM(a as any, b as any)) : null;
  const compartidos = ids[i].filter((k) => ids[j].includes(k));
  const e: Evidencia = {
    nombre: similitudNombre(a.nombre, b.nombre, a.nombre_generico, b.nombre_generico),
    distancia_m: d,
    identificadores: compartidos.map((k) => ({ clave: k, alcance: alcance(k) })),
    direccion: compararDireccion(a.direccion, b.direccion),
    municipio: !a.municipio_cve || !b.municipio_cve ? "sin_dato" : a.municipio_cve === b.municipio_cve ? "igual" : "distinto",
    categoria: relacionCategoria(a, b),
    cadena: esCadena(i) || esCadena(j),
    centro_comercial: a.extra?.NOM_CENCOM ?? b.extra?.NOM_CENCOM ?? null,
    misma_fuente: a.fuente === b.fuente,
    excluidos: [a, b].filter((x) => x.estado_uso === "excluido").length,
  };
  const r = clasificar(e);
  if (!r) continue;
  const p: Par = {
    id: `${a.id}|${b.id}`, ambito: ambito(a.fuente, b.fuente)!, id_a: a.id, id_b: b.id, fuente_a: a.fuente, fuente_b: b.fuente,
    nombre_a: a.nombre, nombre_b: b.nombre, nivel: r.nivel, distancia_m: d, evidencias: e, motivos: r.motivos,
    subcategoria_a: a.categoria ? `${a.categoria}/${a.subcategoria}` : null, subcategoria_b: b.categoria ? `${b.categoria}/${b.subcategoria}` : null,
    estado_uso_a: a.estado_uso, estado_uso_b: b.estado_uso,
  };
  pares.push(p);
  indicePar.set(`${a.id}|${b.id}`, p);
}
pares.sort((x, y) => (x.id < y.id ? -1 : 1));

// Un registro con varias coincidencias alta/probable en la misma otra fuente: se marca para revisión (no se degrada).
const fuertes = (p: Par) => p.nivel === "alta" || p.nivel === "probable";
const porRegistroFuente = new Map<string, Par[]>();
for (const p of pares.filter(fuertes)) {
  (porRegistroFuente.get(`${p.id_a}>${p.fuente_b}`) ?? porRegistroFuente.set(`${p.id_a}>${p.fuente_b}`, []).get(`${p.id_a}>${p.fuente_b}`)!).push(p);
  (porRegistroFuente.get(`${p.id_b}>${p.fuente_a}`) ?? porRegistroFuente.set(`${p.id_b}>${p.fuente_a}`, []).get(`${p.id_b}>${p.fuente_a}`)!).push(p);
}
for (const [k, lista] of porRegistroFuente) if (lista.length > 1) {
  const motivo = `multiples_candidatos_${k.split(">")[1]}`;
  for (const p of lista) if (!p.motivos.includes(motivo)) p.motivos.push(motivo);
}

// ---------- Grupos (sin fusión transitiva cuando hay contradicciones) ----------

const porId2 = new Map(recs.map((r) => [r.id, r]));
const vinculados = (a: string, b: string, niveles: Nivel[]) => {
  const p = indicePar.get(a < b ? `${a}|${b}` : `${b}|${a}`);
  return !!p && niveles.includes(p.nivel);
};
function agrupar(niveles: Nivel[]) {
  const padre = new Map<string, string>();
  const raiz = (x: string): string => { const p = padre.get(x) ?? x; if (p === x) return x; const r = raiz(p); padre.set(x, r); return r; };
  for (const p of pares) if (niveles.includes(p.nivel)) {
    const ra = raiz(p.id_a), rb = raiz(p.id_b);
    if (ra !== rb) padre.set(ra < rb ? rb : ra, ra < rb ? ra : rb);
  }
  const grupos = new Map<string, string[]>();
  for (const id of new Set(pares.filter((p) => niveles.includes(p.nivel)).flatMap((p) => [p.id_a, p.id_b])))
    (grupos.get(raiz(id)) ?? grupos.set(raiz(id), []).get(raiz(id))!).push(id);
  return [...grupos.values()].map((m) => {
    m.sort();
    const contradicciones = new Set<string>();
    for (let x = 0; x < m.length; x++) for (let y = x + 1; y < m.length; y++) {
      const a = porId2.get(m[x])!, b = porId2.get(m[y])!;
      if (a.fuente === b.fuente && !vinculados(a.id, b.id, niveles)) contradicciones.add(`dos_registros_${a.fuente}_sin_vinculo_directo`);
      if (relacionCategoria(a, b) === "incompatible") contradicciones.add("categorias_incompatibles");
    }
    return { miembros: m, contradicciones: [...contradicciones] };
  }).sort((a, b) => (a.miembros[0] < b.miembros[0] ? -1 : 1));
}
const gruposAP = agrupar(["alta", "probable"]);
const gruposA = agrupar(["alta"]);

/** Lugares únicos estimados. Grupos contradictorios: sin fusionar (cota alta) o el máximo por fuente (cota baja). */
function estimar(grupos: ReturnType<typeof agrupar>, fuentes: string[], conservador: boolean, sinExcluidos: boolean) {
  const cuenta = (r: Rec) => fuentes.includes(r.fuente) && (!sinExcluidos || r.estado_uso !== "excluido");
  const enGrupo = new Set<string>();
  let total = 0;
  for (const g of grupos) {
    const m = g.miembros.map((id) => porId2.get(id)!).filter((r) => fuentes.includes(r.fuente));
    m.forEach((r) => enGrupo.add(r.id));
    const validos = m.filter(cuenta);
    if (!validos.length) continue;
    if (!g.contradicciones.length) total += 1;
    else if (conservador) total += validos.length;
    else total += Math.max(...Object.values(validos.reduce<Record<string, number>>((o, r) => ((o[r.fuente] = (o[r.fuente] ?? 0) + 1), o), {})));
  }
  return total + recs.filter((r) => cuenta(r) && !enGrupo.has(r.id)).length;
}
const universo = (fuentes: string[], sinExcluidos: boolean) => recs.filter((r) => fuentes.includes(r.fuente) && (!sinExcluidos || r.estado_uso !== "excluido")).length;
const estimaciones = Object.fromEntries(([["denue_overture_sic", ["denue", "overture", "sic"]], ["osm", ["osm"]]] as [string, string[]][]).map(([nombre, fs]) => [nombre, {
  registros: universo(fs as string[], false), registros_sin_excluidos: universo(fs as string[], true),
  lugares_unicos_sin_excluidos: {
    minimo_alta_y_probable: estimar(gruposAP, fs as string[], false, true),
    maximo_solo_alta: estimar(gruposA, fs as string[], true, true),
  },
}]));

// ---------- Salidas ----------

mkdirSync(SALIDA, { recursive: true });
const csv = (filas: unknown[][]) => "﻿" + filas.map((f) => f.map((v) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}).join(",")).join("\r\n") + "\r\n";

writeFileSync(`${SALIDA}/coincidencias.ndjson`, pares.map((p) => JSON.stringify(p)).join("\n") + "\n");
writeFileSync(`${SALIDA}/coincidencias.csv`, csv([
  ["id_a", "id_b", "ambito", "nivel", "distancia_m", "nombre_a", "nombre_b", "similitud_nombre", "metodo_nombre", "palabras_comunes",
    "identificadores", "direccion", "municipio", "categoria", "subcategoria_a", "subcategoria_b", "estado_uso_a", "estado_uso_b",
    "cadena", "centro_comercial", "motivos"],
  ...pares.map((p) => [p.id_a, p.id_b, p.ambito, p.nivel, p.distancia_m, p.nombre_a, p.nombre_b, p.evidencias.nombre.similitud,
    p.evidencias.nombre.metodo, p.evidencias.nombre.comunes.join(" "),
    p.evidencias.identificadores.map((x) => `${x.clave} (${x.alcance})`).join(" | "), p.evidencias.direccion, p.evidencias.municipio,
    p.evidencias.categoria, p.subcategoria_a, p.subcategoria_b, p.estado_uso_a, p.estado_uso_b, p.evidencias.cadena,
    p.evidencias.centro_comercial, p.motivos.join(" | ")]),
]));
const gruposSalida = gruposAP.map((g, k) => ({
  grupo: `g${String(k + 1).padStart(5, "0")}`,
  miembros: g.miembros.map((id) => ({ id, fuente: porId2.get(id)!.fuente, nombre: porId2.get(id)!.nombre })),
  fuentes: [...new Set(g.miembros.map((id) => porId2.get(id)!.fuente))].sort(),
  consistente: !g.contradicciones.length,
  contradicciones: g.contradicciones,
  pares: pares.filter((p) => fuertes(p) && g.miembros.includes(p.id_a)).map((p) => ({ id_a: p.id_a, id_b: p.id_b, nivel: p.nivel })),
}));
writeFileSync(`${SALIDA}/grupos.ndjson`, gruposSalida.map((g) => JSON.stringify(g)).join("\n") + "\n");
writeFileSync(`${SALIDA}/grupos.csv`, csv([
  ["grupo", "n_miembros", "fuentes", "consistente", "contradicciones", "miembros"],
  ...gruposSalida.map((g) => [g.grupo, g.miembros.length, g.fuentes.join(" | "), g.consistente, g.contradicciones.join(" | "),
    g.miembros.map((m) => `${m.id} «${m.nombre ?? ""}»`).join(" | ")]),
]));

const contar = <T>(xs: T[], f: (x: T) => string) => xs.reduce<Record<string, number>>((o, x) => ((o[f(x)] = (o[f(x)] ?? 0) + 1), o), {});
const conPar = new Set(pares.flatMap((p) => [p.id_a, p.id_b]));
const resumen = {
  entrada: crudos,
  candidatos_evaluados: candidatos.size,
  claves_identificador_omitidas_por_frecuencia: clavesOmitidas,
  pares_por_ambito_y_nivel: Object.fromEntries(AMBITOS.map((a) => [a, contar(pares.filter((p) => p.ambito === a), (p) => p.nivel)])),
  motivos: contar(pares.flatMap((p) => p.motivos.map((m) => `${p.nivel}:${m.replace(/_(denue|overture|sic|osm)$/, "")}`)), (m) => m),
  registros_sin_coincidencia: contar(recs.filter((r) => !conPar.has(r.id)), (r) => r.fuente),
  grupos_alta_y_probable: { total: gruposAP.length, consistentes: gruposAP.filter((g) => !g.contradicciones.length).length,
    contradictorios: gruposAP.filter((g) => g.contradicciones.length).length,
    por_tamano: contar(gruposAP, (g) => String(g.miembros.length)) },
  estimacion_preliminar: estimaciones,
};
writeFileSync(`${SALIDA}/resumen.json`, JSON.stringify(resumen, null, 2) + "\n");

// Reporte legible: conteos y ejemplos deterministas (orden por id) de cada ámbito y nivel.
const NIVELES: Nivel[] = ["alta", "probable", "ambigua"];
const linea = (p: Par) => `| ${p.nombre_a ?? "(sin nombre)"} | ${p.nombre_b ?? "(sin nombre)"} | ${p.distancia_m ?? "—"} | ${p.evidencias.nombre.similitud} | ` +
  `${p.evidencias.identificadores.map((x) => x.alcance).join(", ") || "—"} | ${p.evidencias.direccion} | ${p.motivos.join(", ") || "—"} |`;
const md = [
  "# Detección de coincidencias",
  "",
  "Generado por `scripts/deduplicar/main.ts` a partir de `data/normalized/`. No fusiona ni modifica registros. OSM solo se compara consigo mismo.",
  "",
  "## Pares por ámbito y nivel",
  "",
  "| Ámbito | alta | probable | ambigua |", "|---|---:|---:|---:|",
  ...AMBITOS.map((a) => `| ${a} | ${NIVELES.map((n) => resumen.pares_por_ambito_y_nivel[a][n] ?? 0).join(" | ")} |`),
  "",
  `Candidatos evaluados: ${candidatos.size}. Registros sin ningún par: ${Object.entries(resumen.registros_sin_coincidencia).map(([k, v]) => `${k} ${v}`).join(", ")}.`,
  "",
  "## Grupos (alta y probable)",
  "",
  `${resumen.grupos_alta_y_probable.total} grupos: ${resumen.grupos_alta_y_probable.consistentes} consistentes y ${resumen.grupos_alta_y_probable.contradictorios} con contradicciones (no se fusionan). Tamaños: ${Object.entries(resumen.grupos_alta_y_probable.por_tamano).map(([k, v]) => `${k}: ${v}`).join(", ")}.`,
  "",
  "## Estimación preliminar de lugares únicos (sin excluidos)",
  "",
  "No es un conteo definitivo: depende de los umbrales y de la revisión de los casos probables y ambiguos.",
  "",
  "| Universo | registros | mínimo (alta + probable) | máximo (solo alta) |", "|---|---:|---:|---:|",
  ...Object.entries(estimaciones).map(([k, v]) => `| ${k} | ${v.registros_sin_excluidos} | ${v.lugares_unicos_sin_excluidos.minimo_alta_y_probable} | ${v.lugares_unicos_sin_excluidos.maximo_solo_alta} |`),
  "",
  "## Motivos (un par puede tener varios)",
  "",
  "| nivel:motivo | pares |", "|---|---:|",
  ...Object.entries(resumen.motivos).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `| ${k} | ${v} |`),
  "",
  "## Ejemplos por ámbito y nivel",
];
for (const a of AMBITOS) for (const n of NIVELES) {
  const lista = pares.filter((p) => p.ambito === a && p.nivel === n);
  if (!lista.length) continue;
  const paso = Math.max(1, Math.floor(lista.length / 6));
  md.push("", `### ${a} · ${n} (${lista.length})`, "", "| nombre A | nombre B | m | nombre | identificador | dirección | motivos |", "|---|---|---:|---:|---|---|---|",
    ...lista.filter((_, i) => i % paso === 0).slice(0, 6).map(linea));
}
writeFileSync(`${SALIDA}/REPORTE.md`, md.join("\n") + "\n");
console.log(JSON.stringify({ pares: resumen.pares_por_ambito_y_nivel, grupos: resumen.grupos_alta_y_probable, estimacion: estimaciones }));
