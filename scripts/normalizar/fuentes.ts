// Normalizadores por fuente. Cada uno lee su crudo sin modificarlo y devuelve registros y conteos; no se cruzan fuentes.
import { readdirSync, readFileSync } from "node:fs";
import {
  actividadesOsm, clasificar, decidirEstado, esCostero, mapearDenue, mapearOsm, mapearOverture, mapearSic,
  motivoNombre, SIC_EVENTOS, type Mapeo,
} from "./catalogo";
import {
  asignarMunicipio, contar, coordenadas, decodificarLatin1, FECHA_CONSULTA, huella, INTERMEDIO, leerNdjson,
  parsearCsv, texto, ubicar, type Direccion, type Municipio, type Registro,
} from "./comun";

export const CVES_ZONA = ["003", "009", "038"];
/** Polígonos de la zona y del resto de municipios de Tamaulipas (para la tolerancia costera). */
export type Geo = { zona: Municipio[]; vecinos: Municipio[] };

export type Resultado = {
  fuente: string;
  edicion: string;
  registros: Registro[];
  /** Conteos de entrada y de lo que no se emite, para conciliar entrada = emitidos + no emitidos. */
  entrada: Record<string, number>;
  no_emitidos: Record<string, number>;
  sin_mapear: Record<string, number>;
  diagnostico: Record<string, unknown>;
  crudos: ReturnType<typeof huella>[];
  /** Registros crudos de ejemplo (antes de normalizar). */
  antes: Record<string, unknown>;
};

const direccion = (calle: string | null, numero: string | null, colonia: string | null, cp: string | null, libre?: string | null): Direccion => {
  const partes = [[calle, numero].filter(Boolean).join(" "), colonia, cp ? `CP ${cp}` : null].filter(Boolean);
  return { texto: libre ?? (partes.length ? partes.join(", ") : null), calle, numero, colonia, cp };
};

const lista = (...valores: unknown[]) => [...new Set(valores.map(texto).filter((v): v is string => !!v))];

/** Campos de estado y clasificación comunes a todas las fuentes. */
function estadoYClase(mapeo: Mapeo, evidencia: string, ubicacion: "ok" | "sin_coordenadas" | "fuera_de_zona",
  nombre: string | null, etiqueta: string | null, pendientesFuente: string[] = [], respaldo?: string | null) {
  const mn = motivoNombre(nombre, etiqueta);
  const { estado, motivos } = decidirEstado({ mapeo, ubicacion, motivoNombre: mn, nombre, pendientesFuente, respaldo });
  return { nombre_generico: mn !== null, ...clasificar(mapeo, evidencia), estado_uso: estado, motivos_estado: motivos };
}

// ---------- DENUE ----------

export function normalizarDenue(geo: Geo, ejemplos: string[]): Resultado {
  const municipios = geo.zona;
  const ruta = "data/raw/denue/denue_28_csv/conjunto_de_datos/denue_inegi_28_.csv";
  const [enc, ...filas] = parsearCsv(decodificarLatin1(readFileSync(ruta)));
  const i = Object.fromEntries(enc.map((c, k) => [c, k]));
  const entrada: Record<string, number> = { filas_csv: filas.length };
  const no_emitidos: Record<string, number> = {}, sin_mapear: Record<string, number> = {};
  const concordancia: Record<string, number> = {};
  const registros: Registro[] = [], antes: Record<string, unknown> = {};

  for (const f of filas) {
    if (f.length !== enc.length) { contar(no_emitidos, "fila_malformada"); continue; }
    const g = (c: string) => texto(f[i[c]]);
    const cveFuente = g("CVE_MUN")!;
    if (!CVES_ZONA.includes(cveFuente)) {
      contar(no_emitidos, "otro_municipio");
      // Diagnóstico del CRS: registros de otros municipios cuyo punto cae dentro de la zona.
      const c = coordenadas(g("LATITUD"), g("LONGITUD"));
      const cve = c && asignarMunicipio(c.lon, c.lat, municipios);
      if (cve) contar(concordancia, `otro_municipio->${cve}`);
      continue;
    }
    contar(entrada, "en_zona_por_CVE_MUN");
    const codigo = g("CODIGO_ACT")!, etiqueta = g("NOMBRE_ACT");
    const mapeo = mapearDenue(codigo);
    const u = ubicar(g("LATITUD"), g("LONGITUD"), municipios,
      esCostero(mapeo) ? { vecinos: geo.vecinos, municipioFuente: g("MUNICIPIO") } : null);
    contar(concordancia, `${cveFuente}->${u.municipio_cve ?? u.ubicacion}${u.municipio_metodo === "tolerancia_costera" ? " (tolerancia costera)" : ""}`);
    if (!mapeo) { contar(no_emitidos, "sin_mapear"); contar(sin_mapear, `${codigo} ${etiqueta}`); continue; }
    const id = g("ID")!, nombre = g("NOM_ESTAB");
    if (ejemplos.includes(id)) antes[`denue:${id}`] = Object.fromEntries(enc.filter((c) => c !== "CORREOELEC").map((c) => [c, f[i[c]]]));
    const numero = [g("NUMERO_EXT"), g("LETRA_EXT")].filter(Boolean).join(" ") || null;
    registros.push({
      id: `denue:${id}`, fuente: "denue", fuente_edicion: "2026-11", fecha_consulta: FECHA_CONSULTA, fecha_fuente: g("FECHA_ALTA"),
      nombre,
      categoria_original: { codigo, etiqueta },
      ...estadoYClase(mapeo, `SCIAN ${codigo}`, u.ubicacion, nombre, etiqueta),
      lat: u.lat, lon: u.lon, municipio_cve: u.municipio_cve, municipio_metodo: u.municipio_metodo, municipio_distancia_m: u.municipio_distancia_m, municipio_fuente: g("MUNICIPIO"),
      direccion: direccion([g("TIPO_VIAL"), g("NOM_VIAL")].filter(Boolean).join(" ") || null, numero,
        [g("TIPO_ASENT"), g("NOMB_ASENT")].filter(Boolean).join(" ") || null, g("COD_POSTAL")),
      telefonos: lista(g("TELEFONO")), sitio_web: g("WWW"), redes: [], horario_fuente: null,
      licencia: "Términos de Libre Uso de la Información del INEGI",
      atribucion: "Fuente: INEGI, Directorio Estadístico Nacional de Unidades Económicas (DENUE) 11/2026. Datos transformados; sin respaldo del INEGI.",
      extra: {
        CLEE: g("CLEE"), RAZ_SOCIAL: g("RAZ_SOCIAL"), PER_OCU: g("PER_OCU"), TIPOUNIECO: g("TIPOUNIECO"),
        TIPOCENCOM: g("TIPOCENCOM"), NOM_CENCOM: g("NOM_CENCOM"), NUM_LOCAL: g("NUM_LOCAL"),
        CVE_LOC: g("CVE_LOC"), LOCALIDAD: g("LOCALIDAD"), CVE_MUN_fuente: cveFuente,
      },
    });
  }
  return { fuente: "denue", edicion: "2026-11", registros, entrada, no_emitidos, sin_mapear,
    diagnostico: { concordancia_CVE_MUN_poligono: concordancia }, crudos: [huella(ruta)], antes };
}

// ---------- Overture ----------

export function normalizarOverture(geo: Geo, ejemplos: string[]): Resultado {
  const municipios = geo.zona;
  const edicion = "2026-11-18.0";
  const filas = leerNdjson(`${INTERMEDIO}/overture_${edicion}.ndjson`);
  const entrada: Record<string, number> = {};
  const no_emitidos: Record<string, number> = {}, sin_mapear: Record<string, number> = {};
  const registros: Registro[] = [], antes: Record<string, unknown> = {};
  const porLicencia: Record<string, number> = {}, costeros: Record<string, number> = {};

  for (const r of filas) {
    contar(entrada, `archivo_${r.archivo}`);
    const t: string | undefined = r.taxonomy?.primary;
    const jerarquia: string[] = r.taxonomy?.hierarchy ?? [];
    const mapeo = t ? mapearOverture(t, jerarquia) : null;
    const costero = esCostero(mapeo);
    const u = ubicar(r.lat, r.lon, municipios, costero ? { vecinos: geo.vecinos, municipioFuente: texto(r.addresses?.[0]?.locality) } : null);
    if (u.ubicacion !== "ok") { contar(no_emitidos, u.ubicacion); if (costero) contar(costeros, "fuera_sin_tolerancia"); continue; }
    if (costero && u.municipio_metodo === "tolerancia_costera") contar(costeros, "asignados_por_tolerancia");
    if (!t) { contar(no_emitidos, "sin_taxonomia"); continue; }
    if (!mapeo) { contar(no_emitidos, "sin_mapear"); contar(sin_mapear, t); continue; }
    if (ejemplos.includes(r.id)) antes[`overture:${r.id}`] = r;
    const fuentes: any[] = r.sources ?? [];
    const licencias = lista(...fuentes.map((s) => s.license));
    for (const l of licencias) contar(porLicencia, l);
    const fechas = fuentes.map((s) => texto(s.update_time)).filter((v): v is string => !!v).sort();
    const a = r.addresses?.[0];
    const nombre = texto(r.nombre);
    const conf: number | null = r.confidence ?? null;
    registros.push({
      id: `overture:${r.id}`, fuente: "overture", fuente_edicion: edicion, fecha_consulta: FECHA_CONSULTA,
      fecha_fuente: fechas.at(-1) ?? null, nombre,
      categoria_original: { codigo: t, etiqueta: jerarquia.join(" > ") || t },
      ...estadoYClase(mapeo!, `taxonomy.primary=${t}`, u.ubicacion, nombre, null,
        conf !== null && conf < 0.5 ? ["confianza_baja"] : []),
      lat: u.lat, lon: u.lon, municipio_cve: u.municipio_cve, municipio_metodo: u.municipio_metodo, municipio_distancia_m: u.municipio_distancia_m, municipio_fuente: texto(a?.locality),
      direccion: direccion(null, null, null, texto(a?.postcode), texto(a?.freeform)),
      telefonos: lista(...(r.phones ?? [])), sitio_web: texto(r.websites?.[0]), redes: lista(...(r.socials ?? [])),
      horario_fuente: null,
      licencia: licencias.join(" + ") || "pendiente",
      atribucion: `© Overture Maps Foundation, Places ${edicion} (datasets: ${lista(...fuentes.map((s) => s.dataset)).join(", ")})`,
      extra: {
        confidence: conf, operating_status: r.operating_status ?? null, basic_category: r.basic_category ?? null,
        taxonomy_alternates: r.taxonomy.alternates ?? [], brand: r.brand_nombre ? { nombre: r.brand_nombre, wikidata: r.brand_wikidata } : null,
        sources: fuentes.map((s) => ({ dataset: s.dataset, record_id: s.record_id, license: s.license, update_time: s.update_time })),
        archivo: r.archivo, version: r.version,
      },
    });
  }
  entrada.total = filas.length;
  const crudos = ["zona", "franja_este"].map((p) => huella(`data/raw/overture/overture_places_${edicion}_${p}.parquet`));
  return { fuente: "overture", edicion, registros, entrada, no_emitidos, sin_mapear,
    diagnostico: { registros_emitidos_por_licencia: porLicencia, costeros_fuera_de_poligono: costeros }, crudos, antes };
}

// ---------- OSM ----------

const ETIQUETAS_CLAVE = ["leisure", "place", "natural", "water", "boundary", "historic", "tourism", "amenity", "shop", "sport"];
const OSM_EXTRA = ["opening_hours", "fee", "charge", "access", "sport", "cuisine", "surface", "lit", "wheelchair", "wikidata"];

export function normalizarOsm(geo: Geo, ejemplos: string[]): Resultado {
  const municipios = geo.zona;
  const ruta = "data/raw/osm/osm_zona_amplia_2026-12-05.json";
  const datos = JSON.parse(readFileSync(ruta, "utf8"));
  const edicion = String(datos.osm3s.timestamp_osm_base).slice(0, 10);
  const entrada: Record<string, number> = { elementos: datos.elements.length };
  const no_emitidos: Record<string, number> = {}, sin_mapear: Record<string, number> = {};
  const registros: Registro[] = [], antes: Record<string, unknown> = {};
  const vistos = new Set<string>();
  let municipioBloque: string | null = null;

  for (const e of datos.elements) {
    // Cada bloque de la consulta empieza con el área del municipio (foreach por INEGI:MUNID).
    if (e.type === "area") { municipioBloque = e.tags?.name ?? null; contar(no_emitidos, "area_delimitadora"); continue; }
    const clave = `${e.type}/${e.id}`;
    if (vistos.has(clave)) { contar(no_emitidos, "duplicado_interno"); continue; }
    vistos.add(clave);
    const tags: Record<string, string> = e.tags ?? {};
    const relevantes = ETIQUETAS_CLAVE.filter((k) => tags[k]).map((k) => `${k}=${tags[k]}`).join(";") || null;
    const mapeo = mapearOsm(tags);
    if (!mapeo) { contar(no_emitidos, "capa_horizontal_no_normalizada"); contar(sin_mapear, relevantes ?? "(sin etiquetas clave)"); continue; }
    if (ejemplos.includes(clave)) antes[`osm:${clave}`] = { ...e, nodes: e.nodes ? `(${e.nodes.length} nodos)` : undefined, user: undefined, uid: undefined };
    const u = ubicar(e.lat ?? e.center?.lat, e.lon ?? e.center?.lon, municipios,
      esCostero(mapeo) ? { vecinos: geo.vecinos, municipioFuente: municipioBloque } : null);
    const nombre = texto(tags.name);
    const acceso = ["private", "no"].includes(tags.access) ? ["acceso_restringido"] : [];
    const clase = estadoYClase(mapeo, `OSM ${relevantes}`, u.ubicacion, nombre, null, acceso);
    registros.push({
      id: `osm:${clave}`, fuente: "osm", fuente_edicion: edicion, fecha_consulta: FECHA_CONSULTA, fecha_fuente: texto(e.timestamp),
      nombre,
      categoria_original: { codigo: relevantes, etiqueta: relevantes },
      ...clase, actividades: [...clase.actividades, ...actividadesOsm(tags)],
      lat: u.lat, lon: u.lon, municipio_cve: u.municipio_cve, municipio_metodo: u.municipio_metodo, municipio_distancia_m: u.municipio_distancia_m, municipio_fuente: municipioBloque,
      direccion: direccion(texto(tags["addr:street"]), texto(tags["addr:housenumber"]),
        texto(tags["addr:suburb"] ?? tags["addr:neighbourhood"]), texto(tags["addr:postcode"])),
      telefonos: lista(...[tags.phone, tags["contact:phone"]].flatMap((v) => (v ?? "").split(";"))),
      sitio_web: texto(tags.website ?? tags["contact:website"]),
      redes: lista(tags["contact:facebook"], tags["contact:instagram"]),
      horario_fuente: texto(tags.opening_hours),
      licencia: "ODbL 1.0",
      atribucion: "© OpenStreetMap contributors (ODbL). Capa horizontal: no se combina con otras fuentes.",
      extra: { ...Object.fromEntries(OSM_EXTRA.filter((k) => tags[k]).map((k) => [k, tags[k]])), version: e.version },
    });
  }
  return { fuente: "osm", edicion, registros, entrada, no_emitidos, sin_mapear, diagnostico: {}, crudos: [huella(ruta)], antes };
}

// ---------- SIC ----------

export function normalizarSic(geo: Geo, ejemplos: string[]): Resultado {
  const municipios = geo.zona;
  const dir = "data/raw/sic";
  const archivos = readdirSync(dir).filter((f) => /^28_.+_directorio\.json$/.test(f)).sort();
  const entrada: Record<string, number> = {};
  const no_emitidos: Record<string, number> = {}, sin_mapear: Record<string, number> = {};
  const registros: Registro[] = [], antes: Record<string, unknown> = {};

  for (const archivo of archivos) {
    const tabla = archivo.slice(3, -"_directorio.json".length);
    const filas: any[] = JSON.parse(readFileSync(`${dir}/${archivo}`, "utf8"));
    contar(entrada, "registros_estatales", filas.length);
    for (const r of filas) {
      if (!CVES_ZONA.includes(String(r.municipio_id).padStart(3, "0"))) { contar(no_emitidos, "otro_municipio"); continue; }
      contar(entrada, "en_zona_por_municipio_id");
      if (SIC_EVENTOS.includes(tabla)) { contar(no_emitidos, "evento_no_lugar"); continue; }
      const mapeo = mapearSic(tabla);
      if (!mapeo) { contar(no_emitidos, "sin_mapear"); contar(sin_mapear, tabla); continue; }
      const id = `sic:${tabla}:${r[`${tabla}_id`]}`;
      const p = (c: string) => texto(r[`${tabla}_${c}`]);
      const nombre = p("nombre");
      if (ejemplos.includes(nombre ?? "")) antes[id] = { ...r, email: r.email ? "(omitido)" : r.email };
      const u = ubicar(r.gmaps_latitud, r.gmaps_longitud, municipios,
        esCostero(mapeo) ? { vecinos: geo.vecinos, municipioFuente: texto(r.nom_mun) } : null);
      registros.push({
        id, fuente: "sic", fuente_edicion: FECHA_CONSULTA, fecha_consulta: FECHA_CONSULTA, fecha_fuente: texto(r.fecha_mod),
        nombre,
        categoria_original: { codigo: tabla, etiqueta: `SIC ${tabla}` },
        ...estadoYClase(mapeo, `tabla SIC ${tabla}`, u.ubicacion, nombre, null, [],
          tabla === "catedral" ? "respaldo_patrimonial_sic" : null),
        lat: u.lat, lon: u.lon, municipio_cve: u.municipio_cve, municipio_metodo: u.municipio_metodo, municipio_distancia_m: u.municipio_distancia_m, municipio_fuente: texto(r.nom_mun),
        direccion: direccion(p("calle_numero"), null, p("colonia"), p("cp")),
        telefonos: lista(...[p("telefono1"), p("telefono2")].flatMap((v) => (v ?? "").split(","))),
        sitio_web: texto(r.pagina_web) ?? texto(r.pagina_web2) ?? texto(r.pagina_web3),
        redes: lista(r.facebook, r.instagram, r.twitter),
        horario_fuente: null,
        licencia: "Uso de los datos del SIC: uso libre, incluso comercial, citando la fuente",
        atribucion: "Fuente: Sistema de Información Cultural, Secretaría de Cultura",
        extra: Object.fromEntries(Object.entries({
          link_sic: texto(r.link_sic), adscripcion: p("adscripcion"), localidad: texto(r.nom_loc),
          museo_tematica_n1: texto(r.museo_tematica_n1), museo_tipo_de_propiedad: texto(r.museo_tipo_de_propiedad),
          teatro_aforo: r.teatro_aforo ?? null, teatro_tipo_escenario: texto(r.teatro_tipo_escenario),
          comp_cine_npantallas: r.comp_cine_npantallas ?? null,
        }).filter(([, v]) => v !== null && v !== undefined)),
      });
    }
  }
  return { fuente: "sic", edicion: FECHA_CONSULTA, registros, entrada, no_emitidos, sin_mapear,
    diagnostico: { archivos_leidos: archivos, archivo_no_usado: "0_festividad_directorio.json (nacional, sin registros de Tamaulipas)" },
    crudos: archivos.map((a) => huella(`${dir}/${a}`)), antes };
}
