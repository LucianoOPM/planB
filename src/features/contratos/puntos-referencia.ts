// Contrato de la Action `puntosReferencia` (ARQUITECTURA §5): sin parámetros; de cada punto, lo necesario para elegirlo
// como origen. Las coordenadas y la dirección sirven para distinguir homónimos; al generar, el servidor usa las suyas. Sin Astro.
import { z } from "zod";
import type { PuntoReferencia } from "@plan/dominio/referencias";

export const peticionPuntosReferencia = z.strictObject({});

export const respuestaPuntosReferencia = (puntos: PuntoReferencia[]) => ({
  puntos: puntos.map(({ ref, nombre, subcategoria, municipio, lat, lon, direccion }) => ({ ref, nombre, subcategoria, municipio, lat, lon, direccion })),
});

export type RespuestaPuntosReferencia = ReturnType<typeof respuestaPuntosReferencia>;
