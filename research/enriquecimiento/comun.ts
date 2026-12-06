// Utilidades compartidas de la adquisición experimental (fase 0, paso 4). No es código productivo.
// Salidas y descargas en research/samples/enriquecimiento/ (no versionado).
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { distanciaM, similitudNombre } from "../../scripts/deduplicar/comparar.ts";

export { distanciaM, similitudNombre };
export const RAIZ = join(import.meta.dir, "..", "..");
export const SALIDA = join(RAIZ, "research", "samples", "enriquecimiento");
export const HOY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Monterrey" }).format(new Date()); // fecha local del proyecto
// Zona de investigación: bbox de los tres municipios (VIABILIDAD.md §10, Overture original + franja este).
export const BBOX = { oeste: -98.3435, este: -97.7729, sur: 22.2069, norte: 22.8045 };
export const enZona = (lat: number, lon: number) => lat >= BBOX.sur && lat <= BBOX.norte && lon >= BBOX.oeste && lon <= BBOX.este;
// Agente identificable y genérico; sin datos personales.
export const UA = "hangout-app-research/0.1 (investigacion de fuentes publicas; bajo volumen)";

export type Lugar = {
  id: string; catalogo: "principal" | "osm"; nombre: string | null; categoria: string | null; subcategoria: string | null;
  estado_uso: string; lat: number | null; lon: number | null; municipio_cve: string | null; sitio_web: string | null;
  redes: { valor: string }[]; registros_origen: { id: string; fuente: string; nombre: string | null }[];
};

export function leerNdjson<T = any>(ruta: string): T[] {
  return readFileSync(ruta, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

export function escribir(rel: string, contenido: string | object) {
  const ruta = join(SALIDA, rel);
  mkdirSync(dirname(ruta), { recursive: true });
  writeFileSync(ruta, typeof contenido === "string" ? contenido : JSON.stringify(contenido, null, 2));
  return ruta;
}
export const ndjson = (filas: object[]) => filas.map((f) => JSON.stringify(f)).join("\n") + (filas.length ? "\n" : "");

/** Catálogo consolidado (solo lectura): principal + OSM. */
export function catalogo(): Lugar[] {
  const p = leerNdjson(join(RAIZ, "data", "consolidated", "lugares.ndjson")).map((l) => ({ ...l, catalogo: "principal" as const }));
  const o = leerNdjson(join(RAIZ, "data", "consolidated", "osm", "lugares_osm.ndjson")).map((l) => ({ ...l, catalogo: "osm" as const }));
  return [...p, ...o];
}

/** GET con caché en disco: una sola descarga por URL durante la investigación. */
export async function obtener(url: string, archivo: string, opciones: { texto?: boolean; headers?: Record<string, string>; intentos?: number } = {}) {
  const ruta = join(SALIDA, "cache", archivo);
  if (existsSync(ruta)) return readFileSync(ruta, "utf8");
  let cuerpo = "";
  for (let intento = 1; ; intento++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": UA, ...opciones.headers }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      cuerpo = await r.text();
      break;
    } catch (e) {
      if (intento >= (opciones.intentos ?? 3) ||/^\d{3} /.test(String((e as Error).message))) throw e;
      await Bun.sleep(3000 * intento); // reintento solo ante errores de red
    }
  }
  mkdirSync(dirname(ruta), { recursive: true });
  writeFileSync(ruta, cuerpo);
  await Bun.sleep(1000); // cortesía: una petición por segundo como máximo
  return cuerpo;
}

/** robots.txt del dominio: reglas Disallow/Allow del grupo «*» (prefijos; sin comodines salvo «$» final ignorado). */
const robotsCache = new Map<string, { allow: string[]; disallow: string[] }>();
export async function permitidoPorRobots(url: string) {
  const u = new URL(url);
  let reglas = robotsCache.get(u.origin);
  if (!reglas) {
    reglas = { allow: [], disallow: [] };
    try {
      const r = await fetch(`${u.origin}/robots.txt`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) });
      if (r.ok && !/html/i.test(r.headers.get("content-type") ?? "")) {
        let grupo = false;
        for (const linea of (await r.text()).split("\n")) {
          const [k, ...v] = linea.split(":"); const clave = k!.trim().toLowerCase(), valor = v.join(":").trim();
          if (clave === "user-agent") grupo = valor === "*";
          else if (grupo && clave === "disallow" && valor) reglas.disallow.push(valor.replace(/\*.*$/, ""));
          else if (grupo && clave === "allow" && valor) reglas.allow.push(valor.replace(/\*.*$/, ""));
        }
      }
    } catch { /* sin robots.txt legible: se asume permitido */ }
    robotsCache.set(u.origin, reglas);
  }
  const ruta = u.pathname + u.search;
  const largo = (l: string[]) => Math.max(-1, ...l.filter((p) => ruta.startsWith(p)).map((p) => p.length));
  return largo(reglas.allow) >= largo(reglas.disallow);
}

/** Elementos schema.org Menu/MenuItem de los bloques JSON-LD de una página. */
export function menuJsonLd(html: string) {
  const items: { seccion: string | null; nombre: string; centavos: number; moneda: string | null }[] = [];
  const recorrer = (o: any, seccion: string | null) => {
    if (Array.isArray(o)) return o.forEach((x) => recorrer(x, seccion));
    if (!o || typeof o !== "object") return;
    const tipo = String(o["@type"] ?? "");
    if (tipo === "MenuSection") seccion = o.name ?? seccion;
    if (tipo === "MenuItem") {
      const oferta = Array.isArray(o.offers) ? o.offers[0] : o.offers;
      const precio = Number(oferta?.price ?? o.price);
      if (o.name && Number.isFinite(precio) && precio > 0)
        items.push({ seccion, nombre: String(o.name), centavos: Math.round(precio * 100), moneda: oferta?.priceCurrency ?? null });
    }
    for (const v of Object.values(o)) if (typeof v === "object") recorrer(v, seccion);
  };
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try { recorrer(JSON.parse(m[1]!), null); } catch { /* JSON-LD inválido: se ignora */ }
  }
  return items;
}

// ---------- Normalización experimental de horarios y precios (sin inventar: lo no interpretable queda en null) ----------

const DIAS: Record<string, string> = { lunes: "Mo", martes: "Tu", miercoles: "We", jueves: "Th", viernes: "Fr", sabado: "Sa", sabados: "Sa", domingo: "Su", domingos: "Su" };
const sinAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const RE_DIA = "(lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)";
const RE_HORA = "(\\d{1,2})(?:[:.](\\d{2}))?\\s*(a\\.?\\s?m\\.?|p\\.?\\s?m\\.?|h(?:rs?|oras)?\\.?)?";
const RE_TRAMO = new RegExp(`${RE_DIA}(?:\\s*(?:a|-|al)\\s*${RE_DIA})?\\s*(?:,|:)?\\s*(?:de|desde)?\\s*${RE_HORA}\\s*(?:a|-|hasta)\\s*(?:las\\s*)?${RE_HORA}`, "g");
const hh = (h: string, m: string | undefined, suf: string | undefined) => {
  let n = Number(h); const s = (suf ?? "").replace(/[\s.]/g, "");
  if (s === "pm" && n < 12) n += 12; if (s === "am" && n === 12) n = 0;
  return n > 24 || Number(m ?? 0) > 59 ? null : `${String(n).padStart(2, "0")}:${m ?? "00"}`;
};

/** Convierte un horario publicado en español a sintaxis opening_hours. `completo` = todo tramo con hora se interpretó. */
export function horarioEsAOsm(texto: string | null): { osm: string | null; completo: boolean } {
  if (!texto) return { osm: null, completo: false };
  const t = sinAcentos(texto);
  const tramos: string[] = [];
  for (const m of t.matchAll(RE_TRAMO)) {
    const [, d1, d2, h1, m1, s1, h2, m2, s2] = m;
    const a = hh(h1!, m1, s1 ?? (s2?.startsWith("p") && Number(h1) < Number(h2!) ? s2 : undefined)), b = hh(h2!, m2, s2);
    if (!a || !b) continue;
    tramos.push(`${DIAS[d1!]}${d2 ? "-" + DIAS[d2] : ""} ${a}-${b}`);
  }
  const horasEnTexto = (t.match(/\d{1,2}(?:[:.]\d{2})?\s*(?:h|hrs|horas|am|pm|a\.m|p\.m)/g) ?? []).length;
  return { osm: tramos.length ? tramos.join("; ") : null, completo: tramos.length > 0 && tramos.length * 2 >= horasEnTexto };
}

/** Importes «$80», «$1,250.00» con su etiqueta (texto previo de la misma línea), en centavos enteros. */
export function importes(texto: string) {
  const res: { etiqueta: string; original: string; centavos: number }[] = [];
  for (const linea of texto.split(/\n|<br\s*\/?>|;|\|/)) {
    let fin = 0; // la etiqueta de cada importe es el texto entre el importe anterior y este
    for (const m of linea.matchAll(/\$\s?(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d{2}))?/g)) {
      const centavos = Number(m[1]!.replace(/,/g, "")) * 100 + Number(m[2] ?? 0);
      res.push({ etiqueta: linea.slice(fin, m.index).replace(/\s+/g, " ").trim().slice(-80), original: m[0], centavos });
      fin = m.index! + m[0].length;
    }
  }
  return res;
}

export const textoPlano = (html: string) => html.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
  .replace(/&aacute;/g, "á").replace(/&eacute;/g, "é").replace(/&iacute;/g, "í").replace(/&oacute;/g, "ó").replace(/&uacute;/g, "ú").replace(/&ntilde;/g, "ñ")
  .replace(/[ \t]+/g, " ").replace(/\n\s+/g, "\n").trim();

/** Lugar más cercano del catálogo con nombre compatible; nivel según distancia y similitud. */
export function emparejar(candidatos: Lugar[], p: { lat: number; lon: number; nombre: string }, radioM = 400) {
  let mejor: { lugar: Lugar; distancia_m: number; similitud: number; nivel: "confiable" | "probable" } | null = null;
  for (const l of candidatos) {
    if (l.lat == null || l.lon == null) continue;
    const d = distanciaM(p, { lat: l.lat, lon: l.lon });
    if (d > radioM) continue;
    const s = similitudNombre(p.nombre, l.nombre).similitud;
    if (s < 0.5) continue;
    const nivel = d <= 150 && s >= 0.6 ? "confiable" : "probable";
    const puntaje = s - d / 1000;
    if (!mejor || puntaje > mejor.similitud - mejor.distancia_m / 1000)
      mejor = { lugar: l, distancia_m: Math.round(d), similitud: s, nivel };
  }
  return mejor;
}
