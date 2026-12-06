// Mide con cuánta antelación anuncian actividades los portales municipales (comunicados con fechas posteriores a su publicación).
// Uso: bun research/enriquecimiento/eventos_anticipacion.ts (requiere haber ejecutado eventos.ts: usa su caché)
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SALIDA, escribir, textoPlano } from "./comun.ts";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const RE = new RegExp(`(\\d{1,2})(?:\\s*(?:al|y|-|a)\\s*(\\d{1,2}))?\\s+de\\s+(${MESES.join("|")})`, "gi");
const ANUNCIO = /invita|se llevar[áa] a cabo|tendr[áa] lugar|realizar[áa]|arranca|participa|asist/i;
const dir = join(SALIDA, "cache", "eventos");
const res: any[] = [];
for (const f of readdirSync(dir)) {
  const posts = JSON.parse(readFileSync(join(dir, f), "utf8"));
  for (const p of posts) {
    const pub = p.date.slice(0, 10), t = textoPlano(p.title.rendered + "\n" + p.content.rendered);
    const fechas = [...t.matchAll(RE)].map((m) => `${pub.slice(0, 4)}-${String(MESES.indexOf(m[3]!.toLowerCase()) + 1).padStart(2, "0")}-${(m[2] ?? m[1])!.padStart(2, "0")}`);
    const posteriores = [...new Set(fechas.filter((d) => d > pub))];
    if (posteriores.length && ANUNCIO.test(t)) res.push({ portal: f.replace(/_posts\.json$/, ""), publicado: pub, titulo: textoPlano(p.title.rendered), fechas: posteriores, url: p.link });
  }
}
escribir("eventos/anuncios_anticipados.json", res);
console.log(res.length, "comunicados con fechas posteriores a su publicación");
for (const r of res) console.log(r.portal, r.publicado, r.titulo.slice(0, 100), "→", r.fechas.join(", "));
