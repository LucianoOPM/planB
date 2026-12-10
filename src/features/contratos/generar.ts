// Contrato de la Action `generar` (ARQUITECTURA §5): qué se acepta del cliente y qué se le devuelve. Sin Astro.
// Un error se identifica por ruta y código; en las reglas propias el código es `custom` y el motivo va en `params.motivo`.
import { z } from "zod";
import { INTERESES, LIMITES } from "@config/entrada";
import { PARAMETROS } from "@config/parametros";
import { PLANTILLAS } from "@config/plantillas";
import { REFERENCIAS_ECONOMICAS } from "@config/referencias-economicas";
import { horaLocal } from "@plan/dominio/experiencia";
import type { Ficha } from "@plan/dominio/ficha";
import type { PlanGenerado } from "@plan/dominio/generar";
import type { Generacion } from "@plan/servicio";

type Ruta = (string | number)[];
export const rechazo = (path: Ruta, motivo: string) => ({ code: "custom" as const, path, params: { motivo } });

/** Los caracteres de los record_id: ASCII, así su tamaño en bytes está acotado y PostgreSQL siempre los admite. */
const ref = z.string().max(LIMITES.ref).regex(/^[a-z]+:[A-Za-z0-9_./:-]+$/);
const radioKm = z.literal(LIMITES.radiosKm).optional();

const origen = z.discriminatedUnion("tipo", [
  z.strictObject({ tipo: z.literal("gps"), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180), radioKm }),
  // Sin coordenadas: las resuelve el servidor a partir de la referencia.
  z.strictObject({ tipo: z.literal("punto"), ref, radioKm }),
  z.strictObject({ tipo: z.literal("municipio"), codigo: z.string().regex(/^\d{3}$/) }),
]);

export const fecha = z.iso.date();
export const minuto = z.int().min(0).max(1439);
export const semilla = z.string().min(1).max(LIMITES.semilla);

/**
 * Solo la forma y el horizonte (con la fecha de America/Monterrey del reloj del servidor). Que la fecha o la hora ya hayan
 * pasado no es un error de forma: lo responde el servicio (`hora_expirada`).
 */
const cuando = z.discriminatedUnion("modo", [
  z.strictObject({ modo: z.literal("hoy_ahora") }),
  z.strictObject({ modo: z.literal("indicada"), fecha, minuto }),
  z.strictObject({ modo: z.literal("propuesta"), fecha }),
]).superRefine((c, ctx) => {
  if (c.modo === "hoy_ahora") return;
  const ultima = new Date(Date.parse(horaLocal(new Date()).fecha) + LIMITES.horizonteDias * 864e5).toISOString().slice(0, 10);
  if (c.fecha > ultima) ctx.addIssue(rechazo(["fecha"], "fuera_de_horizonte"));
});

export const experiencia = z.strictObject({
  plantilla: z.string(),
  actividades: z.array(z.strictObject({ ranura: z.string(), ref }))
    .min(1).max(Math.max(...PLANTILLAS.map((p) => p.ranuras.length))),
}).superRefine(({ plantilla, actividades }, ctx) => {
  const suya = PLANTILLAS.find((p) => p.id === plantilla);
  if (!suya) return void ctx.addIssue(rechazo(["plantilla"], "desconocida"));
  actividades.forEach(({ ranura }, i) => {
    const valida = suya.ranuras.some((r) => r.id === ranura) && actividades.findIndex((a) => a.ranura === ranura) === i;
    if (!valida) ctx.addIssue(rechazo(["actividades", i, "ranura"], "no_es_de_la_plantilla"));
  });
});

const { experienciasEnMemoria, generaciones } = PARAMETROS.topes;

const memoria = z.strictObject({
  semilla,
  generacion: z.int().min(0).max(generaciones),
  experiencias: z.array(experiencia).max(experienciasEnMemoria),
  anclas: z.array(ref).max(experienciasEnMemoria),
}).superRefine(({ experiencias, anclas }, ctx) => {
  const mostradas = new Set(experiencias.flatMap((e) => e.actividades.map((a) => a.ref)));
  anclas.forEach((ancla, i) => {
    if (!mostradas.has(ancla)) ctx.addIssue(rechazo(["anclas", i], "no_mostrada"));
  });
});

/** Lo que define una búsqueda: `alternativas` la recibe igual. */
export const condiciones = {
  presupuesto: z.strictObject({ pesos: z.int().min(0).max(LIMITES.pesos), modalidad: z.enum(["total", "persona"]) }),
  personas: z.int().min(1).max(LIMITES.personas),
  menores: z.int().min(0).nullable().default(null),
  origen,
  cuando: cuando.default({ modo: "hoy_ahora" }),
  maxMinutos: z.int().min(1).max(LIMITES.maxMinutos).nullable().default(null),
  caminando: z.boolean().default(false),
  intereses: z.array(z.enum(INTERESES)).max(INTERESES.length).default([]),
};

export function revisarMenores({ menores, personas }: { menores: number | null; personas: number }, ctx: z.RefinementCtx) {
  if (menores !== null && menores > personas) ctx.addIssue(rechazo(["menores"], "supera_personas"));
}

export const peticionGenerar = z.strictObject({ ...condiciones, memoria: memoria.optional() }).superRefine(revisarMenores);

const SIN_FICHA: Ficha = { direccion: null, contactos: [], fuentes: [] };

/** El plan que ve el cliente: sin estado de uso, evidencia de clasificación ni diagnósticos de la búsqueda. */
export function planPublico({ plantilla, inicio, actividades, evaluacion }: PlanGenerado, fichas: Map<string, Ficha>) {
  return {
    plantilla,
    inicio,
    actividades: actividades.map(({ lugar }, i) => {
      const { ref, nombre, categoria, subcategoria, municipio, lat, lon, horarios } = lugar;
      const { ranura, distanciaM, tiempo, costo } = evaluacion.actividades[i]!;
      const referencia = costo.referencia && { ...costo.referencia, revisadaEl: REFERENCIAS_ECONOMICAS.revisadaEl };
      return {
        ranura,
        lugar: { ref, nombre, categoria, subcategoria, municipio, lat, lon, horarios, ...(fichas.get(ref) ?? SIN_FICHA) },
        distanciaM,
        tiempo,
        costo: { ...costo, referencia },
      };
    }),
    total: evaluacion.total,
    hallazgos: evaluacion.hallazgos,
  };
}

export function respuestaGenerar(generacion: Generacion) {
  if (generacion.tipo !== "tanda") return generacion;
  const { tipo, planes, fichas, motivo, pocaVariedad, memoria } = generacion;
  return { tipo, planes: planes.map((p) => planPublico(p, fichas)), motivo, pocaVariedad, memoria };
}

export type RespuestaGenerar = ReturnType<typeof respuestaGenerar>;
