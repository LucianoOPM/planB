// Menús publicados por establecimientos gastronómicos del catálogo (sitio propio o menú digital sin términos restrictivos).
// Extrae JSON-LD schema.org Menu y, si no hay, líneas de texto con importes. Respeta robots.txt. Solo muestras agregadas.
// Uso: bun research/enriquecimiento/menus.ts
import { existsSync } from "node:fs";
import { join } from "node:path";
import { SALIDA, catalogo, escribir, importes, menuJsonLd, ndjson, obtener, permitidoPorRobots, textoPlano, HOY } from "./comun.ts";

const SUBCATS = ["restaurante", "tacos_antojitos", "comida_rapida", "cafeteria_neveria", "mariscos", "heladeria", "bar", "antro"];
// Excluidos: redes sociales, mapas y mensajería; agregadores de delivery (no evaluados, no se consultan); Uff un Menú y
// Más Pedidos (sus términos reclaman la propiedad del contenido); imágenes o PDF (requerirían OCR).
const EXCLUIR = /facebook|instagram|tiktok|twitter|x\.com|wa\.me|whatsapp|google|goo\.gl|youtube|rappi|ubereats|order\.store|didi|uffunmenu|maspedidos|canva|dropbox|linktr\.ee|bit\.ly|sic\.gob/i;
// Plataformas de pedido en línea (recoger o delivery): sus precios se registran con canal «pedido_en_linea».
const PEDIDO = /ola\.click|order\.top|fu\.do|softrestaurant|menurama|plick|pedidos\.|\/pedir\b/i;

const lugares = catalogo().filter((l) => l.catalogo === "principal" && SUBCATS.includes(l.subcategoria ?? "") && l.estado_uso !== "pendiente");
const porUrl = new Map<string, typeof lugares>();
for (const l of lugares) {
  for (const u of [l.sitio_web, ...l.redes.map((r) => r.valor)].filter(Boolean) as string[]) {
    if (EXCLUIR.test(u)) continue;
    let url: string;
    const limpia = u.trim().split(/\s/)[0]!; // hay valores con texto pegado («…/products   Menu»)
    try { url = new URL(/^https?:/i.test(limpia) ? limpia : `https://${limpia.replace(/^\/+/, "")}`).href; } catch { continue; }
    if (/\.ola\.click$/.test(new URL(url).hostname)) url = new URL("/products", url).href; // OlaClick publica el JSON-LD Menu en /products
    porUrl.set(url, [...(porUrl.get(url) ?? []), l]);
  }
}

const archivo = (u: string) => `menus/${u.replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9.-]+/g, "_").slice(0, 120)}.html`;
// Límite de ejecución: pasado este tiempo solo se usan páginas ya en caché (los sitios caídos no se cachean y se repetirían).
const LIMITE = Date.now() + Number(process.env.MENUS_MINUTOS ?? 10) * 60_000;
async function pagina(url: string) {
  if (Date.now() > LIMITE && !existsSync(join(SALIDA, "cache", archivo(url)))) return { estado: "omitido_limite_tiempo" as const, html: "" };
  if (!(await permitidoPorRobots(url))) return { estado: "robots_disallow" as const, html: "" };
  try { return { estado: "ok" as const, html: await obtener(url, archivo(url), { intentos: 1 }) }; } // muchos sitios caídos: sin reintentos
  catch (e) { return { estado: `error: ${String((e as Error).message).slice(0, 80)}` as const, html: "" }; }
}

const filas: any[] = [], visitas: any[] = [];
for (const [url, ls] of porUrl) {
  const principal = await pagina(url);
  const paginas = [{ url, ...principal }];
  if (principal.html && !menuJsonLd(principal.html).length) {
    const enlaces = [...principal.html.matchAll(/href="([^"#]+)"[^>]*>([^<]{0,40})/g)]
      .filter((m) => /men[uú]|carta/i.test(m[1]! + " " + m[2]!)).map((m) => { try { return new URL(m[1]!, url).href; } catch { return null; } })
      .filter((h): h is string => !!h && new URL(h).origin === new URL(url).origin && h !== url);
    for (const h of [...new Set(enlaces)].slice(0, 2)) paginas.push({ url: h, ...(await pagina(h)) });
  }
  let items: any[] = [];
  for (const p of paginas) {
    const ld = menuJsonLd(p.html).map((i) => ({ ...i, metodo: "json_ld", url: p.url }));
    const tx = ld.length ? [] : importes(textoPlano(p.html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")))
      .filter((i) => i.etiqueta.length >= 3 && i.centavos >= 1500 && i.centavos <= 300000)
      .map((i) => ({ seccion: null, nombre: i.etiqueta, centavos: i.centavos, moneda: "MXN?", metodo: "texto", url: p.url }));
    items = items.concat(ld, tx);
  }
  visitas.push({ url, lugares: ls.length, paginas: paginas.map((p) => ({ url: p.url, estado: p.estado })), items: items.length });
  if (!items.length) continue;
  filas.push({
    fuente: "menu_publicado", url, plataforma: new URL(url).hostname, canal: PEDIDO.test(url) ? "pedido_en_linea" : "no_especificado",
    lugares: ls.map((l) => ({ id: l.id, nombre: l.nombre, subcategoria: l.subcategoria, municipio: l.municipio_cve, estado_uso: l.estado_uso })),
    items, fecha_obtencion: HOY, licencia: "Sin términos que lo prohíban (ver informe); uso agregado para referencias",
  });
}
const resumen = {
  urls_candidatas: porUrl.size, lugares_candidatos: lugares.filter((l) => [...porUrl.values()].some((ls) => ls.includes(l))).length,
  robots_disallow: visitas.filter((v) => v.paginas[0].estado === "robots_disallow").length,
  errores: visitas.filter((v) => String(v.paginas[0].estado).startsWith("error")).length,
  omitidas_por_limite: visitas.filter((v) => v.paginas[0].estado === "omitido_limite_tiempo").length,
  urls_con_precios: filas.length, por_metodo: { json_ld: filas.filter((f) => f.items.some((i: any) => i.metodo === "json_ld")).length, texto: filas.filter((f) => f.items.every((i: any) => i.metodo === "texto")).length },
};
escribir("menus/menus.ndjson", ndjson(filas));
escribir("menus/visitas.ndjson", ndjson(visitas));
escribir("menus/resumen.json", resumen);
console.log(JSON.stringify(resumen, null, 2));
for (const f of filas) console.log(f.items.length, f.items[0].metodo, f.url, f.lugares.map((l: any) => l.subcategoria + ":" + l.nombre).join(", ").slice(0, 100));
