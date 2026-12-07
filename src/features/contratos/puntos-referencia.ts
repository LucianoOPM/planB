// Contrato de la Action `puntosReferencia` (ARQUITECTURA §5): sin parámetros; de cada punto, solo lo necesario para
// elegirlo como origen. Las coordenadas las pone el servidor al generar. Sin Astro.
import { z } from "zod";
import type { PuntoReferencia } from "@plan/dominio/referencias";

export const peticionPuntosReferencia = z.strictObject({});

export const respuestaPuntosReferencia = (puntos: PuntoReferencia[]) => ({
  puntos: puntos.map(({ ref, nombre, subcategoria, municipio }) => ({ ref, nombre, subcategoria, municipio })),
});

export type RespuestaPuntosReferencia = ReturnType<typeof respuestaPuntosReferencia>;
