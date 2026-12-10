// ¿Está cubierta una ubicación? Función pura para el navegador y el servidor. No cambia la ubicación recibida ni asume otro
// municipio: fuera de cobertura devuelve null (PRODUCTO §2.1).
import { asignarMunicipio, crearMunicipio, toleranciaCostera, type Municipio } from "./geografia";
import copia from "./municipios.json";

/** `costa`: línea (lon, lat) de la costa marítima, único borde de la zona junto al que se admite la tolerancia. */
export type Geometria = { zona: Municipio[]; costa: number[][] };
export type Cobertura = { municipio: string; metodo: "poligono" | "tolerancia_costera" };

const ZONA: Geometria = {
  zona: copia.municipios.map((m) => crearMunicipio(m.cve, m.nombre, { type: "MultiPolygon", coordinates: m.poligonos })),
  costa: copia.costa,
};

/** Los municipios que se pueden elegir, en el orden en que se ofrecen. */
export const MUNICIPIOS = ZONA.zona.map(({ cve, nombre }) => ({ codigo: cve, nombre })).sort((a, b) => b.codigo.localeCompare(a.codigo));

/** Para el origen «solo municipio», que no tiene coordenadas que comprobar. */
export const municipioCubierto = (codigo: string) => ZONA.zona.some((m) => m.cve === codigo);

/** Metros hasta la costa mirando hacia el oeste (misma medida que `toleranciaCostera`); Infinity si no hay costa ahí. */
function metrosACosta(lon: number, lat: number, costa: number[][]): number {
  let dx = Infinity;
  for (let i = 1; i < costa.length; i++) {
    const [xi, yi] = costa[i - 1]!, [xj, yj] = costa[i]!;
    if ((yi! > lat) === (yj! > lat)) continue;
    const xc = ((xj! - xi!) * (lat - yi!)) / (yj! - yi!) + xi!;
    if (xc <= lon) dx = Math.min(dx, lon - xc);
  }
  return Math.round(dx * 111_320 * Math.cos((lat * Math.PI) / 180));
}

export function cobertura({ lat, lon }: { lat: number; lon: number }, geo: Geometria = ZONA): Cobertura | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const dentro = asignarMunicipio(lon, lat, geo.zona);
  if (dentro) return { municipio: dentro, metodo: "poligono" };
  // Mar adentro, y el primer borde de la zona hacia el oeste tiene que ser la costa: ni el río ni un límite terrestre.
  const t = toleranciaCostera(lon, lat, geo.zona, []);
  return t && metrosACosta(lon, lat, geo.costa) === t.distancia_m ? { municipio: t.cve, metodo: "tolerancia_costera" } : null;
}
