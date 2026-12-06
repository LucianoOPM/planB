// All The Places (CC0): descarga parcial por spider, recorte a la zona y emparejamiento con el catálogo.
// Uso: bun research/enriquecimiento/atp.ts
import { catalogo, emparejar, enZona, escribir, ndjson, obtener, HOY } from "./comun.ts";

const RUN = "2026-11-28-13-32-35"; // runs/latest.json consultado el 2026-12-05
const BASE = `https://alltheplaces-data.openaddresses.io/runs/${RUN}`;
// Spiders globales cuyas marcas aparecen en el catálogo (auditoría de cobertura §9) y que podrían incluir México.
const GLOBALES = ["subway", "dairy_queen", "mcdonalds_latin_america", "mcdonalds", "applebees", "chilis", "hooters", "papa_johns",
  "popeyes", "el_pollo_loco", "wingstop", "little_caesars_us", "churchs_chicken_us", "chuck_e_cheese", "amf_bowling", "cinemark", "starbucks_us"];

// Spiders cuyo giro es de Plan B, con las subcategorías compatibles; los demás (bancos, farmacias, pinturas, autos,
// supermercados, lockers) se cuentan pero no se emparejan: su coincidencia por nombre produce falsos positivos.
const COMIDA = ["comida_rapida", "restaurante", "cafeteria_neveria", "heladeria"];
const RELEVANTES: Record<string, string[]> = {
  burger_king_mx: COMIDA, dominos_pizza_mx: COMIDA, pizza_hut_mx: COMIDA, wingstop_mx: COMIDA, dairy_queen: COMIDA,
  mcdonalds_latin_america: COMIDA, subway: COMIDA, krispy_kreme_mx: COMIDA, benedettis_pizza_mx: COMIDA, bisquets_obregon_mx: COMIDA,
  cafe_punta_del_cielo_mx: COMIDA, applebees: COMIDA, chilis: COMIDA, hooters: COMIDA, papa_johns: COMIDA, popeyes: COMIDA,
  el_pollo_loco: COMIDA, wingstop: COMIDA, little_caesars_us: COMIDA, churchs_chicken_us: COMIDA, starbucks_us: COMIDA,
  cinemex_mx: ["cine"], cinemark: ["cine"], liverpool_mx: ["tienda_departamental", "centro_comercial"],
  chuck_e_cheese: ["arcade", "parque_diversiones"], amf_bowling: ["boliche"],
};

const resultados: { spider: string; features: number }[] = JSON.parse(await obtener(`${BASE}/stats/_results.json`, "atp/_results.json")).results;
const spiders = [...new Set([...resultados.filter((r) => /_mx$/.test(r.spider) && r.features > 0).map((r) => r.spider), ...GLOBALES])];

const lugares = catalogo().filter((l) => l.estado_uso !== "excluido");
const filas: any[] = [];
const porSpider: Record<string, { total: number; zona: number; con_horario: number }> = {};
for (const spider of spiders) {
  let gj: any;
  try { gj = JSON.parse(await obtener(`${BASE}/output/${spider}.geojson`, `atp/${spider}.geojson`)); }
  catch (e) { console.error(spider, String(e)); continue; }
  const zona = (gj.features ?? []).filter((f: any) => f.geometry?.type === "Point" && enZona(f.geometry.coordinates[1], f.geometry.coordinates[0]));
  porSpider[spider] = { total: gj.features?.length ?? 0, zona: zona.length, con_horario: zona.filter((f: any) => f.properties.opening_hours).length };
  for (const f of zona) {
    const p = f.properties, [lon, lat] = f.geometry.coordinates;
    const nombre = p.name ?? p.brand ?? "";
    const subcats = RELEVANTES[spider];
    const cand = subcats ? lugares.filter((l) => subcats.includes(l.subcategoria ?? "")) : [];
    const m = subcats ? emparejar(cand, { lat, lon, nombre: p.brand ?? nombre }) ?? emparejar(cand, { lat, lon, nombre }) : null;
    filas.push({
      fuente: "alltheplaces", spider, ref: p.ref ?? null, atp_id: f.id ?? null, nombre, marca: p.brand ?? null, marca_wikidata: p["brand:wikidata"] ?? null,
      lat, lon, direccion: [p["addr:street_address"] ?? p["addr:full"], p["addr:city"]].filter(Boolean).join(", ") || null,
      horario_original: p.opening_hours ?? null, sitio_web: p.website ?? null,
      lugar_id: m?.lugar.id ?? null, lugar_nombre: m?.lugar.nombre ?? null, catalogo: m?.lugar.catalogo ?? null,
      subcategoria: m?.lugar.subcategoria ?? null, estado_uso: m?.lugar.estado_uso ?? null,
      coincidencia: m ? { nivel: m.nivel, distancia_m: m.distancia_m, similitud: m.similitud } : null,
      giro_plan_b: Boolean(subcats), licencia: "CC0-1.0", url: `${BASE}/output/${spider}.geojson`, fecha_obtencion: HOY, fecha_fuente: RUN.slice(0, 10),
    });
  }
}

const zonaSpiders = Object.entries(porSpider).filter(([, v]) => v.zona > 0);
const resumen = {
  run: RUN, spiders_consultados: spiders.length, spiders_con_zona: Object.fromEntries(zonaSpiders),
  features_zona: filas.length, features_zona_giro_plan_b: filas.filter((f) => f.giro_plan_b).length,
  con_horario_giro_plan_b: filas.filter((f) => f.giro_plan_b && f.horario_original).length, con_horario: filas.filter((f) => f.horario_original).length,
  emparejados: { confiable: filas.filter((f) => f.coincidencia?.nivel === "confiable").length, probable: filas.filter((f) => f.coincidencia?.nivel === "probable").length, sin: filas.filter((f) => !f.coincidencia).length },
  horarios_nuevos_confiables: filas.filter((f) => f.horario_original && f.coincidencia?.nivel === "confiable").length,
  horarios_nuevos_confiables_recomendables: filas.filter((f) => f.horario_original && f.coincidencia?.nivel === "confiable" && f.estado_uso === "recomendable").length,
};
escribir("atp/atp_zona.ndjson", ndjson(filas));
escribir("atp/resumen.json", resumen);
console.log(JSON.stringify(resumen, null, 2));
