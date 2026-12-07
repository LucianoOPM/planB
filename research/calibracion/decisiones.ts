// Qué cambia al permitir ambos catálogos en una tanda o mezclarlos dentro de un plan. Uso: bun research/calibracion/decisiones.ts
import { PARAMETROS } from "@config/parametros";
import { haversineKm } from "@plan/dominio/geografia";
import { CatalogoRepositorio } from "@plan/repositorio";
import { PlanServicio } from "@plan/servicio";
import { ORIGENES, db, nombrar, pct, peticion, repositorio, tanda } from "./comun";

const semillas = (n: number) => Array.from({ length: n }, (_, i) => `d${i}`);

console.log("### Catálogos: solo principal, ambos en planes separados (actual) y mezcla dentro de un plan (12:00, 6 orígenes, 20 semillas)");
const modalidades = [
  ["solo principal", new PlanServicio(new CatalogoRepositorio(db, ["principal"])), false],
  ["solo OSM", new PlanServicio(new CatalogoRepositorio(db, ["osm"])), false],
  ["ambos separados", new PlanServicio(repositorio), false],
  ["mezcla", new PlanServicio(repositorio), true],
] as const;
for (const pesos of [1000, 0]) {
  console.log(`\n  Presupuesto $${pesos}`);
  for (const [nombre, s, mezclar] of modalidades) {
    PARAMETROS.mezclarCatalogos = mezclar;
    let tandas = 0, incompletas = 0, vacias = 0, planes = 0, conOsm = 0, mezclados = 0, tandasCombinadas = 0;
    const plantillas = new Map<string, number>();
    let ejemploMezcla = "", ejemploTanda = "";
    const cercanos = new Set<string>();
    for (const [, origen] of ORIGENES) {
      for (const semilla of semillas(20)) {
        const t = await tanda(peticion(origen, { semilla, presupuesto: { pesos, modalidad: "total" } }), s);
        tandas++;
        incompletas += Number(t.planes.length < 3);
        vacias += Number(!t.planes.length);
        for (const x of t.planes) {
          planes++;
          plantillas.set(x.plantilla, (plantillas.get(x.plantilla) ?? 0) + 1);
          const catalogos = new Set(x.actividades.map((a) => a.lugar.catalogo));
          conOsm += Number(catalogos.has("osm"));
          if (catalogos.size > 1) { mezclados++; ejemploMezcla ||= nombrar(x); }
        }
        const lugares = t.planes.flatMap((x, n) => x.actividades.map((a) => ({ ...a.lugar, n })));
        if (new Set(lugares.map((l) => l.catalogo)).size > 1) {
          tandasCombinadas++;
          ejemploTanda ||= t.planes.map(nombrar).join(" | ");
        }
        for (const a of lugares) for (const b of lugares) {
          if (a.n !== b.n && a.catalogo === "osm" && b.catalogo === "principal" && haversineKm({ lat: a.lat!, lon: a.lon! }, { lat: b.lat!, lon: b.lon! }) <= 0.1 && a.subcategoria === b.subcategoria) {
            cercanos.add(`«${a.nombre}» (OSM) y «${b.nombre}» (principal)`);
          }
        }
      }
    }
    console.log(`    ${nombre}: ${planes} planes en ${tandas} tandas, ${incompletas} incompletas (${vacias} vacías); con OSM ${pct(conOsm, planes)}; planes mezclados ${mezclados}; tandas con ambos catálogos ${pct(tandasCombinadas, tandas)}`);
    console.log(`      plantillas: ${[...plantillas].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ") || "—"}`);
    if (cercanos.size) console.log(`      misma tanda, misma subcategoría a ≤ 100 m en distinto catálogo: ${cercanos.size} pares, p. ej. ${[...cercanos].slice(0, 3).join("; ")}`);
    if (ejemploMezcla) console.log(`      ejemplo mezclado: ${ejemploMezcla}`);
    if (nombre === "ambos separados" && ejemploTanda) console.log(`      ejemplo de tanda con ambos: ${ejemploTanda}`);
  }
}
PARAMETROS.mezclarCatalogos = false;

await db.$client.close();
