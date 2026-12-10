// Puntos de referencia: lugares conocidos que el usuario puede elegir como origen. Es una elegibilidad distinta de la de
// candidato a recomendar (PRODUCTO §2.1).
import type { EstadoUso } from "@db/vocabularios";
import { metrosEntre } from "./geografia";
import type { Catalogo, Lugar } from "./lugar";

/** Los usan la consulta del repositorio y `esPuntoDeReferencia`. Lista de admitidos: un estado nuevo no entra solo. */
export const ESTADOS_DE_REFERENCIA: readonly EstadoUso[] = ["recomendable", "contextual"];

/** Subcategorías que sirven de referencia. `recinto_espectaculos` queda fuera: mezcla salones, academias y cafés que no orientan a nadie. */
export const SUBCATEGORIAS_DE_REFERENCIA = [
  "parque", "plaza", "playa", "malecon", "area_natural", "marina_muelle",
  "monumento", "sitio_historico", "zona_arqueologica", "templo",
  "museo", "galeria", "centro_cultural", "teatro", "auditorio", "biblioteca",
  "centro_comercial", "mercado",
];

/** La misma elegibilidad con la que se listan: para comprobar un punto que envía el cliente. */
export const esPuntoDeReferencia = (l: Pick<Lugar, "estado" | "subcategoria" | "lat" | "lon">) =>
  ESTADOS_DE_REFERENCIA.includes(l.estado) && SUBCATEGORIAS_DE_REFERENCIA.includes(l.subcategoria ?? "") && l.lat !== null && l.lon !== null;

/** Por debajo de esta distancia, dos filas con el mismo nombre y tipo son el mismo punto (medido: ≤ 60 m o ≥ 149 m). */
const METROS_MISMO_PUNTO = 100;

export type PuntoReferencia = {
  ref: string; catalogo: Catalogo; nombre: string; subcategoria: string; municipio: string; lat: number; lon: number; direccion: string | null;
};

const normalizar = (nombre: string) => nombre.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Quita repeticiones del mismo punto físico (nunca entre catálogos) y conserva la de menor referencia. */
export function unificarPuntos(puntos: PuntoReferencia[]): PuntoReferencia[] {
  const vistos = new Map<string, PuntoReferencia[]>();
  return [...puntos].sort((a, b) => (a.ref < b.ref ? -1 : 1)).filter((p) => {
    const clave = `${p.catalogo}|${p.subcategoria}|${normalizar(p.nombre)}`;
    const iguales = vistos.get(clave) ?? [];
    if (iguales.some((q) => metrosEntre(p, q) <= METROS_MISMO_PUNTO)) return false;
    vistos.set(clave, [...iguales, p]);
    return true;
  });
}
