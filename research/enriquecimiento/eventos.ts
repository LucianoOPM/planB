// Eventos en portales municipales con API WordPress pública (wp-json/wp/v2/posts): Tampico y Ciudad Madero.
// Detecta comunicados que anuncian actividades con fecha igual o posterior a HOY; la extracción es por reglas y se
// revisa a mano (eventos_curados.ts). Uso: bun research/enriquecimiento/eventos.ts
import { escribir, ndjson, obtener, permitidoPorRobots, textoPlano, HOY } from "./comun.ts";

const PORTALES = [
  { municipio: "038", nombre: "Gobierno de Tampico", base: "https://tampico.gob.mx" },
  { municipio: "009", nombre: "Ayuntamiento de Ciudad Madero", base: "https://ciudadmadero.gob.mx" },
];
const DESDE = "2026-10-15T00:00:00"; // ventana de publicación revisada
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const RE_FECHA = new RegExp(`(\\d{1,2})(?:\\s*(?:al|y|-|a)\\s*(\\d{1,2}))?\\s+de\\s+(${MESES.join("|")})(?:\\s+(?:de|del)\\s+(\\d{4}))?`, "gi");
const ANUNCIO = /invita|participa|asiste|no te pierdas|se llevar[áa] a cabo|tendr[áa] lugar|celebrar[áa]|realizar[áa]|arranca|inicia|festival|concierto|feria|desfile|posada|encendido|carrera|funci[óo]n|exposici[óo]n|cartelera|presentaci[óo]n/i;

const filas: any[] = [];
for (const p of PORTALES) {
  const url = `${p.base}/wp-json/wp/v2/posts?after=${DESDE}&per_page=100&_fields=id,date,modified,link,title,content`;
  if (!(await permitidoPorRobots(url))) { console.error("robots", url); continue; }
  const posts = JSON.parse(await obtener(url, `eventos/${new URL(p.base).hostname}_posts.json`));
  for (const post of posts) {
    const titulo = textoPlano(post.title.rendered), texto = textoPlano(post.content.rendered);
    const anio = Number(post.date.slice(0, 4));
    const fechas = [...`${titulo}\n${texto}`.matchAll(RE_FECHA)].map((m) => {
      const mes = MESES.indexOf(m[3]!.toLowerCase()) + 1, y = Number(m[4] ?? anio);
      const iso = (d: string) => `${y}-${String(mes).padStart(2, "0")}-${d.padStart(2, "0")}`;
      return { texto: m[0], inicio: iso(m[1]!), fin: m[2] ? iso(m[2]) : iso(m[1]!) };
    });
    const futuras = fechas.filter((f) => f.fin >= HOY);
    if (!futuras.length || !ANUNCIO.test(titulo + " " + texto.slice(0, 600))) continue;
    const horas = [...texto.matchAll(/(\d{1,2}(?::\d{2})?)\s*(?:horas|hrs|h\b|p\.?\s?m\.?|a\.?\s?m\.?)/gi)].map((m) => m[0]).slice(0, 5);
    filas.push({
      fuente: p.nombre, municipio_fuente: p.municipio, post_id: post.id, url: post.link, publicado: post.date, modificado: post.modified,
      titulo, fechas_futuras: futuras, horas_mencionadas: horas, importes_mencionados: (texto.match(/\$\s?\d[\d,.]*/g) ?? []).slice(0, 5),
      gratuito_mencionado: /entrada (libre|gratuita)|gratis|sin costo/i.test(texto), extracto: texto.slice(0, 700), fecha_obtencion: HOY,
    });
  }
  console.log(p.nombre, "posts revisados:", posts.length);
}
escribir("eventos/candidatos.ndjson", ndjson(filas));
console.log("candidatos con fecha futura:", filas.length);
for (const f of filas) console.log(`- [${f.municipio_fuente}] ${f.publicado.slice(0, 10)} ${f.titulo}\n  fechas: ${f.fechas_futuras.map((x: any) => x.texto).join("; ")} · horas: ${f.horas_mencionadas.join(", ")} · ${f.importes_mencionados.join(" ")} ${f.gratuito_mencionado ? "· gratis" : ""}\n  ${f.url}`);
