// Consolida los resultados experimentales en tres archivos uniformes (horarios, precios específicos, eventos) y la matriz
// de fuentes (automatización y permisos). No toca el catálogo ni la base. Ejecutar después de atp.ts, recreativos.ts y
// eventos_curados.ts. Uso: bun research/enriquecimiento/consolidar.ts
import { existsSync } from "node:fs";
import { join } from "node:path";
import { SALIDA, escribir, leerNdjson, ndjson, HOY } from "./comun.ts";

const leer = (rel: string) => (existsSync(join(SALIDA, rel)) ? leerNdjson(join(SALIDA, rel)) : []);

// automatizable: «si» (estructura estable sin intervención), «parcial» (HTML sin estructura fija, requiere revisión), «no» (manual).
// permiso: «confirmado» (licencia o términos explícitos), «sin_confirmar» (sin términos que lo prohíban ni lo autoricen).
export const FUENTES = [
  { id: "alltheplaces", nombre: "All The Places", datos: ["horario"], automatizable: "si", permiso: "confirmado", licencia: "CC0-1.0", evidencia: "Licencia CC0 declarada en alltheplaces.xyz; GeoJSON por spider", frecuencia_propuesta: "30 días (run semanal de ATP)" },
  { id: "sic", nombre: "Sistema de Información Cultural, fichas", datos: ["horario", "precio"], automatizable: "parcial", permiso: "confirmado", licencia: "Uso libre citando SIC/Secretaría de Cultura", evidencia: "Términos de datos abiertos del SIC; la sección «Horarios y costos» es texto libre que requiere revisión de las condiciones", frecuencia_propuesta: "30 días" },
  { id: "sitio_oficial", nombre: "Sitios oficiales de lugares (Altama, MATT, Turibus)", datos: ["horario", "precio"], automatizable: "parcial", permiso: "sin_confirmar", licencia: null, evidencia: "Sin términos de uso visibles; robots.txt permite el acceso. HTML distinto por sitio", frecuencia_propuesta: "30 días" },
  { id: "menu_json_ld", nombre: "Menús con JSON-LD schema.org (OlaClick y sitios propios)", datos: ["muestra_gastronomica"], automatizable: "si", permiso: "sin_confirmar", licencia: null, evidencia: "Sin términos visibles; datos estructurados publicados por el establecimiento", frecuencia_propuesta: "30 días (revisión de referencias, no por lugar)" },
  { id: "menu_texto", nombre: "Menús en HTML sin estructura", datos: ["muestra_gastronomica"], automatizable: "parcial", permiso: "sin_confirmar", licencia: null, evidencia: "Importes extraídos del texto: etiquetas imprecisas, requieren revisión", frecuencia_propuesta: "Revisión manual de la muestra" },
  { id: "wp_municipal", nombre: "Portales municipales (WordPress REST de Tampico y Ciudad Madero)", datos: ["evento"], automatizable: "parcial", permiso: "sin_confirmar", licencia: null, evidencia: "API pública; Tampico declara Content-Signal use=reference, ai-train=no. Fechas en texto libre: la detección requiere revisión", frecuencia_propuesta: "24 h" },
  { id: "cartelera_metro", nombre: "Cartelera mensual del Espacio Cultural Metropolitano (PDF)", datos: ["evento"], automatizable: "no", permiso: "sin_confirmar", licencia: null, evidencia: "PDF de imágenes enlazado desde el canal oficial; transcripción manual (OCR no autorizado)", frecuencia_propuesta: "Mensual, manual" },
];
const fuente = (id: string) => FUENTES.find((f) => f.id === id)!;
// ATP tiene coordenadas en la zona con direcciones de otro estado (p. ej. un Liverpool de Cabo San Lucas).
const dirEnZona = (d: string | null) => !/\bc\.?\s?p\.?\s*(?!89)\d{5}\b/i.test(d ?? ""); // código postal ajeno a la zona (89xxx)

if (import.meta.main) {
  const horarios = [
    ...leer("atp/atp_zona.ndjson").filter((a) => a.giro_plan_b && a.horario_original && a.lugar_id).map((a) => ({
      lugar_id: a.lugar_id, nombre_lugar: a.lugar_nombre, subcategoria: a.subcategoria, estado_uso: a.estado_uso,
      valor_original: a.horario_original, opening_hours: a.horario_original, fuente: "alltheplaces", fuente_registro: `${a.spider}:${a.ref}`,
      url: a.url, licencia: a.licencia, fecha_fuente: a.fecha_fuente, fecha_obtencion: a.fecha_obtencion, fecha_comprobacion: a.fecha_obtencion,
      coincidencia: a.coincidencia, incorporable: a.coincidencia.nivel === "confiable" && dirEnZona(a.direccion),
      limitaciones: !dirEnZona(a.direccion) ? "Dirección de ATP fuera de la zona (error de la fuente): no incorporar" : a.coincidencia.nivel === "confiable" ? "Horario de la cadena publicado en su localizador" : "Coincidencia probable: revisar antes de incorporar",
    })),
    ...leer("recreativos/precios_horarios.ndjson").filter((r) => r.dato === "horario").map((r) => ({
      lugar_id: r.lugar_id, nombre_lugar: r.nombre, subcategoria: null, estado_uso: null, valor_original: r.valor_original, opening_hours: r.normalizado.opening_hours,
      fuente: r.fuente.startsWith("Sistema") ? "sic" : "sitio_oficial", fuente_registro: null, url: r.url, licencia: fuente(r.fuente.startsWith("Sistema") ? "sic" : "sitio_oficial").licencia,
      fecha_fuente: null, fecha_obtencion: r.fecha_obtencion, fecha_comprobacion: r.fecha_comprobacion,
      coincidencia: { nivel: r.lugar_id ? "identificador" : "sin_lugar" }, incorporable: !!r.lugar_id, limitaciones: r.limitaciones,
    })),
  ];
  const precios = leer("recreativos/precios_horarios.ndjson").filter((r) => r.dato === "precio").map((r) => ({
    lugar_id: r.lugar_id, nombre_lugar: r.nombre, valor_original: r.valor_original, centavos: r.normalizado.centavos, moneda: "MXN",
    unidad_cobro: r.normalizado.unidad, condicion: r.normalizado.condicion, tipo_precio: r.tipo_precio,
    fuente: r.fuente.startsWith("Sistema") ? "sic" : "sitio_oficial", url: r.url, fecha_obtencion: r.fecha_obtencion, fecha_comprobacion: r.fecha_comprobacion,
    incorporable: !!r.lugar_id, limitaciones: r.limitaciones,
  }));
  const eventos = leer("eventos/eventos_metro_2026-12.ndjson").map((e) => ({
    titulo: e.titulo, tipo: e.tipo, fecha_inicio: e.fecha_inicio, fecha_fin: e.fecha_fin, horas_inicio: e.horas_inicio, hora_conocida: e.hora_conocida,
    lugar_id: e.lugar_id, recinto: e.recinto, municipio: e.municipio, precio: e.precio, estado: e.estado, venta_informes: e.venta_informes,
    fuente: "cartelera_metro", url: e.url, enlace_oficial: e.enlace_oficial, fecha_obtencion: e.fecha_obtencion, fecha_comprobacion: HOY,
    incorporable: e.estado === "vigente", limitaciones: `Transcripción manual de la página ${e.pagina_pdf} del PDF${e.nota ? "; " + e.nota : ""}`,
  }));
  escribir("consolidado/horarios.ndjson", ndjson(horarios));
  escribir("consolidado/precios_especificos.ndjson", ndjson(precios));
  escribir("consolidado/eventos.ndjson", ndjson(eventos));
  escribir("consolidado/fuentes.json", FUENTES);
  console.log(JSON.stringify({
    horarios: horarios.length, horarios_incorporables: horarios.filter((h) => h.incorporable).length,
    lugares_con_horario_incorporable: new Set(horarios.filter((h) => h.incorporable).map((h) => h.lugar_id)).size,
    precios: precios.length, precios_incorporables: precios.filter((p) => p.incorporable).length,
    eventos: eventos.length, eventos_vigentes: eventos.filter((e) => e.incorporable).length,
  }, null, 1));
}
