// Consolidación del catálogo: fusiona solo coincidencias altas sin contradicciones (DENUE, Overture, SIC)
// y deja OSM como catálogo independiente (ODbL). Lee data/normalized/ y data/deduplication/; escribe data/consolidated/.
// No modifica la entrada. Uso: bun scripts/consolidar/main.ts
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import {
  contradiccionesGrupo, estadoLugar, idLugar, licenciaCompatible, licenciasRegistro, motivoNoConsolidable, seleccionar,
  aplicarExcepcion, problemasFusion, type Excepcion, type Fusion, type Par, type Registro,
} from "./reglas";
import { EXCEPCIONES, FUSIONES } from "./excepciones";
import { distanciaM, relacionCategoria, similitudNombre } from "../deduplicar/comparar";

const NORMALIZADO = "data/normalized", COINCIDENCIAS = "data/deduplication/coincidencias.ndjson", SALIDA = "data/consolidated";
const FUSIONABLES = ["denue", "overture", "sic"];

// ---------- Entrada ----------

const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const rutas = [...["denue", "overture", "sic", "osm"].map((f) => {
  const archivo = readdirSync(`${NORMALIZADO}/${f}`).find((x) => x.endsWith(".ndjson"))!;
  return `${NORMALIZADO}/${f}/${archivo}`;
}), COINCIDENCIAS];
const huellas = () => rutas.map((ruta) => ({ ruta, sha256: sha(readFileSync(ruta)) }));
const entrada = huellas();
const leer = (ruta: string) => readFileSync(ruta, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));

const leidos: Registro[] = rutas.slice(0, 4).flatMap(leer);
leidos.sort((a, b) => (a.id < b.id ? -1 : 1));
if (new Set(leidos.map((r) => r.id)).size !== leidos.length) throw new Error("IDs de registro repetidos en la entrada");

// Excepciones de calidad versionadas: se aplican sobre los registros antes de agrupar; la entrada no se modifica.
const excepcionDe = new Map<string, Excepcion>();
for (const e of EXCEPCIONES) {
  if (excepcionDe.has(e.registro)) throw new Error(`Excepción repetida para ${e.registro}`);
  excepcionDe.set(e.registro, e);
}
const registros = leidos.map((r) => (excepcionDe.has(r.id) ? aplicarExcepcion(r, excepcionDe.get(r.id)!) : r));
const porId = new Map(registros.map((r) => [r.id, r]));
for (const id of excepcionDe.keys()) if (!porId.has(id)) throw new Error(`Excepción de un registro inexistente: ${id}`);
const pares: Par[] = leer(COINCIDENCIAS);
const fallarEntrada = (m: string): never => { throw new Error(m); };

// ---------- Aristas consolidables y grupos ----------

const motivoPar = new Map<string, string | null>();
const aristas = new Set<string>();
const clave = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
for (const p of pares) {
  const a = porId.get(p.id_a)!, b = porId.get(p.id_b)!;
  if (!a || !b) throw new Error(`Par con registro inexistente: ${p.id}`);
  const m = FUSIONABLES.includes(a.fuente) && FUSIONABLES.includes(b.fuente) ? motivoNoConsolidable(p, a, b) : "osm_independiente";
  motivoPar.set(p.id, m);
  if (m === null) aristas.add(clave(a.id, b.id));
}

// Duplicados confirmados (excepciones.ts): se enlazan todos los pares del grupo, con su evidencia propia.
const evidenciaManual = new Map<string, Par>();
const fusionDe = new Map<string, Fusion>();
for (const f of FUSIONES) {
  const miembros = f.registros.map((id) => porId.get(id) ?? fallarEntrada(`Fusión con registro inexistente: ${id}`));
  const problemas = problemasFusion(miembros);
  if (problemas.length) fallarEntrada(`Fusión inválida (${f.registros.join(", ")}): ${problemas.join(", ")}`);
  for (const r of miembros) {
    if (fusionDe.has(r.id)) fallarEntrada(`${r.id} aparece en dos fusiones`);
    fusionDe.set(r.id, f);
  }
  for (let i = 0; i < miembros.length; i++) for (let j = i + 1; j < miembros.length; j++) {
    const a = miembros[i], b = miembros[j], k = clave(a.id, b.id);
    aristas.add(k);
    evidenciaManual.set(k, { id: `confirmada:${k}`, ambito: `${a.fuente}|${b.fuente}`, id_a: a.id, id_b: b.id, fuente_a: a.fuente, fuente_b: b.fuente,
      nivel: "confirmada", distancia_m: a.lat !== null && b.lat !== null ? Math.round(distanciaM(a as { lat: number; lon: number }, b as { lat: number; lon: number })) : null,
      evidencias: { nombre: similitudNombre(a.nombre, b.nombre), categoria: relacionCategoria(a, b) }, motivos: [`duplicado_confirmado: ${f.evidencia}`] });
  }
}

const padre = new Map<string, string>();
const raiz = (x: string): string => { const p = padre.get(x) ?? x; if (p === x) return x; const r = raiz(p); padre.set(x, r); return r; };
for (const k of aristas) { const [a, b] = k.split("|"); const ra = raiz(a), rb = raiz(b); if (ra !== rb) padre.set(ra < rb ? rb : ra, ra < rb ? ra : rb); }
const componentes = new Map<string, Registro[]>();
for (const r of registros) if (FUSIONABLES.includes(r.fuente) && r.estado_uso !== "excluido") {
  const k = raiz(r.id); (componentes.get(k) ?? componentes.set(k, []).get(k)!).push(r);
}

const enlazados = (a: string, b: string) => aristas.has(clave(a, b));
const grupos: Registro[][] = [];
const contradictorios: { miembros: string[]; contradicciones: string[] }[] = [];
const enContradictorio = new Map<string, string[]>();
for (const miembros of componentes.values()) {
  if (miembros.length === 1) { grupos.push(miembros); continue; }
  const c = contradiccionesGrupo(miembros, enlazados);
  if (!c.length) { grupos.push(miembros); continue; }
  contradictorios.push({ miembros: miembros.map((r) => r.id), contradicciones: c });
  for (const r of miembros) { enContradictorio.set(r.id, c); grupos.push([r]); } // no se fusiona: cada registro queda independiente
}

// ---------- Lugares ----------

const evidenciaPar = new Map(pares.map((p) => [clave(p.id_a, p.id_b), p]));
function construirLugar(miembros: Registro[], prefijo: string) {
  const { id, ancla } = idLugar(miembros, prefijo);
  const sel = seleccionar(miembros);
  const est = estadoLugar(miembros, sel);
  const evidencias = [];
  for (let i = 0; i < miembros.length; i++) for (let j = i + 1; j < miembros.length; j++) {
    if (!enlazados(miembros[i].id, miembros[j].id)) continue;
    const k = clave(miembros[i].id, miembros[j].id);
    const p = evidenciaManual.get(k) ?? evidenciaPar.get(k)!;
    evidencias.push({ par: p.id, nivel: p.nivel, distancia_m: p.distancia_m, evidencias: p.evidencias, motivos: p.motivos });
  }
  const { rCat: _c, rCoord: _p, procedencia, conflictos, ...campos } = sel;
  return {
    id, ancla,
    fuentes: [...new Set(miembros.map((r) => r.fuente))].sort(),
    registros_origen: miembros.map((r) => ({
      id: r.id, fuente: r.fuente, nombre: r.nombre, categoria: r.categoria, subcategoria: r.subcategoria,
      estado_uso: r.estado_uso, motivos_estado: r.motivos_estado, licencias: licenciasRegistro(r), atribucion: r.atribucion,
      ...(r.fuente === "overture" ? { datasets: r.extra?.sources } : {}),
    })),
    ...campos,
    estado_uso: est.estado,
    motivos_estado: est.motivos,
    motivos_resueltos_por_fusion: est.resueltos,
    licencias: [...new Set(miembros.flatMap(licenciasRegistro))].sort(),
    atribuciones: [...new Set(miembros.map((r) => r.atribucion))].sort(),
    procedencia,
    evidencias,
    conflictos,
    ...(enContradictorio.has(miembros[0].id) ? { grupo_contradictorio: enContradictorio.get(miembros[0].id) } : {}),
    excepciones: miembros.filter((r) => excepcionDe.has(r.id)).map((r) => excepcionDe.get(r.id)!),
    fusiones_confirmadas: [...new Set(miembros.map((r) => fusionDe.get(r.id)?.evidencia).filter(Boolean))],
  };
}
type Lugar = ReturnType<typeof construirLugar>;

const lugares: Lugar[] = grupos.map((g) => construirLugar(g, "lugar"));
const lugaresOsm: Lugar[] = registros.filter((r) => r.fuente === "osm" && r.estado_uso !== "excluido").map((r) => construirLugar([r], "osm"));
const excluidos = registros.filter((r) => r.estado_uso === "excluido").map((r) => ({
  id: r.id, fuente: r.fuente, nombre: r.nombre, categoria_original: r.categoria_original, motivos_estado: r.motivos_estado,
  municipio_cve: r.municipio_cve, licencia: r.licencia, ...(excepcionDe.has(r.id) ? { excepcion: excepcionDe.get(r.id) } : {}),
}));
const ordenId = <T extends { id: string }>(xs: T[]) => xs.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
ordenId(lugares); ordenId(lugaresOsm); ordenId(excluidos);

// ---------- Correspondencia y coincidencias no consolidadas ----------

const lugarDe = new Map<string, string>();
for (const l of [...lugares, ...lugaresOsm]) for (const r of l.registros_origen) lugarDe.set(r.id, l.id);
const correspondencia = registros.map((r) => ({
  registro: r.id, fuente: r.fuente, lugar: lugarDe.get(r.id) ?? null,
  catalogo: r.estado_uso === "excluido" ? "excluido" : r.fuente === "osm" ? "osm" : "principal",
}));

const noConsolidadas = pares.flatMap((p) => {
  const la = lugarDe.get(p.id_a) ?? null, lb = lugarDe.get(p.id_b) ?? null;
  if (la && la === lb) return []; // ya en el mismo lugar
  const motivo = motivoPar.get(p.id) ?? (enContradictorio.has(p.id_a) ? "grupo_contradictorio" : "sin_motivo");
  return [{ par: p.id, ambito: p.ambito, nivel: p.nivel, motivo_no_consolidado: motivo,
    contradicciones_grupo: enContradictorio.get(p.id_a) ?? null, id_a: p.id_a, id_b: p.id_b, lugar_a: la, lugar_b: lb,
    nombre_a: porId.get(p.id_a)!.nombre, nombre_b: porId.get(p.id_b)!.nombre, distancia_m: p.distancia_m,
    similitud_nombre: p.evidencias.nombre.similitud, motivos_par: p.motivos }];
});

// ---------- Validaciones (fallan con excepción) ----------

const fallar = (m: string) => { throw new Error(`Validación: ${m}`); };
const todos = [...lugares, ...lugaresOsm];
if (new Set(todos.map((l) => l.id)).size !== todos.length) fallar("IDs de lugar repetidos");
const vistos = new Map<string, number>();
for (const l of todos) for (const r of l.registros_origen) vistos.set(r.id, (vistos.get(r.id) ?? 0) + 1);
for (const r of registros) {
  const n = vistos.get(r.id) ?? 0;
  if (r.estado_uso === "excluido" ? n !== 0 : n !== 1) fallar(`${r.id} aparece ${n} veces`);
}
if (correspondencia.length !== registros.length) fallar("correspondencia incompleta");
for (const l of todos) {
  const ids = new Set(l.registros_origen.map((r) => r.id));
  for (const [campo, p] of Object.entries(l.procedencia)) for (const x of [p].flat()) if (x && !ids.has(x.registro)) fallar(`${l.id}: procedencia de ${campo} ajena`);
  for (const [campo, valor] of [["nombre", l.nombre], ["categoria", l.categoria], ["coordenadas", l.lat], ["direccion", l.direccion], ["sitio_web", l.sitio_web]] as const)
    if (valor !== null && !l.procedencia[campo]) fallar(`${l.id}: ${campo} sin procedencia`);
  if (l.registros_origen.length > 1) {
    const miembros = l.registros_origen.map((r) => porId.get(r.id)!);
    if (contradiccionesGrupo(miembros, enlazados).length) fallar(`${l.id}: fusión contradictoria`);
    if (miembros.some((r) => !licenciaCompatible(r) || r.estado_uso === "excluido")) fallar(`${l.id}: miembro no fusionable`);
    if (l.evidencias.length < miembros.length - 1) fallar(`${l.id}: evidencia insuficiente`);
  } else {
    const r = porId.get(l.registros_origen[0].id)!; // un registro solo no cambia de estado
    if (r.estado_uso !== l.estado_uso || r.motivos_estado.join() !== l.motivos_estado.join()) fallar(`${l.id}: estado alterado sin fusión`);
  }
}
const consolidados = lugares.filter((l) => l.registros_origen.length > 1);
const enConsolidados = consolidados.reduce((s, l) => s + l.registros_origen.length, 0);
const noExcluidos = registros.filter((r) => FUSIONABLES.includes(r.fuente) && r.estado_uso !== "excluido").length;
if (lugares.length !== noExcluidos - enConsolidados + consolidados.length) fallar("conteo de lugares no cuadra");

// ---------- Resumen ----------

const contar = <T>(xs: T[], f: (x: T) => string) => Object.fromEntries(Object.entries(xs.reduce<Record<string, number>>((o, x) => ((o[f(x)] = (o[f(x)] ?? 0) + 1), o), {})).sort(([a], [b]) => a.localeCompare(b)));
const cruzar = (xs: Lugar[], f: (l: Lugar) => string) => {
  const o: Record<string, Record<string, number>> = {};
  for (const l of xs) { const k = f(l); (o[k] ??= {})[l.estado_uso] = (o[k][l.estado_uso] ?? 0) + 1; }
  return Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
};
const usadas = consolidados.reduce((s, l) => s + l.evidencias.filter((e) => !e.par.startsWith("confirmada:")).length, 0);
const resumen = {
  entrada,
  excepciones: {
    registros: EXCEPCIONES.length,
    por_accion: contar(EXCEPCIONES, (e) => e.accion),
    fusiones_confirmadas: FUSIONES.length,
    registros_en_fusiones_confirmadas: fusionDe.size,
  },
  registros_entrada: contar(registros, (r) => r.fuente),
  catalogo_principal: {
    lugares: lugares.length,
    lugares_consolidados: consolidados.length,
    registros_consolidados: enConsolidados,
    registros_por_fuente_en_lugares: contar(lugares.flatMap((l) => l.registros_origen), (r) => r.fuente),
    combinaciones_de_fuentes: contar(consolidados, (l) => l.fuentes.join("+")),
    tamano_de_lugares_consolidados: contar(consolidados, (l) => String(l.registros_origen.length)),
    por_estado: contar(lugares, (l) => l.estado_uso),
    por_motivo_pendiente: contar(lugares.flatMap((l) => (l.estado_uso === "pendiente" ? l.motivos_estado : [])), (m) => m),
    motivos_resueltos_por_fusion: contar(lugares.flatMap((l) => l.motivos_resueltos_por_fusion), (m) => m),
    por_categoria: cruzar(lugares, (l) => l.categoria ?? "(sin categoría)"),
    por_subcategoria: cruzar(lugares, (l) => (l.categoria ? `${l.categoria}/${l.subcategoria}` : "(sin categoría)")),
    por_municipio: cruzar(lugares, (l) => l.municipio_cve ?? "(sin municipio)"),
    conflictos_por_campo: contar(lugares.flatMap((l) => l.conflictos), (c) => c.campo),
  },
  catalogo_osm: {
    lugares: lugaresOsm.length,
    por_estado: contar(lugaresOsm, (l) => l.estado_uso),
    por_categoria: cruzar(lugaresOsm, (l) => l.categoria ?? "(sin categoría)"),
    por_municipio: cruzar(lugaresOsm, (l) => l.municipio_cve ?? "(sin municipio)"),
  },
  excluidos: { registros: excluidos.length, por_fuente: contar(excluidos, (r) => r.fuente), por_motivo: contar(excluidos, (r) => r.motivos_estado[0]) },
  coincidencias: {
    pares: pares.length,
    usadas_para_fusionar: usadas,
    en_el_mismo_lugar_por_otras_altas: pares.length - noConsolidadas.length - usadas,
    no_consolidadas: noConsolidadas.length,
    no_consolidadas_por_motivo: contar(noConsolidadas, (p) => p.motivo_no_consolidado),
    no_consolidadas_por_nivel: contar(noConsolidadas, (p) => p.nivel),
    altas_no_consolidadas_por_ambito: contar(noConsolidadas.filter((p) => p.nivel === "alta"), (p) => `${p.ambito}:${p.motivo_no_consolidado}`),
    grupos_contradictorios: contradictorios.length,
    grupos_contradictorios_por_tipo: contar(contradictorios.flatMap((g) => g.contradicciones), (c) => c),
  },
};

// ---------- Salidas ----------

rmSync(SALIDA, { recursive: true, force: true });
mkdirSync(`${SALIDA}/osm`, { recursive: true });
const ndjson = (ruta: string, xs: unknown[]) => writeFileSync(ruta, xs.map((x) => JSON.stringify(x)).join("\n") + "\n");
const celda = (v: unknown) => { const s = v === null || v === undefined ? "" : String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (ruta: string, filas: unknown[][]) => writeFileSync(ruta, "﻿" + filas.map((f) => f.map(celda).join(",")).join("\r\n") + "\r\n");
const csvLugares = (ruta: string, xs: Lugar[]) => csv(ruta, [
  ["id", "nombre", "categoria", "subcategoria", "estado_uso", "motivos_estado", "motivos_resueltos_por_fusion", "lat", "lon", "municipio_cve",
    "direccion", "telefonos", "sitio_web", "redes", "fuentes", "registros_origen", "licencias", "procedencia", "conflictos"],
  ...xs.map((l) => [l.id, l.nombre, l.categoria, l.subcategoria, l.estado_uso, l.motivos_estado.join(" | "), l.motivos_resueltos_por_fusion.join(" | "),
    l.lat, l.lon, l.municipio_cve, l.direccion?.texto, l.telefonos.map((t) => t.valor).join(" | "), l.sitio_web, l.redes.map((t) => t.valor).join(" | "),
    l.fuentes.join(" | "), l.registros_origen.map((r) => r.id).join(" | "), l.licencias.join(" | "),
    Object.entries(l.procedencia).filter(([, p]) => p).map(([k, p]) => `${k}=${(p as { registro: string }).registro}`).join(" | "),
    l.conflictos.map((c) => c.campo).join(" | ")]),
]);

ndjson(`${SALIDA}/lugares.ndjson`, lugares);
csvLugares(`${SALIDA}/lugares.csv`, lugares);
ndjson(`${SALIDA}/excluidos.ndjson`, excluidos);
ndjson(`${SALIDA}/correspondencia.ndjson`, correspondencia);
ndjson(`${SALIDA}/no_consolidadas.ndjson`, noConsolidadas);
csv(`${SALIDA}/no_consolidadas.csv`, [
  ["par", "ambito", "nivel", "motivo_no_consolidado", "contradicciones_grupo", "id_a", "id_b", "lugar_a", "lugar_b", "nombre_a", "nombre_b", "distancia_m", "similitud_nombre", "motivos_par"],
  ...noConsolidadas.map((p) => [p.par, p.ambito, p.nivel, p.motivo_no_consolidado, p.contradicciones_grupo?.join(" | "), p.id_a, p.id_b, p.lugar_a, p.lugar_b,
    p.nombre_a, p.nombre_b, p.distancia_m, p.similitud_nombre, p.motivos_par.join(" | ")]),
]);
ndjson(`${SALIDA}/osm/lugares_osm.ndjson`, lugaresOsm);
csvLugares(`${SALIDA}/osm/lugares_osm.csv`, lugaresOsm);
writeFileSync(`${SALIDA}/resumen.json`, JSON.stringify(resumen, null, 2) + "\n");

// ---------- Reporte ----------

const tabla = (o: Record<string, number>, col: string) => [`| ${col} | n |`, "|---|---:|", ...Object.entries(o).map(([k, v]) => `| ${k} | ${v} |`)];
const ESTADOS = ["recomendable", "contextual", "pendiente"];
const tablaEstado = (o: Record<string, Record<string, number>>, col: string) => [`| ${col} | ${ESTADOS.join(" | ")} | total |`, `|---|${ESTADOS.map(() => "---:").join("|")}|---:|`,
  ...Object.entries(o).map(([k, v]) => `| ${k} | ${ESTADOS.map((e) => v[e] ?? 0).join(" | ")} | ${Object.values(v).reduce((a, b) => a + b, 0)} |`)];
const ejemplo = (l: Lugar) => `| ${l.nombre} | ${l.subcategoria ?? "—"} | ${l.estado_uso} | ${l.registros_origen.map((r) => `${r.fuente}: ${r.nombre ?? "(sin nombre)"}`).join("; ")} | ${l.conflictos.map((c) => c.campo).join(", ") || "—"} |`;
const cada = <T>(xs: T[], n: number) => xs.filter((_, i) => i % Math.max(1, Math.floor(xs.length / n)) === 0).slice(0, n);
const c = resumen.catalogo_principal, k = resumen.coincidencias;
const md = [
  "# Consolidación del catálogo",
  "",
  "Generado por `scripts/consolidar/main.ts` a partir de `data/normalized/` y `data/deduplication/coincidencias.ndjson`, que no se modifican.",
  "Solo se fusionan coincidencias altas sin contradicciones entre DENUE, Overture y SIC. OSM queda como catálogo independiente (ODbL): no se cruza ni se fusiona.",
  "",
  "## Conteos",
  "",
  `- Catálogo principal: **${c.lugares} lugares** (${c.lugares_consolidados} consolidados a partir de ${c.registros_consolidados} registros; el resto, de un solo registro).`,
  `- Catálogo OSM independiente: **${lugaresOsm.length} lugares**.`,
  `- Excluidos fuera del catálogo: ${excluidos.length} registros (referencias y motivos en \`excluidos.ndjson\`).`,
  `- Coincidencias: ${k.pares} pares; ${k.usadas_para_fusionar} usados para fusionar; ${k.no_consolidadas} no consolidados; ${k.grupos_contradictorios} grupos contradictorios sin fusionar.`,
  "",
  "### Por estado de uso (catálogo principal)", "", ...tabla(c.por_estado, "estado"),
  "", "### Por categoría", "", ...tablaEstado(c.por_categoria, "categoría"),
  "", "### Por municipio", "", ...tablaEstado(c.por_municipio, "municipio"),
  "", "### Combinaciones de fuentes en lugares consolidados", "", ...tabla(c.combinaciones_de_fuentes, "fuentes"),
  "", "### Motivos pendientes (un lugar puede tener varios)", "", ...tabla(c.por_motivo_pendiente, "motivo"),
  "", "### Motivos resueltos por la fusión", "",
  "Un motivo se resuelve solo si otro registro aporta la evidencia que faltaba: coordenadas válidas, nombre no genérico, categoría sin dudas (DENUE o SIC sobre una categoría dudosa de Overture), existencia confirmada por DENUE o SIC (`confianza_baja` de Overture) o respaldo patrimonial del SIC. `posible_no_publico` y los motivos de categoría de la categoría elegida nunca se resuelven; aparecer en varias fuentes no basta.",
  "", ...tabla(c.motivos_resueltos_por_fusion, "motivo"),
  "",
  "## Excepciones de calidad versionadas",
  "",
  "Definidas en `scripts/consolidar/excepciones.ts` por ID de registro de origen, con evidencia; fallan si el nombre o el dato corregido de la fuente cambia. Cada lugar y excluido afectado las conserva en `excepciones` / `excepcion`.",
  "", ...tabla(resumen.excepciones.por_accion, "acción"),
  "",
  `- Duplicados confirmados fusionados: ${FUSIONES.length} grupos (${fusionDe.size} registros); validados por licencia, municipio, categoría y distancia, sin incluir OSM.`,
  "",
  "## Coincidencias no consolidadas",
  "", ...tabla(k.no_consolidadas_por_motivo, "motivo"),
  "", "Altas no consolidadas por ámbito y motivo:", "", ...tabla(k.altas_no_consolidadas_por_ambito, "ámbito:motivo"),
  "", "Grupos contradictorios por tipo:", "", ...tabla(k.grupos_contradictorios_por_tipo, "contradicción"),
  "",
  "## Conflictos entre fuentes en lugares consolidados",
  "", ...tabla(c.conflictos_por_campo, "campo"),
  "", "| nombre | subcategoría | estado | registros | conflictos |", "|---|---|---|---|---|",
  ...cada(consolidados.filter((l) => l.conflictos.length), 12).map(ejemplo),
  "",
  "## Ejemplos de lugares consolidados",
  "", "| nombre | subcategoría | estado | registros | conflictos |", "|---|---|---|---|---|",
  ...Object.keys(c.combinaciones_de_fuentes).flatMap((f) => cada(consolidados.filter((l) => l.fuentes.join("+") === f), 4)).map(ejemplo),
  "",
  "## Licencias y atribución",
  "",
  "- DENUE: Términos de Libre Uso de la Información del INEGI; citar «Fuente: INEGI…» (texto en `atribuciones`).",
  "- SIC: datos abiertos de uso libre citando la fuente.",
  "- Overture Places: sin licencia de tema; cada registro conserva las de sus datasets (`registros_origen[].datasets`): CDLA-Permissive-2.0, Apache-2.0 (Foursquare: conservar su aviso de copyright y NOTICE) o CC0-1.0. Ninguno proviene de OSM.",
  "- OSM: ODbL; catálogo aparte en `osm/`, sin cruce con las demás fuentes.",
];
writeFileSync(`${SALIDA}/REPORTE.md`, md.join("\n") + "\n");

// La entrada no debe haber cambiado.
if (JSON.stringify(huellas()) !== JSON.stringify(entrada)) fallar("la entrada cambió durante la ejecución");
console.log(JSON.stringify({ lugares: c.lugares, consolidados: c.lugares_consolidados, registros_consolidados: c.registros_consolidados,
  osm: lugaresOsm.length, excluidos: excluidos.length, no_consolidadas: k.no_consolidadas, contradictorios: k.grupos_contradictorios }));
