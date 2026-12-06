// Cobertura final del enriquecimiento experimental por fuente, categoría y municipio, sobre lugares recomendables del
// catálogo principal. Lee consolidado/ (consolidar.ts) y referencias/ (referencias.ts). Solo cuenta valores incorporables.
// Uso: bun research/enriquecimiento/cobertura.ts
import { existsSync } from "node:fs";
import { join } from "node:path";
import { SALIDA, catalogo, escribir, leerNdjson, HOY } from "./comun.ts";

const leer = (rel: string) => (existsSync(join(SALIDA, rel)) ? leerNdjson(join(SALIDA, rel)) : []);
const horarios = leer("consolidado/horarios.ndjson").filter((h) => h.incorporable);
const precios = leer("consolidado/precios_especificos.ndjson").filter((p) => p.incorporable);
const eventos = leer("consolidado/eventos.ndjson").filter((e) => e.incorporable);
const muestras = leer("referencias/muestras.ndjson").filter((m) => m.apta);

const ids = (filas: any[], campo = "lugar_id") => new Set<string>(filas.flatMap((f) => f[campo] ?? []));
const DATOS = { horario: ids(horarios), precio_especifico: ids(precios), evento_vigente: ids(eventos), muestra_menu: ids(muestras, "lugares") };
const MUN: Record<string, string> = { "003": "Altamira", "009": "Ciudad Madero", "038": "Tampico" };
const base = catalogo().filter((l) => l.catalogo === "principal" && l.estado_uso === "recomendable");

const tabla = (clave: (l: (typeof base)[number]) => string) => {
  const t: Record<string, Record<string, number>> = {};
  for (const l of base) {
    const f = (t[clave(l)] ??= { lugares: 0, ...Object.fromEntries(Object.keys(DATOS).map((k) => [k, 0])) });
    f.lugares!++;
    for (const [k, s] of Object.entries(DATOS)) if (s.has(l.id)) f[k]!++;
  }
  return Object.fromEntries(Object.entries(t).sort((a, b) => b[1].lugares! - a[1].lugares!));
};
// Por fuente: lugares (de cualquier estado de uso) y recomendables con al menos un valor incorporable.
const recomendables = new Set(base.map((l) => l.id));
const porFuente: Record<string, { valores: number; lugares: number; recomendables: number }> = {};
const sumar = (fuente: string, lugares: string[]) => {
  const f = (porFuente[fuente] ??= { valores: 0, lugares: 0, recomendables: 0 }); f.valores++;
  (f as any)._ids = new Set([...((f as any)._ids ?? []), ...lugares.filter(Boolean)]);
};
for (const h of horarios) sumar(`horario:${h.fuente}`, [h.lugar_id]);
for (const p of precios) sumar(`precio:${p.fuente}`, [p.lugar_id]);
for (const e of eventos) sumar(`evento:${e.fuente}`, [e.lugar_id]);
for (const m of muestras) sumar(`muestra_menu:${m.metodo}`, m.lugares);
for (const f of Object.values(porFuente)) { const s: Set<string> = (f as any)._ids; f.lugares = s.size; f.recomendables = [...s].filter((i) => recomendables.has(i)).length; delete (f as any)._ids; }

const res = {
  fecha: HOY, base: "lugares recomendables del catálogo principal (valores incorporables)", total: base.length,
  ...Object.fromEntries(Object.entries(DATOS).map(([k, s]) => [`con_${k}`, base.filter((l) => s.has(l.id)).length])),
  por_fuente: porFuente,
  por_categoria: tabla((l) => l.categoria ?? "sin_categoria"),
  por_municipio: tabla((l) => MUN[l.municipio_cve ?? ""] ?? "sin_municipio"),
  por_subcategoria: tabla((l) => `${l.categoria}/${l.subcategoria}`),
};
escribir("cobertura/cobertura.json", res);
const { por_subcategoria, ...rest } = res;
console.log(JSON.stringify(rest));
