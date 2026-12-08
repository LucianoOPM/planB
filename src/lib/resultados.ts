// Lo que dicen los resultados (PRODUCTO §2.5 y §3.6), sin React. Todo sale del plan que devolvió el servidor y de las
// condiciones activas: nada se calcula de nuevo ni se supone. La economía está en `costos.ts`.
import type { NombreIcono } from "@components/Icono";
import { PARAMETROS } from "@config/parametros";
import type { Condiciones, Plan, Tanda } from "./busqueda";
import { costoDelPlan } from "./costos";
import { dia, distancia, duracion, hora, pesos } from "./formatos";
import { nombreMunicipio, SUBCATEGORIAS, type Ubicacion } from "./ubicacion";

/** Nombre, icono y bloque de color de cada plantilla (PRODUCTO §3.3; Penpot, resultados). */
export const EXPERIENCIAS: Record<string, { titulo: string; icono: NombreIcono; fondo: string }> = {
  paseo_aire_libre: { titulo: "Paseo al aire libre", icono: "arbol", fondo: "bg-menta text-carbon" },
  salir_a_comer: { titulo: "Salir a comer", icono: "cubiertos", fondo: "bg-coral text-carbon" },
  cafe_y_dulce: { titulo: "Café y algo dulce", icono: "cafe", fondo: "bg-coral text-carbon" },
  visita_cultural: { titulo: "Visita cultural", icono: "museo", fondo: "bg-azul text-carbon" },
  salida_diversion: { titulo: "Salida de diversión", icono: "boleto", fondo: "bg-amarillo text-carbon" },
  salida_compras: { titulo: "Salida de compras", icono: "bolsa", fondo: "bg-amarillo text-carbon" },
  noche_fuera: { titulo: "Noche fuera", icono: "luna", fondo: "bg-carbon text-crema oscuro:bg-isla" },
  // Sin maqueta propia: comparte el bloque de los paseos.
  paseo_y_comida: { titulo: "Paseo y algo de comer", icono: "arbol", fondo: "bg-menta text-carbon" },
  recorrido_ciudad: { titulo: "Recorrido por la ciudad", icono: "ruta", fondo: "bg-menta text-carbon" },
};

export const experienciaDe = (plantilla: string) =>
  EXPERIENCIAS[plantilla] ?? { titulo: "Plan", icono: "asterisco" as const, fondo: "bg-menta text-carbon" };

export const tipoDe =({ subcategoria }: { subcategoria: string | null }) => SUBCATEGORIAS[subcategoria ?? ""] ?? "Lugar";
export const nombreDe = (lugar: { nombre: string | null; subcategoria: string | null }) => lugar.nombre ?? tipoDe(lugar);

export const limiteDe = ({ presupuesto: { pesos: n, modalidad }, personas }: Condiciones) =>
  n * 100 * (modalidad === "persona" ? personas : 1);

/** Duración, distancia al primer lugar y, cuando toca, la hora sugerida y el cambio de día. */
export function metaDePlan({ inicio, actividades, total }: Plan, modo: NonNullable<Condiciones["cuando"]>["modo"]): string {
  const metros = actividades[0]?.distanciaM;
  const fin = actividades.at(-1)?.tiempo?.finMin;
  return [
    modo === "propuesta" && `Hora sugerida: ${hora(inicio.minuto)}`,
    total.minutos !== null && duracion(total.minutos),
    metros != null && `empieza a ${distancia(metros)}`,
    fin !== undefined && fin >= 1440 && `termina al día siguiente (${hora(fin)})`,
  ].filter(Boolean).join(" · ");
}

const paradas = (n: number) => `${n} ${n === 1 ? "parada" : "paradas"}`;

/** Lo propio de un plan: horario, cierre, precios que no cuadran y público. La economía va aparte. */
export function avisosDelPlan({ actividades, hallazgos }: Plan): string[] {
  const hay = (codigo: Plan["hallazgos"][number]["codigo"]) => hallazgos.filter((h) => h.codigo === codigo);
  const sinHorario = hay("horario_desconocido").length;
  const discrepa = hay("horario_discrepante").length;
  const publicado = actividades.every((a) => a.tiempo?.horario === "compatible");
  const cierres = actividades.flatMap((a, i) => {
    const corta = a.tiempo?.reducidaPor === "cierre" || hay("cierre_proximo").some((h) => h.actividad === i);
    return corta && a.tiempo?.cierraMin != null ? [`Cierra a las ${hora(a.tiempo.cierraMin)}`] : [];
  });
  return [
    publicado && `Dentro del horario ${hay("horario_habitual").length ? "habitual " : ""}publicado`,
    sinHorario > 0 && (sinHorario === actividades.length ? "Horario no confirmado" : `Horario no confirmado en ${paradas(sinHorario)}`),
    discrepa > 0 && "Hay horarios publicados que no coinciden",
    ...new Set(cierres),
    hay("precio_discrepante").length > 0 && "Hay precios publicados que no coinciden",
    hay("adultos_con_menores").length ? "Orientado a adultos: van menores" : hay("orientado_a_adultos").length > 0 && "Orientado a adultos",
  ].filter((aviso): aviso is string => Boolean(aviso));
}

/** Los supuestos que valen para todos los planes: se dicen una sola vez (DESIGN, anexo). */
export function notasGenerales(planes: Plan[], condiciones: Condiciones): string[] {
  return [
    limiteDe(condiciones) ? "Transporte aparte" : "Transporte aparte: llegar puede costar",
    condiciones.origen.tipo === "municipio" && "No incluye llegar al primer lugar",
    planes.some((p) => p.actividades[0]?.distanciaM != null) && "Distancias en línea recta",
    "Disponibilidad no verificada",
  ].filter((nota): nota is string => Boolean(nota));
}

const lugarElegido = (u: Ubicacion) =>
  u.tipo === "punto" ? `Cerca de ${u.nombre}` : u.tipo === "gps" ? "Desde tu ubicación" : `En todo ${nombreMunicipio(u.codigo)}`;

/** Dos líneas: dinero y personas; momento y lo que acota. `otroOrigen` solo si la cabecera ya muestra uno distinto. */
export function resumenDeCondiciones(c: Condiciones, otroOrigen?: Ubicacion): [string, string] {
  const { presupuesto: { pesos: n, modalidad }, personas, menores, origen, maxMinutos, caminando } = c;
  const cuando = c.cuando ?? { modo: "hoy_ahora" };
  const gente = `${personas} ${personas === 1 ? "persona" : "personas"}`;
  const dinero = modalidad === "total"
    ? `${pesos(n)} en total · ${gente}`
    : [`${pesos(n)} por persona`, gente, personas > 1 && `${pesos(n * personas)} en total`].filter(Boolean).join(" · ");
  const momento = cuando.modo === "hoy_ahora" ? "Hoy, desde ahora"
    : cuando.modo === "propuesta" ? `${dia(cuando.fecha)} · hora sugerida en cada plan`
    : `${dia(cuando.fecha)}, ${hora(cuando.minuto)}`;
  const resto = [
    otroOrigen && lugarElegido(otroOrigen),
    momento,
    origen.tipo !== "municipio" && `hasta ${origen.radioKm ?? PARAMETROS.radioKmPredeterminado} km`,
    maxMinutos && `máx. ${duracion(maxMinutos)}`,
    menores && `${menores} ${menores === 1 ? "menor" : "menores"}`,
    caminando && "caminando",
  ].filter(Boolean).join(" · ");
  return [dinero, resto.charAt(0).toUpperCase() + resto.slice(1)];
}

/** Se adapta a cuántos salieron y a cuánto se sabe de ellos; nunca promete más de lo que hay. */
export function encabezado(
  planes: Plan[], condiciones: Condiciones, { motivo, pocaVariedad }: Pick<Tanda, "motivo" | "pocaVariedad">,
): { titulo: string; texto: string } {
  if (planes.length === 1) {
    return { titulo: "Encontramos un plan", texto: motivo === "agotado" ? "Con estas condiciones solo sale uno." : "Por ahora salió uno." };
  }
  const limite = limiteDe(condiciones);
  const costos = planes.map((p) => ({ ...costoDelPlan(p, condiciones.personas, limite), min: p.total.minCentavos }));
  const resto = pocaVariedad ? ". Salieron parecidas: cambia los intereses para variar."
    : costos.every((c) => c.cabe === "si") ? (limite ? ` para tus ${pesos(limite / 100)}.` : " sin costo.")
    : costos.every((c) => c.cabe === "no_se_sabe" && !c.min) ? ". En ninguna conocemos todavía el costo."
    : costos.some((c) => c.cabe === "no_se_sabe") ? ". Confirma lo que falta antes de ir."
    : ". Revisa el costo de cada una antes de ir.";
  return { titulo: "¡Ya hay plan!", texto: `${planes.length} ideas${resto}` };
}

/** Atribución breve de cada fuente (LICENCIAS); los textos completos están en «Acerca de los datos». */
export const FUENTES: Record<string, string> = {
  denue: "INEGI (DENUE)",
  overture: "Overture Maps Foundation",
  sic: "Sistema de Información Cultural, Secretaría de Cultura",
  alltheplaces: "All The Places",
  osm: "© OpenStreetMap contributors (ODbL)",
};

/** Las fuentes de lo que se muestra: de los registros del lugar, sus horarios y sus precios. */
export function fuentesDe(planes: Plan[]): string[] {
  const usadas = new Set(planes.flatMap((p) => p.actividades.flatMap(({ lugar, costo }) => [
    ...lugar.fuentes.map((f) => f.id),
    ...lugar.horarios.map((h) => h.fuente),
    ...costo.tarifas.map((t) => t.fuente),
  ])));
  return Object.keys(FUENTES).filter((id) => usadas.has(id));
}
