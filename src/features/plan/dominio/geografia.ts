// Geometría pura (WGS84, lon/lat), sin dependencias ni APIs de plataforma: la usan la normalización del catálogo y la
// cobertura de la aplicación, en el servidor y en el navegador.

type Anillo = number[][];
type Poligono = Anillo[]; // [exterior, ...huecos]
export type Municipio = { cve: string; nombre: string; poligonos: Poligono[]; bbox: [number, number, number, number] };

function enAnillo(x: number, y: number, a: Anillo): boolean {
  let dentro = false;
  for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
    const [xi, yi] = a[i], [xj, yj] = a[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

export function enPoligono(x: number, y: number, p: Poligono): boolean {
  if (!enAnillo(x, y, p[0])) return false;
  for (let k = 1; k < p.length; k++) if (enAnillo(x, y, p[k])) return false;
  return true;
}

export function crearMunicipio(cve: string, nombre: string, geo: { type: string; coordinates: any }): Municipio {
  const poligonos: Poligono[] = geo.type === "MultiPolygon" ? geo.coordinates : [geo.coordinates];
  let [minx, miny, maxx, maxy] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of poligonos) for (const [x, y] of p[0]) {
    minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y);
  }
  return { cve, nombre, poligonos, bbox: [minx, miny, maxx, maxy] };
}

/** CVE_MUN del polígono que contiene el punto, o null. */
export function asignarMunicipio(lon: number, lat: number, municipios: Municipio[]): string | null {
  for (const m of municipios) {
    const [minx, miny, maxx, maxy] = m.bbox;
    if (lon < minx || lon > maxx || lat < miny || lat > maxy) continue;
    if (m.poligonos.some((p) => enPoligono(lon, lat, p))) return m.cve;
  }
  return null;
}

/** Distancia aproximada en metros (plano local): solo para comparar puntos cercanos. */
export const metrosEntre = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  Math.hypot((a.lat - b.lat) * 111_320, (a.lon - b.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180));

/** Margen máximo aprobado para lugares costeros fuera de los polígonos (2026-12-05). */
export const TOLERANCIA_COSTERA_M = 300;

/**
 * Tolerancia costera: el punto está en el lado del mar si ningún borde de la zona queda al este
 * (rayo hacia el este libre) y el primer borde hacia el oeste está a ≤ maxM metros.
 * Se rechaza si el punto cae en otro municipio de Tamaulipas. Las coordenadas no se modifican.
 */
export function toleranciaCostera(lon: number, lat: number, zona: Municipio[], vecinos: Municipio[], maxM = TOLERANCIA_COSTERA_M) {
  if (asignarMunicipio(lon, lat, vecinos)) return null;
  let mejor: { cve: string; dx: number } | null = null;
  for (const m of zona) for (const p of m.poligonos) for (const a of p) {
    for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
      const [xi, yi] = a[i], [xj, yj] = a[j];
      if ((yi > lat) === (yj > lat)) continue;
      const xc = ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
      if (xc > lon) return null; // hay territorio de la zona al este: no es el lado del mar
      if (!mejor || lon - xc < mejor.dx) mejor = { cve: m.cve, dx: lon - xc };
    }
  }
  if (!mejor) return null;
  const metros = mejor.dx * 111_320 * Math.cos((lat * Math.PI) / 180);
  return metros <= maxM ? { cve: mejor.cve, distancia_m: Math.round(metros) } : null;
}

const rad = (grados: number) => (grados * Math.PI) / 180;

/** Distancia en línea recta (Haversine): la que el planificador usa para radio, traslados y compacidad. */
export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
