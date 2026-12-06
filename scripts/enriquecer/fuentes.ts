// Normalización del enriquecimiento disponible: horarios de All The Places y OSM, horarios y precios del SIC.
// Funciones puras sobre datos ya leídos (la lectura de archivos está en main.ts). Cada fila sale con el formato de la
// tabla destino (columnas de src/db/schema.ts) y se asocia a un registro de origen del catálogo, nunca a un id de lugar.
// Todo lo que no cumple, queda en `descartes` con su motivo; nada se completa ni se infiere.
import type { Match } from "../../src/db/schema";
import type { Semana } from "../../src/db/semana";
import { evaluarPunto, resolverConflictos, type LugarCatalogo, type Resultado } from "./coincidencia";
import { horarioEsAOpeningHours, parsearOpeningHours } from "./horarios";

type Contexto = Record<string, unknown>; // datos para revisar a mano; el importador no los guarda
export type FilaHorario = {
  place_record_id: string | null; osm_record_id: string | null; week: Semana; original_text: string; match: Match;
  source_id: string; source_ref: string; source_url: string; source_date: string | null; checked_on: string; contexto: Contexto;
};
export type FilaPrecio = {
  place_record_id: string; kind: "publicado"; min_cents: number; max_cents: number; currency: "MXN"; unit: "persona"; condition: string | null;
  original_text: string; match: Match; source_id: string; source_ref: string; source_url: string; source_date: string | null; checked_on: string; contexto: Contexto;
};
export type Descarte = { fuente: string; ref: string; motivo: string; detalle?: unknown };
export type Obtenido = { fecha: string; corrida?: string };

export type LugarPrincipal = LugarCatalogo & { estado_uso: string; registros: string[] };

// ---------- All The Places ----------

/** Spiders de giro Plan B y las subcategorías del catálogo con las que pueden coincidir; el resto (bancos, farmacias…) no se usa. */
const COMIDA = ["comida_rapida", "restaurante", "cafeteria_neveria", "heladeria"];
export const GIROS_ATP: Record<string, string[]> = {
  burger_king_mx: COMIDA, dominos_pizza_mx: COMIDA, pizza_hut_mx: COMIDA, wingstop_mx: COMIDA, dairy_queen: COMIDA,
  mcdonalds_latin_america: COMIDA, subway: COMIDA, krispy_kreme_mx: COMIDA, benedettis_pizza_mx: COMIDA, bisquets_obregon_mx: COMIDA,
  cafe_punta_del_cielo_mx: COMIDA, applebees: COMIDA, chilis: COMIDA, hooters: COMIDA, papa_johns: COMIDA, popeyes: COMIDA,
  el_pollo_loco: COMIDA, wingstop: COMIDA, little_caesars_us: COMIDA, churchs_chicken_us: COMIDA, starbucks_us: COMIDA,
  cinemex_mx: ["cine"], cinemark: ["cine"], liverpool_mx: ["tienda_departamental", "centro_comercial"],
  chuck_e_cheese: ["arcade", "parque_diversiones"], amf_bowling: ["boliche"],
};
export const BBOX = { oeste: -98.3435, este: -97.7729, sur: 22.2069, norte: 22.8045 }; // los tres municipios (VIABILIDAD §10)
const enBbox = (lat: number, lon: number) => lat >= BBOX.sur && lat <= BBOX.norte && lon >= BBOX.oeste && lon <= BBOX.este;

/** ATP trae sucursales con coordenadas de la zona y dirección de otro estado: si la dirección declara otro código postal, no se usa. */
export function codigoPostal(texto: string | null, postcode: string | null) {
  return postcode ?? /\bc\.?\s?p\.?\s*(\d{5})\b/i.exec(texto ?? "")?.[1] ?? null;
}

type FeatureAtp = { geometry?: { type: string; coordinates: [number, number] }; properties: Record<string, any> };
export type EvaluacionAtp = { id: string; nombre: string; direccion: string | null; telefono: string | null; horario: string; resultado: Resultado };

export function normalizarAtp(spiders: Record<string, FeatureAtp[]>, o: Obtenido, catalogo: LugarPrincipal[]) {
  const filas: FilaHorario[] = [], descartes: Descarte[] = [], evaluadas: (EvaluacionAtp & { week: Semana; spider: string; ref: string })[] = [];
  const conteo = { features: 0, en_zona: 0, con_horario: 0 };
  for (const [spider, features] of Object.entries(spiders)) {
    for (const f of features) {
      conteo.features++;
      if (f.geometry?.type !== "Point") continue;
      const [lon, lat] = f.geometry.coordinates;
      if (!enBbox(lat, lon)) continue;
      conteo.en_zona++;
      const p = f.properties, ref = p.ref ?? null, id = `${spider}:${ref}`;
      if (ref == null) { descartes.push({ fuente: "alltheplaces", ref: `${spider}:?`, motivo: "sin_referencia" }); continue; }
      if (!p.opening_hours) { descartes.push({ fuente: "alltheplaces", ref: id, motivo: "sin_horario", detalle: { nombre: p.name } }); continue; }
      conteo.con_horario++;
      let week: Semana;
      try { week = parsearOpeningHours(p.opening_hours, "cerrado"); }
      catch (e) { descartes.push({ fuente: "alltheplaces", ref: id, motivo: "horario_no_soportado", detalle: { horario: p.opening_hours, error: (e as Error).message } }); continue; }
      const direccion = p["addr:full"] ?? p["addr:street_address"] ?? null, cp = codigoPostal(direccion, p["addr:postcode"] ?? null);
      if (cp && !cp.startsWith("89")) { descartes.push({ fuente: "alltheplaces", ref: id, motivo: "direccion_fuera_de_la_zona", detalle: { direccion, cp } }); continue; }
      const punto = { lat, lon, nombre: p.name ?? p.brand ?? "", marca: p.brand ?? null, telefonos: p.phone ? [p.phone] : [], direccion, cp };
      evaluadas.push({ id, spider, ref, nombre: punto.nombre, direccion, telefono: p.phone ?? null, horario: p.opening_hours, week, resultado: evaluarPunto(punto, catalogo, GIROS_ATP[spider] ?? []) });
    }
  }
  resolverConflictos(evaluadas);
  const base = `https://alltheplaces-data.openaddresses.io/runs/${o.corrida}`;
  const porId = new Map(catalogo.map((l) => [l.id, l]));
  for (const e of evaluadas) {
    const r = e.resultado;
    if (r.estado !== "confiable") {
      descartes.push({ fuente: "alltheplaces", ref: e.id, motivo: r.estado === "ambigua" ? `coincidencia_ambigua:${r.motivo}` : `sin_coincidencia:${r.motivo}`,
        detalle: { nombre: e.nombre, direccion: e.direccion, telefono: e.telefono, candidatos: r.candidatos.slice(0, 4).map((c) => ({ lugar: c.lugar.id, nombre: c.lugar.nombre, subcategoria: c.lugar.subcategoria, ...c.evidencia, regla: c.regla, contradicho: c.contradicho })) } });
      continue;
    }
    const lugar = porId.get(r.lugar.id)!;
    filas.push({
      place_record_id: lugar.ancla, osm_record_id: null, week: e.week, original_text: e.horario,
      match: { metodo: "proximidad_nombre", distancia_m: r.evidencia.distancia_m, similitud: r.evidencia.similitud, regla: r.regla, telefono: r.evidencia.telefono, direccion: r.evidencia.direccion },
      source_id: "alltheplaces", source_ref: e.id, source_url: `${base}/output/${e.spider}.geojson`, source_date: o.corrida?.slice(0, 10) ?? null, checked_on: o.fecha,
      contexto: { lugar_id: lugar.id, nombre_lugar: lugar.nombre, subcategoria: lugar.subcategoria, estado_uso: lugar.estado_uso, atp: { nombre: e.nombre, direccion: e.direccion, telefono: e.telefono } },
    });
  }
  return { filas, descartes, evaluadas, conteo };
}

// ---------- SIC: fichas ----------

const MESES: Record<string, string> = { enero: "01", febrero: "02", marzo: "03", abril: "04", mayo: "05", junio: "06", julio: "07", agosto: "08", septiembre: "09", octubre: "10", noviembre: "11", diciembre: "12" };
/** «17 de octubre del 2025, 14:38» → 2025-10-17; null si no se reconoce. */
export function fechaSic(t: string | null) {
  const m = /(\d{1,2}) de (\w+) del? (\d{4})/i.exec(t ?? "");
  const mes = m && MESES[m[2]!.toLowerCase()];
  return m && mes ? `${m[3]}-${mes}-${m[1]!.padStart(2, "0")}` : null;
}

export const textoPlano = (html: string) => html.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
  .replace(/&aacute;/g, "á").replace(/&eacute;/g, "é").replace(/&iacute;/g, "í").replace(/&oacute;/g, "ó").replace(/&uacute;/g, "ú").replace(/&ntilde;/g, "ñ")
  .replace(/[ \t]+/g, " ").replace(/\n\s+/g, "\n").trim();

/** Sección «Horarios y costos» de una ficha del SIC y su fecha de modificación. */
export function leerFicha(html: string) {
  const secciones = [...html.matchAll(/class="titulo_datoscomplemento">([^<]*)<\/div>([\s\S]*?)<\/div>/g)].map((m) => ({ titulo: m[1]!.trim(), texto: textoPlano(m[2]!) }));
  return {
    horariosYCostos: secciones.find((s) => /horario/i.test(s.titulo))?.texto ?? null,
    modificada: fechaSic(html.match(/Fecha de última modificación:\s*([^<]+)</)?.[1]?.trim() ?? null),
  };
}

/**
 * Precios publicados en las fichas del SIC, transcritos y revisados a mano: el texto libre no separa de forma fiable
 * la condición de cada importe. `fragmento` debe seguir apareciendo en la ficha; si la ficha cambió, el precio se
 * descarta (`ficha_cambio`) y hay que volver a revisarlo. Gratuidad solo cuando la ficha lo dice expresamente.
 * Condiciones sin estructura (p. ej. gratuidad con credencial) no se transcriben: el precio general sigue siendo válido.
 */
export const PRECIOS_SIC: { registro: string; fragmento: string; condicion: string | null; centavos: number }[] = [
  { registro: "sic:museo:1725", fragmento: "Entrada general: $80", condicion: "general", centavos: 8000 },
  { registro: "sic:museo:1725", fragmento: "Niños $20", condicion: "niño", centavos: 2000 },
  { registro: "sic:museo:2062", fragmento: "gratis para menores de 3 años", condicion: "menor de 3 años", centavos: 0 },
  { registro: "sic:museo:2062", fragmento: "de 3 a 12 solo pagan $20", condicion: "de 3 a 12 años", centavos: 2000 },
  { registro: "sic:museo:2062", fragmento: "mayores de 12 años $40", condicion: "mayor de 12 años", centavos: 4000 },
  { registro: "sic:museo:889", fragmento: "Entrada general: $80", condicion: "general", centavos: 8000 },
  { registro: "sic:museo:2547", fragmento: "Entrada libre", condicion: null, centavos: 0 },
];
const compacto = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

export function normalizarSic(fichas: Map<string, string>, registros: Map<string, LugarPrincipal>, o: Obtenido) {
  const horarios: FilaHorario[] = [], precios: FilaPrecio[] = [], descartes: Descarte[] = [];
  const conteo = { registros_sic: 0, fichas: 0, con_horarios_y_costos: 0 };
  const leidas = new Map<string, ReturnType<typeof leerFicha>>();
  for (const [registro, lugar] of [...registros].sort(([a], [b]) => a.localeCompare(b))) {
    conteo.registros_sic++;
    const html = fichas.get(registro);
    if (!html) { descartes.push({ fuente: "sic", ref: registro, motivo: "ficha_no_descargada" }); continue; }
    conteo.fichas++;
    const ficha = leerFicha(html); leidas.set(registro, ficha);
    if (!ficha.horariosYCostos) continue; // la ficha no publica horarios ni costos: no es un descarte, no hay dato
    conteo.con_horarios_y_costos++;
    const [, tabla, id] = registro.split(":");
    const url = `https://sic.cultura.gob.mx/ficha.php?table=${tabla}&table_id=${id}`;
    const comun = { source_id: "sic", source_ref: registro, source_url: url, source_date: ficha.modificada, checked_on: o.fecha };
    const ctx = { lugar_id: lugar.id, nombre_lugar: lugar.nombre, subcategoria: lugar.subcategoria, estado_uso: lugar.estado_uso };
    const t = horarioEsAOpeningHours(ficha.horariosYCostos);
    if (t.osm && t.completo) {
      try {
        horarios.push({ ...comun, place_record_id: registro, osm_record_id: null, week: parsearOpeningHours(t.osm, "desconocido"), original_text: ficha.horariosYCostos,
          match: { metodo: "identificador" }, contexto: { ...ctx, opening_hours: t.osm } });
      } catch (e) { descartes.push({ fuente: "sic", ref: registro, motivo: "horario_no_soportado", detalle: { texto: ficha.horariosYCostos, error: (e as Error).message } }); }
    } else if (/\d\s*(?:h|hrs|horas|a\.?m|p\.?m)\b|\d[:.]\d{2}/i.test(ficha.horariosYCostos)) {
      descartes.push({ fuente: "sic", ref: registro, motivo: "horario_no_interpretable", detalle: { texto: ficha.horariosYCostos } });
    }
  }
  for (const pr of PRECIOS_SIC) {
    const lugar = registros.get(pr.registro), ficha = leidas.get(pr.registro);
    if (!lugar || !ficha?.horariosYCostos || !compacto(ficha.horariosYCostos).includes(compacto(pr.fragmento))) {
      descartes.push({ fuente: "sic", ref: pr.registro, motivo: "ficha_cambio", detalle: { fragmento: pr.fragmento, condicion: pr.condicion } });
      continue;
    }
    const [, tabla, id] = pr.registro.split(":");
    precios.push({
      place_record_id: pr.registro, kind: "publicado", min_cents: pr.centavos, max_cents: pr.centavos, currency: "MXN", unit: "persona", condition: pr.condicion,
      original_text: pr.fragmento, match: { metodo: "identificador" }, source_id: "sic", source_ref: pr.registro,
      source_url: `https://sic.cultura.gob.mx/ficha.php?table=${tabla}&table_id=${id}`, source_date: ficha.modificada, checked_on: o.fecha,
      contexto: { lugar_id: lugar.id, nombre_lugar: lugar.nombre },
    });
  }
  return { horarios, precios, descartes, conteo };
}

// ---------- OSM ----------

/** Registros OSM que no deben recibir enriquecimiento aunque tengan horario (problema de calidad del catálogo, no corregido aquí). */
export const EXCLUIDOS_OSM: Record<string, string> = {
  "osm:node/13821613714": "«mi casa»: vivienda particular registrada como lugar recomendable; problema de calidad del catálogo pendiente de revisión",
};

type RegistroOsm = { id: string; nombre: string | null; horario_fuente: string | null; fecha_consulta: string; fecha_fuente: string | null };
export function normalizarOsm(registros: RegistroOsm[], enCatalogo: Map<string, { id: string; nombre: string | null }>) {
  const filas: FilaHorario[] = [], descartes: Descarte[] = [];
  for (const r of registros) {
    if (!r.horario_fuente) continue;
    const lugar = enCatalogo.get(r.id);
    if (!lugar) { descartes.push({ fuente: "osm", ref: r.id, motivo: "fuera_del_catalogo" }); continue; }
    if (EXCLUIDOS_OSM[r.id]) { descartes.push({ fuente: "osm", ref: r.id, motivo: "registro_excluido", detalle: { nombre: r.nombre, razon: EXCLUIDOS_OSM[r.id] } }); continue; }
    try {
      filas.push({
        place_record_id: null, osm_record_id: r.id, week: parsearOpeningHours(r.horario_fuente, "cerrado"), original_text: r.horario_fuente, match: { metodo: "identificador" },
        source_id: "osm", source_ref: r.id, source_url: `https://www.openstreetmap.org/${r.id.slice(4)}`, source_date: r.fecha_fuente?.slice(0, 10) ?? null, checked_on: r.fecha_consulta,
        contexto: { lugar_id: lugar.id, nombre_lugar: lugar.nombre },
      });
    } catch (e) { descartes.push({ fuente: "osm", ref: r.id, motivo: "horario_no_soportado", detalle: { horario: r.horario_fuente, error: (e as Error).message } }); }
  }
  return { filas, descartes };
}
