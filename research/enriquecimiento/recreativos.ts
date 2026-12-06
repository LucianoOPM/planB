// Precios y horarios publicados de recreación y cultura, revisados a mano en fuentes oficiales (2026-12-05).
// Solo valores leídos en la fuente; lo no publicado no se registra. Los del SIC se toman de sic_fichas.ts (ejecutarlo antes).
// Uso: bun research/enriquecimiento/recreativos.ts
import { join } from "node:path";
import { SALIDA, escribir, leerNdjson, ndjson, HOY } from "./comun.ts";

type Fila = {
  lugar_id: string | null; nombre: string; dato: "precio" | "horario"; valor_original: string;
  normalizado: { centavos: number; unidad: string; condicion: string | null } | { opening_hours: string };
  tipo_precio?: "publicado" | "gratuito_publicado"; fuente: string; url: string; limitaciones: string | null;
};
const OFICIAL = "sitio oficial del lugar";
const p = (lugar_id: string | null, nombre: string, original: string, centavos: number, unidad: string, condicion: string | null, fuente: string, url: string, limitaciones: string | null = null): Fila =>
  ({ lugar_id, nombre, dato: "precio", valor_original: original, normalizado: { centavos, unidad, condicion }, tipo_precio: centavos === 0 ? "gratuito_publicado" : "publicado", fuente, url, limitaciones });
const h = (lugar_id: string | null, nombre: string, original: string, opening_hours: string, fuente: string, url: string, limitaciones: string | null = null): Fila =>
  ({ lugar_id, nombre, dato: "horario", valor_original: original, normalizado: { opening_hours }, fuente, url, limitaciones });

const TURIBUS = "https://turibus.com.mx/tampico/circuitos/turibus-circuito-tampico";
const manuales: Fila[] = [
  // Turibus Tampico: sin registro en el catálogo (actividad sin lugar fijo; el punto de salida no está consolidado).
  p(null, "Turibus Circuito Tampico", "Adultos $130", 13000, "persona", "adulto", OFICIAL, TURIBUS, "Sin lugar en el catálogo"),
  p(null, "Turibus Circuito Tampico", "Adultos locales $110", 11000, "persona", "adulto residente local", OFICIAL, TURIBUS, "Sin lugar en el catálogo"),
  p(null, "Turibus Circuito Tampico", "Niños de 3 a 11 años e INAPAM $75", 7500, "persona", "niño de 3 a 11 años o INAPAM", OFICIAL, TURIBUS, "Sin lugar en el catálogo"),
  p(null, "Turibus Circuito Tampico", "Grupo de 10 personas $80 por persona", 8000, "persona", "grupo de 10 o más", OFICIAL, TURIBUS, "Sin lugar en el catálogo; existen tarifas promocionales en línea ($111 y $64) sin vigencia clara, no registradas"),
  h(null, "Turibus Circuito Tampico", "Martes a domingo de 11:00 a 19:00 (último recorrido 17:00)", "Tu-Su 11:00-19:00", OFICIAL, TURIBUS, "Sin lugar en el catálogo"),
  h("lugar-ac712bd4a425692e", "Altama City Center", "Lunes a domingo 11:00 a 21:00 (restaurantes hasta 24:00)", "Mo-Su 11:00-21:00", OFICIAL, "https://altama.mx", "Horario general de tiendas; los restaurantes del centro tienen su propio horario"),
  h("lugar-78312d7fcbaa36af", "Museo del Automóvil y el Transporte de Tampico (MATT)", "Martes a domingo 10:00 a 18:00", "Tu-Su 10:00-18:00", OFICIAL, "https://museomatt.mx/MATT/", "Coincide con la ficha del SIC"),
];

// Fichas del SIC con horario o importes (sección «Horarios y costos»).
const SIC = "Sistema de Información Cultural (SIC), ficha del lugar";
const sic: Fila[] = [];
const PRECIOS_SIC: Record<string, Fila[]> = {
  // Importes con su condición tal como los escribe la ficha (la extracción automática no separa bien las condiciones).
  "lugar-78312d7fcbaa36af": [["Entrada general: $80", 8000, "general"], ["Niños $20", 2000, "niño"]].map(([o, c, k]) => p("lugar-78312d7fcbaa36af", "MATT", o as string, c as number, "persona", k as string, SIC, "")),
  "lugar-9a4b0ede9046c0eb": [["Mayores de 12 años $40", 4000, "mayor de 12 años"], ["De 3 a 12 años $20", 2000, "de 3 a 12 años"], ["Gratis para menores de 3 años", 0, "menor de 3 años"]].map(([o, c, k]) => p("lugar-9a4b0ede9046c0eb", "Barco Museo del Niño", o as string, c as number, "persona", k as string, SIC, "")),
  "lugar-dd4b9565c0c90e6f": [p("lugar-dd4b9565c0c90e6f", "Museo de la Cultura Huasteca", "Entrada general: $80", 8000, "persona", "general", SIC, "", "La ficha menciona gratuidad con credencial para varios grupos y los domingos; condiciones no estructuradas")],
  "lugar-26d4a65fc6ff3deb": [p("lugar-26d4a65fc6ff3deb", "Museo de Geología", "Entrada libre", 0, "persona", null, SIC, "")],
};
for (const f of leerNdjson(join(SALIDA, "sic", "sic_fichas.ndjson"))) {
  if (f.horario_osm) sic.push(h(f.lugar_id, f.nombre, f.horarios_y_costos_original, f.horario_osm, SIC, f.url, `Ficha modificada: ${f.fecha_modificacion_ficha ?? "sin fecha"}`));
  for (const x of PRECIOS_SIC[f.lugar_id] ?? []) sic.push({ ...x, url: f.url, limitaciones: [x.limitaciones, `Ficha modificada: ${f.fecha_modificacion_ficha ?? "sin fecha"}`].filter(Boolean).join("; ") });
}

const filas = [...manuales, ...sic].map((f) => ({ ...f, fecha_obtencion: HOY, fecha_comprobacion: HOY }));
escribir("recreativos/precios_horarios.ndjson", ndjson(filas));
console.log(JSON.stringify({
  filas: filas.length,
  precios: filas.filter((f) => f.dato === "precio").length, horarios: filas.filter((f) => f.dato === "horario").length,
  lugares_con_precio: new Set(filas.filter((f) => f.dato === "precio" && f.lugar_id).map((f) => f.lugar_id)).size,
  lugares_con_horario: new Set(filas.filter((f) => f.dato === "horario" && f.lugar_id).map((f) => f.lugar_id)).size,
}, null, 2));
