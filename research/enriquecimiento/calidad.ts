// Problemas de calidad del catálogo consolidado en entretenimiento, cultura, patrimonio, aire libre y compras recreativas.
// Solo reporta con evidencia y corrección sugerida; no modifica registros. Reglas por palabra clave: requieren revisión humana.
// Uso: bun research/enriquecimiento/calidad.ts
import { catalogo, distanciaM, escribir, ndjson, similitudNombre } from "./comun.ts";

const CATS = ["entretenimiento", "cultura", "patrimonio", "aire_libre"];
const SUBS_EXTRA = ["centro_comercial", "mercado"];
const MUNICIPIOS = new Set(["003", "009", "038"]); // Altamira, Ciudad Madero, Tampico
// Nombre que delata otro giro → corrección sugerida.
const GIROS: [RegExp, string, string?][] = [ // [patrón, corrección, subcategoría que ya es correcta]
  [/tacos|tamales|postres|cecina|restaurant|pizza|cafeter/i, "gastronomía: revisar subcategoría"],
  [/bolsas|cemex|congeladora|isuzu|muebles|recargas|telcel|oxxo|heb\b|emmsa|modaclean|centro auditivo|est[eé]tica|terminal|protamsa|termimar|puerto altamira/i, "comercio, servicio o industria: excluir o marcar no recomendable"],
  [/laboratorio|secretar[ií]a|archivo|instituto|escuela|\buni[oó]n de/i, "oficina o institución: contextual o excluir"],
  [/pron[oó]sticos|tragamonedas|casino|apuestas/i, "apuestas: fuera de arcade"],
  [/sal[oó]n de fiestas|eventos/i, "salon_eventos", "salon_eventos"],
  [/capilla|parroquia|iglesia|templo/i, "templo", "templo"],
  [/rancho|alberca|balneario/i, "revisar: posible balneario privado o propiedad rural"],
  [/l[aá]pida|panteon|pante[oó]n|funeral/i, "excluir: no es monumento visitable"],
  [/bicicleta|estaci[oó]n/i, "infraestructura: excluir"],
  [/^(ejido|fraccionamiento|colonia|torre \d)/i, "zona habitacional o infraestructura: excluir"],
  [/six flags|veracruz|\bslp\b|san luis potos/i, "el nombre refiere un lugar fuera de la zona: excluir o corregir coordenadas"],
];
const lugares = catalogo().filter((l) => CATS.includes(l.categoria ?? "") || SUBS_EXTRA.includes(l.subcategoria ?? ""));
const problemas: any[] = [];

for (const l of lugares) {
  const ficha = { id: l.id, catalogo: l.catalogo, nombre: l.nombre, subcategoria: l.subcategoria, estado_uso: l.estado_uso, municipio: l.municipio_cve, fuentes: l.registros_origen.map((r) => r.id) };
  const giro = GIROS.find(([re, , ok]) => re.test(l.nombre ?? "") && l.subcategoria !== ok);
  if (giro) problemas.push({ tipo: "clasificacion_dudosa", ...ficha, evidencia: `El nombre sugiere otro giro (${giro[0].source})`, correccion_sugerida: giro[1] });
  if (l.municipio_cve && !MUNICIPIOS.has(l.municipio_cve))
    problemas.push({ tipo: "fuera_de_zona", ...ficha, evidencia: `municipio_cve ${l.municipio_cve}`, correccion_sugerida: "Excluir del catálogo de los tres municipios" });
  if (l.sitio_web && /milenio|elsoldetampico|expreso|\.shop\b/i.test(l.sitio_web))
    problemas.push({ tipo: "sitio_web_ajeno", ...ficha, evidencia: l.sitio_web, correccion_sugerida: "Quitar el sitio web (no es oficial del lugar)" });
}

// Duplicados probables: mismo giro amplio, ≤300 m y nombres similares (incluye cruce con el catálogo OSM).
const pares: any[] = [];
for (let i = 0; i < lugares.length; i++) for (let j = i + 1; j < lugares.length; j++) {
  const a = lugares[i]!, b = lugares[j]!;
  if (a.lat == null || b.lat == null || a.categoria !== b.categoria) continue;
  const d = distanciaM({ lat: a.lat, lon: a.lon! }, { lat: b.lat, lon: b.lon! });
  if (d > 300) continue;
  const s = similitudNombre(a.nombre, b.nombre).similitud;
  if (s >= 0.7) pares.push([a, b, Math.round(d), s]);
}
// Agrupa los pares en componentes (un mismo lugar con varios registros).
const grupo = new Map<string, Set<string>>();
for (const [a, b] of pares) {
  const g = new Set([...(grupo.get(a.id) ?? [a.id]), ...(grupo.get(b.id) ?? [b.id])]);
  for (const id of g) grupo.set(id, g);
}
const porId = new Map(lugares.map((l) => [l.id, l]));
for (const g of new Set(grupo.values())) {
  const ls = [...g].map((id) => porId.get(id)!);
  const ps = pares.filter(([a]) => g.has(a.id));
  problemas.push({
    tipo: "duplicado_probable", ids: ls.map((l) => l.id), nombres: ls.map((l) => l.nombre), subcategorias: [...new Set(ls.map((l) => l.subcategoria))],
    estados: ls.map((l) => l.estado_uso), evidencia: `${ls.length} registros a ≤${Math.max(...ps.map((p) => p[2]))} m con similitud ≥${Math.min(...ps.map((p) => p[3])).toFixed(2)}`,
    correccion_sugerida: ls.some((l) => l.catalogo === "osm") ? "Enlazar el registro OSM con el principal (separación ODbL: solo referencia)" : "Fusionar en un solo lugar canónico al revisar la consolidación",
  });
}

escribir("calidad/problemas.ndjson", ndjson(problemas));
const cuenta = (t: string) => problemas.filter((p) => p.tipo === t).length;
const resumen = {
  lugares_revisados: lugares.length,
  clasificacion_dudosa: cuenta("clasificacion_dudosa"), fuera_de_zona: cuenta("fuera_de_zona"), sitio_web_ajeno: cuenta("sitio_web_ajeno"),
  grupos_duplicados: cuenta("duplicado_probable"),
  recomendables_afectados: new Set(problemas.flatMap((p) => p.ids ?? (p.estado_uso === "recomendable" ? [p.id] : []))).size,
  por_subcategoria: Object.fromEntries([...new Set(problemas.filter((p) => p.subcategoria).map((p) => p.subcategoria))].map((s) => [s, problemas.filter((p) => p.subcategoria === s).length])),
};
escribir("calidad/resumen.json", resumen);
console.log(JSON.stringify(resumen, null, 2));
