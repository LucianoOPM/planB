// Vocabulario, correspondencias y reglas de estado de ARQUITECTURA.md §3.1 (aprobada el 2026-12-05).
// Funciones puras: se prueban en tests/normalizar.test.ts.

export type Estado = "recomendable" | "contextual" | "pendiente" | "excluido";
export type Actividad = { clave: string; tipo: "inferida" | "explicita"; evidencia: string };
/** Resultado de mapear una categoría original. `destino` es "categoria/subcategoria", o null si la categoría no es fiable. */
export type Mapeo =
  | { destino: string | null; pendiente?: string }
  | { excluido: string };

type Sub = { intereses: string[]; actividad: string | null; estado: Estado; motivoPendiente?: string };

const sub = (intereses: string[], actividad: string | null, estado: Estado, motivoPendiente?: string): Sub =>
  ({ intereses, actividad, estado, motivoPendiente });

const AIRE = ["aire_libre", "relajarse", "conocer_ciudad"];
const PATRI = ["conocer_ciudad", "arte_cultura"];

export const SUBCATEGORIAS: Record<string, Sub> = {
  "comida/restaurante": sub(["comer"], "comer", "recomendable"),
  "comida/mariscos": sub(["comer"], "comer", "recomendable"),
  "comida/tacos_antojitos": sub(["comer"], "comer", "recomendable"),
  "comida/comida_rapida": sub(["comer"], "comer", "recomendable"),
  "comida/otros_alimentos": sub(["comer"], "comer", "contextual"),
  "cafe_postres/cafeteria_neveria": sub(["comer", "relajarse"], "tomar_cafe_o_postre", "recomendable"),
  "cafe_postres/heladeria": sub(["comer", "relajarse"], "tomar_cafe_o_postre", "recomendable"),
  "cafe_postres/panaderia": sub(["comer"], "comprar_para_llevar", "contextual"),
  "cafe_postres/dulceria": sub(["comer"], "comprar_para_llevar", "contextual"),
  "cafe_postres/jugos": sub(["comer"], "comprar_para_llevar", "contextual"),
  "vida_nocturna/bar": sub(["noche", "divertirse"], "tomar_algo", "recomendable"),
  "vida_nocturna/antro": sub(["noche", "divertirse"], "bailar", "recomendable"),
  "cultura/museo": sub(["arte_cultura", "conocer_ciudad"], "visitar_exposicion", "recomendable"),
  "cultura/galeria": sub(["arte_cultura", "conocer_ciudad"], "visitar_exposicion", "recomendable"),
  "cultura/centro_cultural": sub(["arte_cultura", "conocer_ciudad"], "visitar_exposicion", "recomendable"),
  "cultura/teatro": sub(["arte_cultura", "eventos"], "ver_funcion", "contextual"),
  "cultura/recinto_espectaculos": sub(["arte_cultura", "eventos"], "ver_funcion", "contextual"),
  "cultura/auditorio": sub(["arte_cultura", "eventos"], "ver_funcion", "contextual"),
  "cultura/biblioteca": sub(["arte_cultura", "relajarse"], "leer", "contextual"),
  "entretenimiento/cine": sub(["divertirse"], "ver_pelicula", "recomendable"),
  "entretenimiento/boliche": sub(["divertirse"], "jugar", "recomendable"),
  "entretenimiento/billar": sub(["divertirse"], "jugar", "recomendable"),
  "entretenimiento/parque_diversiones": sub(["divertirse"], "visitar", "recomendable"),
  "entretenimiento/zoologico": sub(["divertirse"], "visitar", "recomendable"),
  "entretenimiento/arcade": sub(["divertirse"], "jugar", "contextual"),
  "entretenimiento/otros": sub(["divertirse"], null, "pendiente", "categoria_ambigua"),
  "entretenimiento/salon_eventos": sub(["eventos"], null, "pendiente", "sin_actividad_publica"),
  "deporte/gimnasio": sub(["deporte"], "ejercitarse", "contextual"),
  "deporte/clases": sub(["deporte"], "ejercitarse", "contextual"),
  "deporte/club_deportivo": sub(["deporte"], "ejercitarse", "contextual"),
  "deporte/instalacion_deportiva": sub(["deporte"], "ejercitarse", "contextual"),
  "deporte/estadio": sub(["deporte", "eventos"], "asistir_a_partido", "contextual"),
  "aire_libre/parque": sub(AIRE, "pasear", "recomendable"),
  "aire_libre/plaza": sub(AIRE, "pasear", "recomendable"),
  "aire_libre/playa": sub(AIRE, "pasear", "recomendable"),
  "aire_libre/malecon": sub(AIRE, "pasear", "recomendable"),
  "aire_libre/area_natural": sub(AIRE, "pasear", "recomendable"),
  "aire_libre/marina_muelle": sub(AIRE, "pasear", "recomendable"),
  "patrimonio/monumento": sub(PATRI, "visitar", "recomendable"),
  "patrimonio/sitio_historico": sub(PATRI, "visitar", "recomendable"),
  "patrimonio/zona_arqueologica": sub(PATRI, "visitar", "recomendable"),
  "patrimonio/templo": sub(PATRI, "visitar", "pendiente", "templo_sin_respaldo_patrimonial"),
  "compras/centro_comercial": sub(["compras", "conocer_ciudad"], "recorrer", "recomendable"),
  "compras/mercado": sub(["compras", "conocer_ciudad"], "recorrer", "recomendable"),
  "compras/tienda_departamental": sub(["compras"], "comprar", "contextual"),
  "compras/libreria": sub(["compras", "arte_cultura"], "comprar", "contextual"),
  "compras/artesanias_arte": sub(["compras", "arte_cultura"], "comprar", "contextual"),
  "bienestar/spa": sub(["relajarse"], "relajarse", "pendiente", "categoria_ambigua"),
};

// ---------- DENUE (SCIAN 2018) ----------

const DENUE: Record<string, string> = {};
const asignar = (tabla: Record<string, string>, claves: string[], destino: string) => {
  for (const c of claves) tabla[c] = destino;
};
asignar(DENUE, ["722511"], "comida/restaurante");
asignar(DENUE, ["722512"], "comida/mariscos");
asignar(DENUE, ["722513", "722514"], "comida/tacos_antojitos");
asignar(DENUE, ["722516", "722517"], "comida/comida_rapida");
asignar(DENUE, ["722518", "722519", "722330"], "comida/otros_alimentos");
asignar(DENUE, ["722515"], "cafe_postres/cafeteria_neveria");
asignar(DENUE, ["461170", "311520"], "cafe_postres/heladeria");
asignar(DENUE, ["311812"], "cafe_postres/panaderia");
asignar(DENUE, ["461160"], "cafe_postres/dulceria");
asignar(DENUE, ["722412"], "vida_nocturna/bar");
asignar(DENUE, ["722411"], "vida_nocturna/antro");
asignar(DENUE, ["712111", "712112"], "cultura/museo");
asignar(DENUE, ["711112", "711311", "711312"], "cultura/recinto_espectaculos");
asignar(DENUE, ["519212"], "cultura/biblioteca");
asignar(DENUE, ["512130"], "entretenimiento/cine");
asignar(DENUE, ["713950"], "entretenimiento/boliche");
asignar(DENUE, ["713991"], "entretenimiento/billar");
asignar(DENUE, ["713120"], "entretenimiento/arcade");
asignar(DENUE, ["713112", "713113", "713114"], "entretenimiento/parque_diversiones");
asignar(DENUE, ["713998", "713999"], "entretenimiento/otros");
asignar(DENUE, ["713943", "713944"], "deporte/gimnasio");
asignar(DENUE, ["713941", "713910", "713992"], "deporte/club_deportivo");
asignar(DENUE, ["611621", "611622"], "deporte/clases");
asignar(DENUE, ["713930"], "aire_libre/marina_muelle");
asignar(DENUE, ["712120"], "patrimonio/sitio_historico");
asignar(DENUE, ["813210"], "patrimonio/templo");
asignar(DENUE, ["462210"], "compras/tienda_departamental");
asignar(DENUE, ["465312"], "compras/libreria");
asignar(DENUE, ["465915", "466313"], "compras/artesanias_arte");
asignar(DENUE, ["812120"], "bienestar/spa");

export function mapearDenue(scian: string): Mapeo | null {
  if (scian.startsWith("721")) return { excluido: "hospedaje" };
  if (scian === "713291" || scian === "713299") return { excluido: "apuestas" };
  if (scian === "531113") return { excluido: "salon_eventos" };
  if (scian === "722310" || scian === "722320") return { excluido: "no_publico" };
  const destino = DENUE[scian];
  return destino ? { destino } : null;
}

// ---------- Overture (taxonomy.primary y hierarchy) ----------

const en = (v: string, ...lista: string[]) => lista.includes(v);

export function mapearOverture(t: string, jerarquia: string[]): Mapeo | null {
  const l1 = jerarquia[0], l2 = jerarquia[1];
  if (en(t, "betting_center", "lottery_vendor")) return { excluido: "apuestas" };
  if (l1 === "lodging") return { excluido: "hospedaje" };
  // Categorías que no establecen con claridad el tipo de lugar; en la zona incluyen academias, estudios,
  // oficinas públicas y clubes sociales («casino» también nombra clubes en México). Pendiente, no excluido.
  if (en(t, "casino", "adult_entertainment_venue") || en(l2, "sport_league", "sport_team"))
    return { destino: null, pendiente: "clasificacion_dudosa_overture" };
  if (t === "seafood_restaurant") return { destino: "comida/mariscos" };
  if (t === "taco_restaurant") return { destino: "comida/tacos_antojitos" };
  if (en(t, "fast_food_restaurant", "burger_restaurant", "pizza_restaurant", "chicken_restaurant",
    "hot_dog_restaurant", "chicken_wings_restaurant")) return { destino: "comida/comida_rapida" };
  if (t === "food_truck_stand") return { destino: "comida/otros_alimentos" };
  if (l2 === "restaurant" || en(t, "diner", "sandwich_shop", "tapas_bar", "gastropub", "delicatessen"))
    return { destino: "comida/restaurante" };
  if (en(t, "cafe", "coffee_shop", "tea_room")) return { destino: "cafe_postres/cafeteria_neveria" };
  if (en(t, "ice_cream_shop", "frozen_yogurt_shop", "gelato_shop", "shaved_ice_shop"))
    return { destino: "cafe_postres/heladeria" };
  if (t === "bakery") return { destino: "cafe_postres/panaderia" };
  if (en(t, "dessert_shop", "cupcake_shop", "donut_shop", "chocolatier", "candy_store"))
    return { destino: "cafe_postres/dulceria" };
  if (en(t, "smoothie_juice_bar", "bubble_tea_shop")) return { destino: "cafe_postres/jugos" };
  if (l2 === "alcoholic_beverage_venue") return { destino: "vida_nocturna/bar" };
  if (en(t, "dance_club", "salsa_club")) return { destino: "vida_nocturna/antro" };
  if (l2 === "museum") return { destino: "cultura/museo" };
  if (t === "art_gallery") return { destino: "cultura/galeria" };
  if (en(t, "theatre_venue", "performing_arts_venue", "comedy_club", "auditorium"))
    return { destino: "cultura/recinto_espectaculos" };
  if (t === "cultural_center") return { destino: "cultura/centro_cultural" };
  if (en(t, "music_venue", "event_venue")) return { destino: "entretenimiento/salon_eventos" };
  if (t === "movie_theater") return { destino: "entretenimiento/cine" };
  if (t === "bowling_alley") return { destino: "entretenimiento/boliche" };
  if (t === "pool_billiards") return { destino: "entretenimiento/billar" };
  if (t === "arcade") return { destino: "entretenimiento/arcade" };
  if (en(t, "amusement_park", "water_park", "circus_venue", "atv_recreation_park", "ice_skating_rink", "fairgrounds"))
    return { destino: "entretenimiento/parque_diversiones" };
  if (t === "zoo") return { destino: "entretenimiento/zoologico" };
  if (t === "arts_and_entertainment") return { destino: "entretenimiento/otros" };
  if (en(t, "gym", "boot_camp", "fitness_trainer")) return { destino: "deporte/gimnasio" };
  if (en(t, "stadium_arena", "soccer_stadium")) return { destino: "deporte/estadio" };
  if (en(t, "dance_studio", "yoga_studio", "pilates_studio", "martial_arts_club", "boxing_class",
    "gymnastics_center", "cycling_class", "swimming_instructor", "scuba_diving_center"))
    return { destino: "deporte/clases" };
  if (en(l2, "sport_or_fitness_facility", "sport_or_recreation_club") || t === "sports_and_recreation")
    return { destino: "deporte/instalacion_deportiva" };
  if (en(t, "park", "playground", "hiking_trail")) return { destino: "aire_libre/parque" };
  if (t === "beach") return { destino: "aire_libre/playa", pendiente: "categoria_ruidosa_overture" };
  if (en(t, "nature_reserve", "lake", "river", "mountain")) return { destino: "aire_libre/area_natural" };
  if (en(t, "marina", "pier")) return { destino: "aire_libre/marina_muelle" };
  if (en(t, "monument", "lighthouse")) return { destino: "patrimonio/monumento" };
  if (t === "historic_site") return { destino: "patrimonio/sitio_historico", pendiente: "categoria_ruidosa_overture" };
  if (en(l2, "place_of_worship", "religious_organization")) return { destino: "patrimonio/templo" };
  if (t === "shopping_mall") return { destino: "compras/centro_comercial" };
  if (en(t, "flea_market", "farmers_market")) return { destino: "compras/mercado" };
  if (t === "department_store") return { destino: "compras/tienda_departamental" };
  if (t === "bookstore") return { destino: "compras/libreria" };
  if (en(t, "gift_shop", "antique_store")) return { destino: "compras/artesanias_arte" };
  if (en(t, "spa", "day_spa")) return { destino: "bienestar/spa" };
  return null;
}

// ---------- OSM (solo capa horizontal) ----------

export function mapearOsm(tags: Record<string, string>): Mapeo | null {
  const { leisure, historic, tourism, natural, place, boundary, name } = tags;
  if (leisure === "stadium") return { destino: "deporte/estadio" };
  if (en(leisure ?? "", "pitch", "track", "sports_centre")) return { destino: "deporte/instalacion_deportiva" };
  if (en(leisure ?? "", "park", "garden", "playground")) return { destino: "aire_libre/parque" };
  if (place === "square" || leisure === "bandstand") return { destino: "aire_libre/plaza" };
  if (natural === "beach") return { destino: "aire_libre/playa" };
  if (leisure === "nature_reserve" || boundary === "protected_area") return { destino: "aire_libre/area_natural" };
  if (leisure === "marina") return { destino: "aire_libre/marina_muelle" };
  if (en(historic ?? "", "monument", "memorial") || tourism === "artwork") return { destino: "patrimonio/monumento" };
  if (historic === "archaeological_site") return { destino: "patrimonio/zona_arqueologica" };
  if (historic || tourism === "attraction") return { destino: "patrimonio/sitio_historico" };
  if (en(natural ?? "", "water", "wetland", "wood") && name) return { destino: "aire_libre/area_natural" };
  return null;
}

const DEPORTES: Record<string, string> = {
  soccer: "practicar_futbol", baseball: "practicar_beisbol", basketball: "practicar_basquetbol",
  tennis: "practicar_tenis", volleyball: "practicar_voleibol", beachvolleyball: "practicar_voleibol_playa",
  american_football: "practicar_futbol_americano", archery: "practicar_tiro_con_arco",
  swimming: "nadar", athletics: "correr", running: "correr", skateboard: "patinar",
};

/** Actividades respaldadas por la etiqueta `sport` de OSM (tipo explícito). */
export function actividadesOsm(tags: Record<string, string>): Actividad[] {
  if (!tags.sport) return [];
  return tags.sport.split(";").map((v) => v.trim()).filter(Boolean).map((v) => ({
    clave: DEPORTES[v] ?? "practicar_deporte", tipo: "explicita" as const, evidencia: `sport=${v}`,
  }));
}

// ---------- SIC (por tabla) ----------

const SIC: Record<string, string> = {
  museo: "cultura/museo", teatro: "cultura/teatro", centro_cultural: "cultura/centro_cultural",
  galeria: "cultura/galeria", auditorio: "cultura/auditorio", comp_cine: "entretenimiento/cine",
  otra_bib: "cultura/biblioteca", rnbp: "cultura/biblioteca", libreria: "compras/libreria",
  casa_artesania: "compras/artesanias_arte", catedral: "patrimonio/templo",
  zona_arqueologica: "patrimonio/zona_arqueologica",
};
/** Tablas del SIC que son eventos: alimentan la agenda, no el catálogo de lugares. */
export const SIC_EVENTOS = ["festival", "feria_libro"];

export function mapearSic(tabla: string): Mapeo | null {
  const destino = SIC[tabla];
  return destino ? { destino } : null;
}

/** Subcategorías costeras a las que se aplica la tolerancia geográfica (playas, malecones, marinas y muelles). */
export const COSTERAS = ["aire_libre/playa", "aire_libre/malecon", "aire_libre/marina_muelle"];
export const esCostero = (m: Mapeo | null) => !!m && "destino" in m && !!m.destino && COSTERAS.includes(m.destino);

const MUNICIPIOS_TEXTO: Record<string, string> = {
  TAMPICO: "038", "CIUDAD MADERO": "009", MADERO: "009", "CD MADERO": "009", "CD. MADERO": "009", ALTAMIRA: "003",
};
/** CVE_MUN de la zona según el texto de municipio o localidad de la fuente (coincidencia exacta; «Tampico Alto» no cuenta). */
export const municipioPorTexto = (t: string | null) => MUNICIPIOS_TEXTO[sinAcentos(t ?? "")] ?? null;

// ---------- Nombre ----------

function sinAcentos(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().trim();
}

/** Nombre vacío, «SIN NOMBRE» o igual a la etiqueta de la categoría original. */
export function motivoNombre(nombre: string | null, etiquetaCategoria?: string | null): string | null {
  const n = sinAcentos(nombre ?? "");
  if (!n) return "sin_nombre";
  if (n.includes("SIN NOMBRE")) return "nombre_generico";
  if (etiquetaCategoria && n === sinAcentos(etiquetaCategoria)) return "nombre_generico";
  return null;
}

/** Palabras que sugieren un sitio no público; hay falsos positivos («LA OFICINA BAR»), por eso solo manda a pendiente. */
export const PALABRAS_NO_PUBLICO = /(CEDIS|COBRANZA|BODEGA|OFICINA|ALMACEN)/;
export const pareceNoPublico = (nombre: string | null) => PALABRAS_NO_PUBLICO.test(sinAcentos(nombre ?? ""));

// ---------- Estado de uso ----------

export type EntradaEstado = {
  mapeo: Mapeo;
  ubicacion: "ok" | "sin_coordenadas" | "fuera_de_zona";
  motivoNombre: string | null;
  nombre: string | null;
  /** Motivos de pendiente propios de la fuente (confianza baja, acceso restringido…). */
  pendientesFuente?: string[];
  /** Respaldo patrimonial explícito (SIC catedral). */
  respaldo?: string | null;
};

/**
 * Reúne todos los motivos aplicables, en orden fijo: exclusión, ubicación, nombre, palabras, categoría, fuente, subcategoría.
 * Estado final determinista: excluido si hay exclusión; si no, pendiente si hay algún motivo de pendiente;
 * si no, el estado por defecto de la subcategoría (o recomendable con respaldo).
 */
export function decidirEstado(e: EntradaEstado): { estado: Estado; motivos: string[] } {
  const exclusion = "excluido" in e.mapeo ? e.mapeo.excluido : null;
  const pendientes: string[] = [];
  if (e.ubicacion !== "ok") pendientes.push(e.ubicacion);
  if (e.motivoNombre) pendientes.push(e.motivoNombre);
  if (pareceNoPublico(e.nombre)) pendientes.push("posible_no_publico");
  if (!("excluido" in e.mapeo) && e.mapeo.pendiente) pendientes.push(e.mapeo.pendiente);
  pendientes.push(...(e.pendientesFuente ?? []));
  let base: { estado: Estado; motivo: string } | null = null;
  if (!("excluido" in e.mapeo) && e.mapeo.destino) {
    const s = SUBCATEGORIAS[e.mapeo.destino];
    if (!s) throw new Error(`Subcategoría sin definir: ${e.mapeo.destino}`);
    if (s.estado !== "pendiente") base = { estado: s.estado, motivo: "subcategoria" };
    else if (e.respaldo) base = { estado: "recomendable", motivo: e.respaldo };
    else pendientes.push(s.motivoPendiente ?? "subcategoria");
  }
  if (exclusion) return { estado: "excluido", motivos: [exclusion, ...pendientes] };
  if (pendientes.length) return { estado: "pendiente", motivos: pendientes };
  if (!base) throw new Error("Registro sin categoría ni motivo de pendiente");
  return { estado: base.estado, motivos: [base.motivo] };
}

/** Categoría, intereses y actividad inferida a partir del destino. */
export function clasificar(mapeo: Mapeo, evidencia: string) {
  if ("excluido" in mapeo || !mapeo.destino) return { categoria: null, subcategoria: null, intereses: [] as string[], actividades: [] as Actividad[] };
  const [categoria, subcategoria] = mapeo.destino.split("/");
  const s = SUBCATEGORIAS[mapeo.destino];
  if (!s) throw new Error(`Subcategoría sin definir: ${mapeo.destino}`);
  const actividades: Actividad[] = s.actividad
    ? [{ clave: s.actividad, tipo: "inferida", evidencia }]
    : [];
  return { categoria, subcategoria, intereses: [...s.intereses], actividades };
}
