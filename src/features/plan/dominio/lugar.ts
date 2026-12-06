// Lo que el dominio sabe de un establecimiento. Sin horario o sin precio, las listas van vacías: desconocido.
import type { Semana } from "@db/semana";
import type { EstadoUso, PRECIO_TIPOS, PRECIO_UNIDADES } from "@db/vocabularios";

export type Catalogo = "principal" | "osm";

export type HorarioObservado = { fuente: string; consultado: string; semana: Semana };

export type PrecioObservado = {
  fuente: string;
  consultado: string;
  tipo: (typeof PRECIO_TIPOS)[number];
  minCentavos: number;
  maxCentavos: number;
  moneda: string;
  unidad: (typeof PRECIO_UNIDADES)[number];
  condicion: string | null;
};

export type Lugar = {
  /** record_id del registro ancla (o del lugar OSM): la identidad pública del establecimiento. */
  ref: string;
  catalogo: Catalogo;
  nombre: string | null;
  categoria: string | null;
  subcategoria: string | null;
  estado: EstadoUso;
  lat: number | null;
  lon: number | null;
  municipio: string | null;
  /** Lo que justifica la actividad que infiere su categoría («OSM leisure=park»). */
  etiqueta: string | null;
  horarios: HorarioObservado[];
  precios: PrecioObservado[];
};
