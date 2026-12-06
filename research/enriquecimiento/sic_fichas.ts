// SIC: «Horarios y costos» de las fichas públicas (sic.cultura.gob.mx/ficha.php) de los registros SIC de la zona.
// Licencia: uso libre citando SIC/Secretaría de Cultura (docs/LICENCIAS.md); robots.txt solo excluye /_et.
// Uso: bun research/enriquecimiento/sic_fichas.ts
import { join } from "node:path";
import { catalogo, escribir, horarioEsAOsm, importes, leerNdjson, ndjson, obtener, textoPlano, RAIZ, HOY } from "./comun.ts";

const sic = leerNdjson(join(RAIZ, "data", "normalized", "sic", "sic_2026-12-05.ndjson"));
const porRegistro = new Map(catalogo().flatMap((l) => l.registros_origen.map((r) => [r.id, l] as const)));
const filas: any[] = [];
for (const r of sic) {
  const [, tabla, id] = r.id.split(":");
  const url = `https://sic.cultura.gob.mx/ficha.php?table=${tabla}&table_id=${id}`;
  const html = await obtener(url, `sic/${tabla}_${id}.html`);
  const secciones = [...html.matchAll(/class="titulo_datoscomplemento">([^<]*)<\/div>([\s\S]*?)<\/div>/g)]
    .map((m) => ({ titulo: m[1]!.trim(), texto: textoPlano(m[2]!) }));
  const hc = secciones.find((s) => /horario/i.test(s.titulo))?.texto ?? null;
  const modif = html.match(/Fecha de última modificación:\s*([^<]+)</)?.[1]?.trim() ?? null;
  const lugar = porRegistro.get(r.id);
  const h = horarioEsAOsm(hc);
  filas.push({
    fuente: "sic_ficha", registro: r.id, nombre: r.nombre, subcategoria: r.subcategoria,
    lugar_id: lugar?.id ?? null, estado_uso: lugar?.estado_uso ?? null, coincidencia: lugar ? "identificador_sic" : null,
    horarios_y_costos_original: hc, horario_osm: h.osm, horario_completo: h.completo,
    importes: hc ? importes(hc) : [], gratuidad_mencionada: hc ? /gratuit|libre|sin costo/i.test(hc) : false,
    otras_secciones: secciones.filter((s) => !/horario/i.test(s.titulo)).map((s) => s.titulo),
    fecha_modificacion_ficha: modif, url, licencia: "SIC: uso libre citando SIC/Secretaría de Cultura", fecha_obtencion: HOY,
  });
}
const conTexto = filas.filter((f) => f.horarios_y_costos_original);
const resumen = {
  fichas: filas.length, con_horarios_y_costos: conTexto.length,
  con_horario_osm: filas.filter((f) => f.horario_osm).length, con_horario_completo: filas.filter((f) => f.horario_completo).length,
  con_importe: filas.filter((f) => f.importes.length).length,
  por_subcategoria: Object.fromEntries([...new Set(filas.map((f) => f.subcategoria))].map((s) => [s, {
    fichas: filas.filter((f) => f.subcategoria === s).length, con_texto: conTexto.filter((f) => f.subcategoria === s).length,
  }])),
};
escribir("sic/sic_fichas.ndjson", ndjson(filas));
escribir("sic/resumen.json", resumen);
console.log(JSON.stringify(resumen, null, 2));
for (const f of conTexto) console.log(`- ${f.nombre} [${f.subcategoria}] ${f.lugar_id ?? "sin lugar"}\n  ${f.horarios_y_costos_original.replace(/\n/g, " / ")}\n  → ${f.horario_osm} (completo: ${f.horario_completo}) ${f.importes.map((i: any) => i.etiqueta + " " + i.original).join("; ")} · modif. ${f.fecha_modificacion_ficha}`);
