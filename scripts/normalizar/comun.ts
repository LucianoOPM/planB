// Utilidades comunes: CSV, codificación, geometría, escritura de salidas.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { municipioPorTexto, type Actividad, type Estado } from "./catalogo";
import { asignarMunicipio, crearMunicipio, toleranciaCostera, type Municipio } from "@plan/dominio/geografia";

export const FECHA_CONSULTA = "2026-12-05"; // fecha de descarga de todos los crudos (VIABILIDAD.md §10)
export const SALIDA = "data/normalized";
export const INTERMEDIO = `${SALIDA}/_intermedio`;

export type Direccion = { texto: string | null; calle: string | null; numero: string | null; colonia: string | null; cp: string | null };
export type Registro = {
  id: string;
  fuente: string;
  fuente_edicion: string;
  fecha_consulta: string;
  fecha_fuente: string | null;
  nombre: string | null;
  nombre_generico: boolean;
  categoria_original: { codigo: string | null; etiqueta: string | null };
  categoria: string | null;
  subcategoria: string | null;
  intereses: string[];
  actividades: Actividad[];
  estado_uso: Estado;
  /** Todos los motivos aplicables, en el orden de precedencia de decidirEstado. */
  motivos_estado: string[];
  lat: number | null;
  lon: number | null;
  municipio_cve: string | null;
  municipio_fuente: string | null;
  /** "poligono" (punto dentro del polígono INEGI) o "tolerancia_costera"; null si no se asignó. */
  municipio_metodo: "poligono" | "tolerancia_costera" | null;
  /** Distancia al polígono asignado cuando se usó la tolerancia costera. */
  municipio_distancia_m: number | null;
  direccion: Direccion;
  telefonos: string[];
  sitio_web: string | null;
  redes: string[];
  horario_fuente: string | null;
  licencia: string;
  atribucion: string;
  extra: Record<string, unknown>;
};

/** Cadena recortada o null si queda vacía. */
export const texto = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
};

// ---------- Codificación y CSV ----------

/** ISO-8859-1 real: cada byte es el punto de código del mismo valor. */
export const decodificarLatin1 = (bytes: Uint8Array) => Buffer.from(bytes).toString("latin1");

/** Parser RFC 4180: comillas dobles, comillas escapadas, saltos de línea dentro de campos, CRLF. */
export function parsearCsv(t: string): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let i = 0;
  const n = t.length;
  while (i < n) {
    let valor: string;
    if (t[i] === '"') {
      let j = i + 1;
      valor = "";
      for (;;) {
        const k = t.indexOf('"', j);
        if (k < 0) throw new Error(`Comilla sin cerrar a partir de la posición ${i}`);
        valor += t.slice(j, k);
        if (t[k + 1] === '"') { valor += '"'; j = k + 2; } else { i = k + 1; break; }
      }
    } else {
      let k = i;
      while (k < n && t[k] !== "," && t[k] !== "\n" && t[k] !== "\r") k++;
      valor = t.slice(i, k);
      i = k;
    }
    fila.push(valor);
    if (t[i] === ",") {
      i++;
      if (i === n) { fila.push(""); filas.push(fila); fila = []; }
      continue;
    }
    if (t[i] === "\r") i++;
    if (t[i] === "\n") i++;
    filas.push(fila);
    fila = [];
  }
  return filas;
}

const celdaCsv = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// ---------- Geometría (WGS84, lon/lat) ----------
// Funciones puras en el dominio de la aplicación, que también las usa para la cobertura.
export { asignarMunicipio, crearMunicipio, enPoligono, toleranciaCostera, TOLERANCIA_COSTERA_M, type Municipio } from "@plan/dominio/geografia";

export function cargarMunicipios(ruta = `${INTERMEDIO}/municipios_4326.ndjson`): Municipio[] {
  return leerNdjson(ruta).map((r: any) =>
    crearMunicipio(r.cve_mun, r.nombre, typeof r.geojson === "string" ? JSON.parse(r.geojson) : r.geojson));
}

/** Coordenadas válidas (numéricas, distintas de 0, en rango) o null. */
export function coordenadas(lat: unknown, lon: unknown): { lat: number; lon: number } | null {
  const la = typeof lat === "number" ? lat : Number(texto(lat) ?? NaN);
  const lo = typeof lon === "number" ? lon : Number(texto(lon) ?? NaN);
  if (!Number.isFinite(la) || !Number.isFinite(lo) || la === 0 || lo === 0) return null;
  if (Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
  return { lat: la, lon: lo };
}

/** Datos para aplicar la tolerancia costera a un registro de categoría costera. */
export type Costa = { vecinos: Municipio[]; municipioFuente: string | null };

/**
 * Coordenadas, municipio y método de asignación. Las coordenadas se conservan tal cual.
 * Fuera de los polígonos, la tolerancia costera solo asigna municipio si el registro es costero, está en el lado
 * del mar a ≤ 300 m y el municipio declarado por la fuente coincide; si no, queda fuera_de_zona (pendiente).
 */
export function ubicar(lat: unknown, lon: unknown, municipios: Municipio[], costa?: Costa | null) {
  const c = coordenadas(lat, lon);
  if (!c) return { lat: null, lon: null, municipio_cve: null, municipio_metodo: null, municipio_distancia_m: null, ubicacion: "sin_coordenadas" as const };
  const cve = asignarMunicipio(c.lon, c.lat, municipios);
  if (cve) return { ...c, municipio_cve: cve, municipio_metodo: "poligono" as const, municipio_distancia_m: null, ubicacion: "ok" as const };
  const t = costa ? toleranciaCostera(c.lon, c.lat, municipios, costa.vecinos) : null;
  if (t && municipioPorTexto(costa!.municipioFuente) === t.cve)
    return { ...c, municipio_cve: t.cve, municipio_metodo: "tolerancia_costera" as const, municipio_distancia_m: t.distancia_m, ubicacion: "ok" as const };
  return { ...c, municipio_cve: null, municipio_metodo: null, municipio_distancia_m: null, ubicacion: "fuera_de_zona" as const };
}

// ---------- Archivos ----------

export const leerNdjson = (ruta: string): any[] =>
  readFileSync(ruta, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));

export function huella(ruta: string) {
  const datos = readFileSync(ruta);
  return { ruta, bytes: datos.length, sha256: createHash("sha256").update(datos).digest("hex") };
}

const COLUMNAS_CSV: [string, (r: Registro) => unknown][] = [
  ["id", (r) => r.id], ["fuente", (r) => r.fuente], ["fuente_edicion", (r) => r.fuente_edicion],
  ["fecha_consulta", (r) => r.fecha_consulta], ["fecha_fuente", (r) => r.fecha_fuente],
  ["nombre", (r) => r.nombre], ["nombre_generico", (r) => r.nombre_generico],
  ["categoria_original_codigo", (r) => r.categoria_original.codigo],
  ["categoria_original_etiqueta", (r) => r.categoria_original.etiqueta],
  ["categoria", (r) => r.categoria], ["subcategoria", (r) => r.subcategoria],
  ["intereses", (r) => r.intereses.join(" | ")],
  ["actividades", (r) => r.actividades.map((a) => `${a.clave} (${a.tipo}: ${a.evidencia})`).join(" | ")],
  ["estado_uso", (r) => r.estado_uso], ["motivos_estado", (r) => r.motivos_estado.join(" | ")],
  ["lat", (r) => r.lat], ["lon", (r) => r.lon],
  ["municipio_cve", (r) => r.municipio_cve], ["municipio_fuente", (r) => r.municipio_fuente],
  ["municipio_metodo", (r) => r.municipio_metodo], ["municipio_distancia_m", (r) => r.municipio_distancia_m],
  ["direccion", (r) => r.direccion.texto], ["colonia", (r) => r.direccion.colonia], ["cp", (r) => r.direccion.cp],
  ["telefonos", (r) => r.telefonos.join(" | ")], ["sitio_web", (r) => r.sitio_web], ["redes", (r) => r.redes.join(" | ")],
  ["horario_fuente", (r) => r.horario_fuente], ["licencia", (r) => r.licencia], ["atribucion", (r) => r.atribucion],
  ["extra", (r) => JSON.stringify(r.extra)],
];

/** Escribe NDJSON (principal), CSV con BOM (inspección) y resumen; ordena por id para que sea idempotente. */
export function escribirSalidas(base: string, registros: Registro[], resumen: unknown) {
  mkdirSync(dirname(base), { recursive: true });
  registros.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  writeFileSync(`${base}.ndjson`, registros.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
  const lineas = [COLUMNAS_CSV.map(([c]) => c).join(",")];
  for (const r of registros) lineas.push(COLUMNAS_CSV.map(([, f]) => celdaCsv(f(r))).join(","));
  writeFileSync(`${base}.csv`, "﻿" + lineas.join("\r\n") + "\r\n", "utf8");
  writeFileSync(`${base}.resumen.json`, JSON.stringify(resumen, null, 2) + "\n", "utf8");
}

// ---------- Conteos ----------

export const contar = (m: Record<string, number>, k: string, n = 1) => { m[k] = (m[k] ?? 0) + n; };

/** Resumen común por categoría, estado, motivo y municipio de los registros emitidos. */
export function resumirEmitidos(registros: Registro[]) {
  const por_estado: Record<string, number> = {}, por_motivo: Record<string, number> = {}, por_metodo_municipio: Record<string, number> = {};
  const por_subcategoria: Record<string, Record<string, number>> = {};
  const por_municipio: Record<string, Record<string, number>> = {};
  for (const r of registros) {
    contar(por_estado, r.estado_uso);
    for (const m of r.motivos_estado) contar(por_motivo, `${r.estado_uso}:${m}`); // un registro puede sumar en varios motivos
    contar(por_metodo_municipio, r.municipio_metodo ?? "(sin asignar)");
    contar((por_subcategoria[r.categoria ? `${r.categoria}/${r.subcategoria}` : "(excluido)"] ??= {}), r.estado_uso);
    contar((por_municipio[r.municipio_cve ?? "(sin municipio)"] ??= {}), r.estado_uso);
  }
  const ordenar = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  return {
    emitidos: registros.length,
    por_estado: ordenar(por_estado),
    por_motivo: ordenar(por_motivo),
    por_metodo_municipio: ordenar(por_metodo_municipio),
    por_subcategoria: ordenar(por_subcategoria),
    por_municipio: ordenar(por_municipio),
  };
}
