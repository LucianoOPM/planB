// Prueba de concepto F6.6.1: puntos reales para el mapa, con las consultas de solo lectura de la aplicación. Solo servidor.
import municipios from "@plan/dominio/municipios.json";
import { catalogo } from "@plan/instancia";
import { type PuntoReferencia, SUBCATEGORIAS_DE_REFERENCIA, unificarPuntos } from "@plan/dominio/referencias";
import type { DatosMapa, PuntoMapa, Zona } from "./mapa";

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
const publico = ({ catalogo: _, ...p }: PuntoReferencia): PuntoMapa => p;
const orden = (a: PuntoMapa, b: PuntoMapa) => (a.ref < b.ref ? -1 : 1);

/** Caja [oeste, sur, este, norte] de los polígonos de un municipio (ámbito geográfico real de INEGI, ya en el repositorio). */
function cajaMunicipio(cve: string): [number, number, number, number] {
  const m = municipios.municipios.find((x) => x.cve === cve);
  if (!m) throw new Error(`municipio ${cve}`);
  const [o, s, e, n] = m.poligonos.flat(2).reduce(
    ([o, s, e, n], [x, y]) => [Math.min(o, x), Math.min(s, y), Math.max(e, x), Math.max(n, y)],
    [180, 90, -180, -90],
  );
  return [o, s, e, n];
}

/** null si no se pudo leer el catálogo. */
export async function datosParaMapa(): Promise<DatosMapa | null> {
  try {
    const crudos = await catalogo().cargarPuntos(SUBCATEGORIAS_DE_REFERENCIA);
    const todos = crudos.map(publico).sort(orden);

    // Un plan de ejemplo: un punto de cada una de estas subcategorías, en Tampico.
    const plan = ["plaza", "museo", "parque", "malecon", "templo", "playa"]
      .map((sub) => todos.find((p) => p.municipio === "038" && p.subcategoria === sub) ?? todos.find((p) => p.subcategoria === sub))
      .filter((p): p is PuntoMapa => !!p)
      .slice(0, 5);

    // Puntos con coordenadas exactamente iguales a las de otro: los casos del marcador combinado.
    const porCoordenada = Map.groupBy(todos, (p) => `${p.lat},${p.lon}`);
    const coincidentes = [...porCoordenada.values()].filter((g) => g.length > 1).slice(0, 4).flat();

    // Homónimos: mismo nombre, tipo y municipio con otro punto que no es el mismo físico (así los trata el selector).
    const unicos = unificarPuntos(crudos).map(publico);
    const claves = Map.groupBy(unicos, (p) => `${normalizar(p.nombre)}|${p.subcategoria}|${p.municipio}`);
    const homonimos = [...claves.values()].filter((g) => g.length > 1).flat().sort(orden);

    const buscar = (re: RegExp) => todos.find((p) => re.test(normalizar(p.nombre)));
    const zonas: Zona[] = [
      { id: "tampico", etiqueta: "Tampico", caja: cajaMunicipio("038") },
      { id: "madero", etiqueta: "Ciudad Madero", caja: cajaMunicipio("009") },
      { id: "altamira", etiqueta: "Altamira", caja: cajaMunicipio("003") },
    ];
    for (const [id, etiqueta, re, zoom] of [
      ["centro", "Centro de Tampico (Plaza de Armas)", /^plaza de armas/, 16],
      ["laguna", "Laguna del Carpintero", /laguna del carpintero/, 14],
      ["miramar", "Playa Miramar", /playa miramar/, 14],
    ] as const) {
      const p = buscar(re);
      if (p) zonas.push({ id, etiqueta, centro: [p.lon, p.lat], zoom });
    }
    return { plan, coincidentes, homonimos, zonas };
  } catch (e) {
    console.error(`muestra mapa: ${(e as Error).name}`);
    return null;
  }
}
