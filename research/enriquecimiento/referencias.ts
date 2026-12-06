// Referencias económicas gastronómicas por subcategoría a partir de menús publicados (salida de menus.ts).
// Consumo de referencia por persona (PROPUESTA, no decisión): ver CONSUMO. Rango solo con muestra suficiente; si no, se
// documenta la insuficiencia. Sin imputar: un establecimiento sin los elementos necesarios no aporta muestra.
// Uso: bun research/enriquecimiento/referencias.ts
import { join } from "node:path";
import { SALIDA, escribir, leerNdjson, ndjson, HOY } from "./comun.ts";

// Marcas con sucursales en varias ciudades (lista de trabajo, no exhaustiva).
const CADENAS = /subway|kfc|kentucky|mcdonald|burger king|domino|little caesar|starbucks|dairy queen|carl.s|church|pizza hut|wingstop|chili.s|applebee|vips|sanborns|toks|italian coffee|nutrisa|super cream|holanda|cinnabon/i;
export const MUESTRA_MINIMA = 5; // establecimientos por subcategoría y canal para proponer un rango (propuesta)
const BEBIDA = /refresco|agua\b|aguas?\s+(fresca|de)|jugo|cerveza|caf[eé]|\bt[eé]\b|limonada|naranjada|coca|soda|bebida|michelada|vino|tequila|mezcal|whisk|ron\b|vodka|latte|capuch|americano|espresso|frapp|malteada|smoothie|chocolate|mojito|margarita|cocktail|coctel(?!\s+de\s+(camar|mariscos|ostion|pulpo))|clamato|licor|chela|shot/i;
const POSTRE = /postre|pastel|flan|helado|nieve|brownie|\bpay\b|churro|galleta|cheesecake|pan de elote|crepa/i;
const COMPLEMENTO = /extra|adicional|orden de|guarnici|aderezo|salsa|porci[oó]n|topping|ingrediente|papas\b|arroz\b|frijoles\b|tortillas\b/i;
const FAMILIAR = /familiar|paquete|combo para|para \d|bucket|charola|\b\d+\s*(personas|pzas|piezas)\b|kilo|\bkg\b|litro|\blt\b|botella/i;
export function tipoElemento(nombre: string, seccion: string | null) {
  const t = `${seccion ?? ""} ${nombre}`;
  if (FAMILIAR.test(t)) return "para_compartir";
  if (BEBIDA.test(t)) return "bebida";
  if (POSTRE.test(t)) return "postre";
  if (COMPLEMENTO.test(nombre)) return "complemento";
  return "principal";
}
// Consumo de referencia por persona según subcategoría (propuesta): qué elementos se suman.
const CONSUMO: Record<string, { descripcion: string; partes: ("principal" | "bebida" | "postre" | "producto")[] }> = {
  restaurante: { descripcion: "1 plato principal + 1 bebida", partes: ["principal", "bebida"] },
  tacos_antojitos: { descripcion: "1 plato principal (orden) + 1 bebida", partes: ["principal", "bebida"] },
  comida_rapida: { descripcion: "1 plato principal + 1 bebida", partes: ["principal", "bebida"] },
  mariscos: { descripcion: "1 plato principal + 1 bebida", partes: ["principal", "bebida"] },
  cafeteria_neveria: { descripcion: "1 producto (bebida, postre o alimento)", partes: ["producto"] },
  heladeria: { descripcion: "1 producto", partes: ["producto"] },
  bar: { descripcion: "2 bebidas", partes: ["bebida", "bebida"] },
  antro: { descripcion: "2 bebidas", partes: ["bebida", "bebida"] },
};
const mediana = (v: number[]) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2); };
const cuantil = (v: number[], q: number) => { const s = [...v].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * (s.length - 1) + 0.5))]!; };

if (import.meta.main) {
  const muestras: any[] = [];
  for (const m of leerNdjson(join(SALIDA, "menus", "menus.ndjson"))) {
    const items = m.items.map((i: any) => ({ ...i, tipo: tipoElemento(i.nombre, i.seccion) }));
    const med = (tipo: string) => { const v = items.filter((i: any) => tipo === "producto" ? ["principal", "bebida", "postre"].includes(i.tipo) : i.tipo === tipo).map((i: any) => i.centavos); return v.length ? mediana(v) : null; };
    for (const sub of new Set<string>(m.lugares.map((l: any) => l.subcategoria))) {
      const c = CONSUMO[sub]; if (!c) continue;
      const partes = c.partes.map(med);
      muestras.push({
        subcategoria: sub, url: m.url, canal: m.canal, cadena: m.lugares.some((l: any) => CADENAS.test(l.nombre ?? "")), lugares: m.lugares.filter((l: any) => l.subcategoria === sub).map((l: any) => l.id),
        metodo: items[0]?.metodo, elementos: items.length, por_tipo: Object.fromEntries(["principal", "bebida", "postre", "complemento", "para_compartir"].map((t) => [t, items.filter((i: any) => i.tipo === t).length])),
        consumo_referencia: c.descripcion, consumo_centavos: partes.every((p) => p != null) ? partes.reduce((a, b) => a! + b!, 0) : null,
        falta: c.partes.filter((_, k) => partes[k] == null), fecha_obtencion: m.fecha_obtencion,
      });
    }
  }
  // Solo muestras estructuradas (JSON-LD): la extracción por texto mezcla promociones, envíos y texto ajeno al menú
  // (ver muestras.ndjson); esas quedan como «requiere_revision_manual» y no entran en los rangos.
  for (const x of muestras) { x.apta = x.metodo === "json_ld" && x.consumo_centavos != null; x.estado = x.apta ? "apta" : x.metodo !== "json_ld" ? "requiere_revision_manual" : "faltan_elementos"; }
  const validas = muestras.filter((x) => x.apta);
  const referencias: Record<string, any> = {};
  for (const [sub, c] of Object.entries(CONSUMO)) {
    const porCanal = (filtro: (x: any) => boolean) => {
      const v = validas.filter((x) => x.subcategoria === sub && filtro(x)).map((x) => x.consumo_centavos);
      return v.length >= MUESTRA_MINIMA
        ? { establecimientos: v.length, p25: cuantil(v, 0.25), mediana: mediana(v), p75: cuantil(v, 0.75) }
        : { establecimientos: v.length, estado: "muestra_insuficiente" };
    };
    referencias[sub] = {
      consumo_referencia: c.descripcion, unidad: "persona", tipo_precio: "estimacion_subcategoria",
      todas: porCanal(() => true), pedido_en_linea: porCanal((x) => x.canal === "pedido_en_linea"), no_especificado: porCanal((x) => x.canal !== "pedido_en_linea"),
      cadenas: validas.filter((x) => x.subcategoria === sub && x.cadena).length, independientes: validas.filter((x) => x.subcategoria === sub && !x.cadena).length,
      muestras_no_aptas: muestras.filter((x) => x.subcategoria === sub && !x.apta).length,
    };
  }
  escribir("referencias/muestras.ndjson", ndjson(muestras));
  escribir("referencias/referencias.json", { fecha: HOY, muestra_minima: MUESTRA_MINIMA, nota: "Montos en centavos MXN. Rangos p25–p75 entre establecimientos; propuesta pendiente de aprobación", referencias });
  console.log(JSON.stringify(referencias, null, 1));
}
