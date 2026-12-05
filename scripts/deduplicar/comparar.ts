// Funciones puras de comparación entre registros normalizados. Se prueban en tests/deduplicar.test.ts.
// Los nombres se normalizan solo para comparar; el nombre original no se altera.

export type Rec = {
  id: string; fuente: string; nombre: string | null; nombre_generico: boolean;
  categoria: string | null; subcategoria: string | null; estado_uso: string;
  lat: number | null; lon: number | null; municipio_cve: string | null;
  direccion: { texto: string | null; calle: string | null; numero: string | null; cp: string | null };
  telefonos: string[]; sitio_web: string | null; redes: string[]; extra: Record<string, any>;
};

export type Nivel = "alta" | "probable" | "ambigua";

// ---------- Nombres ----------

const quitarAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Minúsculas, sin acentos ni puntuación; «&» → «y»; apóstrofos se eliminan («Vero's» → «veros»). */
export const normalizarTexto = (s: string | null) =>
  quitarAcentos(s ?? "").toLowerCase().replace(/&/g, " y ").replace(/['’´`]/g, "")
    .replace(/[^a-z0-9ñ]+/g, " ").trim().replace(/\s+/g, " ");

const VACIAS = new Set(["el", "la", "los", "las", "de", "del", "y", "e", "the", "and", "en", "a", "al", "lo", "un", "una",
  "sa", "cv", "rl", "sapi", "sc", "ac", "s", "c", "v", "mi", "su", "por", "con", "o"]);

/** Palabras de tipo de negocio, lugar o relleno: no distinguen un establecimiento de otro. */
const TIPO = new Set(("restaurante restaurant restaurants rest bar bares cafe cafeteria coffee comida comidas cocina antojitos antojito " +
  "cenaduria loncheria fonda comedor comedores gym gimnasio fitness club salon plaza sucursal suc tampico madero ciudad cd altamira " +
  "centro comercial mexico mexicana mexicano grupo parque iglesia templo parroquia capilla museo biblioteca cine store tienda tiendas " +
  "venta ventas expendio food sport sports grill antro snack snacks lounge mini super san santa santo nuestra senora tamaulipas tam " +
  "boutique estetica spa bistro casa express col colonia av avenida calle norte sur oriente poniente matriz oficial internacional " +
  "universidad sin nombre comercio menor mayor puesto puestos local novedades artesanias artesania artesanal artesanales ropa playeras " +
  "maquinitas maquinas tragamonedas videojuegos juegos establecimiento servicio servicios preparacion alimentos bebidas elaboracion " +
  "productos producto otros otras otro varios articulos regalos hotel motel posada huespedes hospedaje cantina taberna pub area areas " +
  "verde verdes bodega").split(" "));

/** Productos que venden; dos nombres con productos distintos («gorditas» frente a «hot dogs») sugieren negocios distintos. */
const PRODUCTO: Record<string, string> = Object.fromEntries((
  "taco:taco tacos:taco taquito:taco taquitos:taco taqueria:taco gordita:gordita gorditas:gordita torta:torta tortas:torta hamburguesa:burger hamburguesas:burger " +
  "burger:burger burgers:burger hotdog:hotdog hotdogs:hotdog hot:hotdog dog:hotdog dogs:hotdog pizza:pizza pizzas:pizza pizzeria:pizza " +
  "mariscos:marisco marisco:marisco marisqueria:marisco coctel:coctel cocteles:coctel cocteleria:coctel sushi:sushi pollo:pollo " +
  "pollos:pollo asado:asado asados:asado alitas:alitas carne:carne carnes:carne barbacoa:barbacoa cabeza:barbacoa tamal:tamal " +
  "tamales:tamal elote:elote elotes:elote esquites:elote crepa:crepa crepas:crepa helado:helado helados:helado heladeria:helado " +
  "nieve:nieve nieves:nieve neveria:nieve paleta:paleta paletas:paleta paleteria:paleta pan:pan panaderia:pan pastel:pastel " +
  "pasteles:pastel pasteleria:pastel reposteria:pastel dulce:dulce dulces:dulce dulceria:dulce cerveza:cerveza cerveceria:cerveza " +
  "carnitas:carne jugo:jugo jugos:jugo licuados:jugo enchiladas:enchilada flautas:flauta empanadas:empanada pescado:pescado pescados:pescado"
).split(" ").map((p) => p.split(":")));
const UBICACION = new Set(["col", "colonia", "fracc", "fraccionamiento", "av", "avenida", "calle", "blvd", "boulevard", "carretera", "sector", "ejido"]);
const esComun = (t: string) => TIPO.has(t) || t in PRODUCTO;

/** Quita una terminación plural simple para comparar («orientales» → «oriental», «mayos» → «mayo»). */
const raiz = (t: string) => (t.length > 5 && t.endsWith("es") ? t.slice(0, -2) : t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t);

export function tokensNombre(nombre: string | null) {
  const todos = normalizarTexto(nombre).split(" ").filter((t) => t && !VACIAS.has(t));
  const esNumero = (t: string) => /^\d+$/.test(t);
  const distintivos = [...new Set(todos.filter((t) => !esComun(t) && !esComun(raiz(t)) && t.length > 1 && !esNumero(t)).map(raiz))];
  const productos = [...new Set(todos.map((t) => PRODUCTO[t] ?? PRODUCTO[raiz(t)]).filter(Boolean))];
  const numeros = todos.filter(esNumero).map((t) => String(Number(t)));
  // «Col. El Mirador», «Kentucky Av Hidalgo»: el nombre incluye una colonia o calle, que no distingue el negocio.
  const ubicacion = todos.some((t) => UBICACION.has(t));
  return { completo: todos.join(""), distintivos, productos, numeros, ubicacion };
}

const bigramas = (s: string) => {
  const m = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i++) { const b = s.slice(i, i + 2); m.set(b, (m.get(b) ?? 0) + 1); }
  return m;
};
/** Coeficiente de Dice sobre bigramas de caracteres. */
export function dice(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const A = bigramas(a), B = bigramas(b);
  let comun = 0, total = 0;
  for (const [k, n] of A) { comun += Math.min(n, B.get(k) ?? 0); total += n; }
  for (const n of B.values()) total += n;
  return total ? (2 * comun) / total : 0;
}

/**
 * Similitud de nombres en [0, 1] y método. Usa las palabras distintivas (sin giro ni lugar):
 * promedio de contención y Jaccard, o Dice sobre las distintivas unidas («VeriDeli» = «Veri Deli»).
 * Si algún nombre no tiene palabras distintivas, solo cuenta el Dice del nombre completo y se marca genérico.
 */
export function similitudNombre(a: string | null, b: string | null, genericoA = false, genericoB = false) {
  const A = tokensNombre(a), B = tokensNombre(b);
  const productos_distintos = A.productos.length > 0 && B.productos.length > 0 && !A.productos.some((p) => B.productos.includes(p));
  // «Sucursal 1» frente a «Sucursal 2»: distintas; número solo en uno: duda.
  const numeracion = !A.numeros.length && !B.numeros.length ? "sin_numero"
    : A.numeros.length && B.numeros.length ? (A.numeros.some((n) => B.numeros.includes(n)) ? "igual" : "distinta") : "solo_en_uno";
  const con_ubicacion = A.ubicacion || B.ubicacion;
  if (genericoA || genericoB || !A.distintivos.length || !B.distintivos.length)
    return { similitud: round2(dice(A.completo, B.completo)), metodo: "dice_completo", generico: true, comunes: [] as string[], productos_distintos, numeracion, con_ubicacion };
  const comunes = A.distintivos.filter((t) => B.distintivos.includes(t));
  const union = new Set([...A.distintivos, ...B.distintivos]).size;
  const tokens = (comunes.length / Math.min(A.distintivos.length, B.distintivos.length) + comunes.length / union) / 2;
  // Dice sobre las distintivas unidas («VeriDeli» = «Veri Deli»); solo cuenta si es alto, para no premiar prefijos comunes.
  const d = dice(A.distintivos.join(""), B.distintivos.join(""));
  const unidos = d >= 0.75 ? d : 0;
  return tokens >= unidos
    ? { similitud: round2(tokens), metodo: "palabras_distintivas", generico: false, comunes, productos_distintos, numeracion, con_ubicacion }
    : { similitud: round2(unidos), metodo: "dice_distintivas", generico: false, comunes, productos_distintos, numeracion, con_ubicacion };
}
const round2 = (x: number) => Math.round(x * 100) / 100;

/** Clave de nombre para detectar cadenas (mismo nombre distintivo repetido en la fuente). */
export const claveNombre = (nombre: string | null) => tokensNombre(nombre).distintivos.slice().sort().join(" ");

// ---------- Identificadores ----------

/** Últimos 10 dígitos; null si hay menos de 10 (no se completa la lada). */
export const normalizarTelefono = (t: string) => {
  const d = t.replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : null;
};

const HOSTS_GENERICOS = /(^|\.)(facebook|fb|instagram|tiktok|twitter|x|youtube|wa|whatsapp|linktr|google|goo|g|business|blogspot|wixsite|ubereats|rappi|didi|linkedin|mercadolibre)\.(com|me|ee|gl|page|site|mx|com\.mx)$/;

/** Dominio (sin www) o, para redes y acortadores, la ruta completa en minúsculas. */
export function normalizarUrl(u: string | null): { tipo: "web" | "red"; clave: string } | null {
  const s = (u ?? "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^\/\//, "").replace(/^(www|m|mobile)\./, "");
  const corte = s.search(/[/?#]/);
  const host = corte < 0 ? s : s.slice(0, corte);
  if (!host.includes(".")) return null;
  if (!HOSTS_GENERICOS.test(host)) return { tipo: "web", clave: host };
  const ruta = corte < 0 ? "" : s.slice(corte).split(/[?#]/)[0].replace(/\/+$/, "");
  return ruta ? { tipo: "red", clave: host + ruta } : null;
}

/** Claves de identificadores comerciales de un registro: tel:…, web:…, red:…. */
export function identificadores(r: Rec): string[] {
  const k = new Set<string>();
  for (const t of r.telefonos) { const n = normalizarTelefono(t); if (n) k.add(`tel:${n}`); }
  for (const u of [r.sitio_web, ...r.redes]) { const n = normalizarUrl(u); if (n) k.add(`${n.tipo}:${n.clave}`); }
  return [...k];
}

// ---------- Dirección ----------

const VACIAS_CALLE = new Set(["calle", "c", "av", "ave", "avenida", "blvd", "boulevard", "bulevar", "prol", "prolongacion", "carretera", "carr",
  "km", "esq", "esquina", "entre", "y", "col", "colonia", "fracc", "fraccionamiento", "sn", "s", "n", "no", "num", "numero", "local", "loc",
  "int", "interior", "ote", "pte", "nte", "sur", "norte", "oriente", "poniente", "de", "del", "la", "las", "los", "el", "privada", "priv",
  "andador", "cerrada", "circuito", "cp", "zona", "centro", "tampico", "madero", "ciudad", "cd", "altamira", "tamps", "tamaulipas", "mexico"]);

/** Números de casa y palabras de calle, sin CP ni colonia cuando la fuente separa los campos. */
export function datosDireccion(d: Rec["direccion"]) {
  const base = d.calle ? `${d.calle} ${d.numero ?? ""}` : (d.texto ?? "");
  const tokens = normalizarTexto(base).split(" ").filter(Boolean);
  const numeros = tokens.filter((t) => /^\d{1,4}[a-z]?$/.test(t) && !/^0+$/.test(t));
  const calle = tokens.filter((t) => !/\d/.test(t) && t.length > 2 && !VACIAS_CALLE.has(t));
  return { numeros, calle };
}

export function compararDireccion(a: Rec["direccion"], b: Rec["direccion"]): "coincide" | "numero_distinto" | "calle_distinta" | "sin_datos" {
  const A = datosDireccion(a), B = datosDireccion(b);
  if (!A.calle.length || !B.calle.length) return "sin_datos";
  if (!A.calle.some((t) => B.calle.includes(t))) return "calle_distinta";
  if (!A.numeros.length || !B.numeros.length) return "sin_datos";
  return A.numeros.some((n) => B.numeros.includes(n)) ? "coincide" : "numero_distinto";
}

// ---------- Categorías ----------

const FAMILIAS: Record<string, string[]> = {
  comida: ["alimentos"], cafe_postres: ["alimentos", "compras"], vida_nocturna: ["alimentos", "ocio"],
  cultura: ["cultura"], patrimonio: ["cultura", "exterior"], entretenimiento: ["ocio", "cultura"],
  deporte: ["deporte", "ocio", "exterior"], aire_libre: ["exterior"], compras: ["compras"], bienestar: ["deporte"],
};

export function relacionCategoria(a: Rec, b: Rec) {
  if (!a.categoria || !b.categoria) return "desconocida";
  if (a.categoria === b.categoria) return a.subcategoria === b.subcategoria ? "misma_subcategoria" : "misma_categoria";
  const fa = FAMILIAS[a.categoria] ?? [], fb = FAMILIAS[b.categoria] ?? [];
  return fa.some((f) => fb.includes(f)) ? "compatible" : "incompatible";
}

// ---------- Distancia ----------

export function distanciaM(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6_371_000, t = Math.PI / 180;
  const dLat = (b.lat - a.lat) * t, dLon = (b.lon - a.lon) * t;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// ---------- Clasificación de un par ----------

export type Evidencia = {
  nombre: ReturnType<typeof similitudNombre>;
  distancia_m: number | null;
  /** Identificadores compartidos: «especifico» si identifica a pocos registros; «compartido» si es de cadena o centralita. */
  identificadores: { clave: string; alcance: "especifico" | "compartido" }[];
  direccion: ReturnType<typeof compararDireccion>;
  municipio: "igual" | "distinto" | "sin_dato";
  categoria: ReturnType<typeof relacionCategoria>;
  cadena: boolean;
  centro_comercial: string | null;
  /** Los dos registros son de la misma fuente (duplicado interno). */
  misma_fuente: boolean;
  /** Cuántos de los dos registros están excluidos del catálogo (0, 1 o 2). */
  excluidos: number;
};

/** Umbrales calibrados con pares reales (ver REPORTE de deduplicación). */
export const UMBRALES = {
  nombreFuerte: 0.8, nombreMedio: 0.5,
  distAlta: 100, distAltaCadena: 50, distProbable: 250, distIdentificador: 1000,
};

/**
 * Nivel del par y motivos de ambigüedad o contradicción; null si no hay coincidencia.
 * Nunca basta un solo criterio: nombre sin cercanía, o teléfono/coordenadas sin nombre, no pasan de «ambigua».
 */
export function clasificar(e: Evidencia): { nivel: Nivel; motivos: string[] } | null {
  const U = UMBRALES, n = e.nombre.similitud, d = e.distancia_m ?? Infinity;
  const fuerte = !e.nombre.generico && n >= U.nombreFuerte;
  const medio = !e.nombre.generico && n >= U.nombreMedio;
  const idEsp = e.identificadores.some((i) => i.alcance === "especifico");
  const motivos: string[] = [];
  if (e.nombre.generico) motivos.push("nombre_generico");
  if (e.cadena) motivos.push("nombre_repetido_o_cadena");
  if (e.centro_comercial) motivos.push("centro_comercial");

  let nivel: Nivel | null = null;
  if (fuerte && d <= (e.cadena || e.centro_comercial ? U.distAltaCadena : U.distAlta)) nivel = "alta";
  else if (medio && idEsp && d <= U.distProbable) nivel = "alta";
  else if (fuerte && d <= U.distProbable) nivel = "probable";
  else if (medio && !e.cadena && d <= U.distAlta) nivel = "probable";
  else if (medio && idEsp && d <= U.distIdentificador) nivel = "probable";
  else if (e.nombre.generico && idEsp && n >= U.nombreFuerte && d <= U.distAlta) nivel = "probable";

  if (!nivel) {
    // Candidatos con alguna evidencia que no alcanza: se informan como ambiguos para revisión.
    if (idEsp && d <= U.distIdentificador) { motivos.push("identificador_compartido_nombre_distinto"); return { nivel: "ambigua", motivos }; }
    // Mismo identificador y nombre parecido, pero lejos: mudanza, sucursal o coordenadas erróneas en una fuente.
    if (idEsp && medio && d !== Infinity) { motivos.push("identificador_y_nombre_lejanos"); return { nivel: "ambigua", motivos }; }
    if (e.nombre.generico && n >= U.nombreFuerte && d <= 30 && e.categoria === "misma_subcategoria") {
      motivos.push("nombres_genericos_mismo_punto"); return { nivel: "ambigua", motivos };
    }
    if (fuerte && d <= U.distIdentificador) { motivos.push("nombre_igual_lejano"); return { nivel: "ambigua", motivos }; }
    return null;
  }
  // Contradicciones: degradan el nivel y quedan registradas.
  const bajar = (motivo: string) => { motivos.push(motivo); nivel = nivel === "alta" ? "probable" : "ambigua"; };
  if (e.categoria === "incompatible") { motivos.push("categorias_incompatibles"); nivel = "ambigua"; }
  if (e.municipio === "distinto") bajar("municipio_distinto");
  if (e.direccion === "numero_distinto") bajar("direccion_numero_distinto");
  if (e.nombre.productos_distintos) bajar("productos_distintos");
  if (e.nombre.numeracion === "solo_en_uno") bajar("numeracion_solo_en_uno");
  if (e.nombre.numeracion === "distinta") { motivos.push("numeracion_distinta"); nivel = "ambigua"; }
  if (e.excluidos === 1) bajar("solo_uno_excluido");
  if (e.nombre.con_ubicacion) bajar("nombre_con_ubicacion");
  if (e.cadena && !idEsp && d > U.distAlta && nivel !== "ambigua") { motivos.push("cadena_lejana"); nivel = "ambigua"; }
  // Dentro de una fuente, cada registro suele ser una unidad distinta: «alta» exige identificador o dirección.
  if (e.misma_fuente && nivel === "alta" && !idEsp && e.direccion !== "coincide") bajar("interno_sin_corroboracion");
  return { nivel, motivos };
}
