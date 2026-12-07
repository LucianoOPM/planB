// Catálogos que la aplicación consulta; quitar uno de la lista lo deshabilita. Se consultan siempre por separado.
// Ambos habilitados durante el desarrollo: la revisión legal (principal y OSM/ODbL) está pendiente antes del lanzamiento
// público (ROADMAP §3). La mezcla dentro de una experiencia la comprueba el evaluador (parametros.ts).
import type { Catalogo } from "@plan/dominio/lugar";

export const CATALOGOS_HABILITADOS: readonly Catalogo[] = ["principal", "osm"];
