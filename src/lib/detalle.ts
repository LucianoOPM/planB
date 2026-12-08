// Lo que dice el detalle de un plan (PRODUCTO §2.5 y §3.6), sin React. Todo sale del plan que devolvió el servidor, de las
// condiciones activas y del origen elegido: nada se calcula de nuevo ni se supone. La economía está en `costos.ts`.
import type { NombreIcono } from "@components/Icono";
import type { Semana } from "@db/semana";
import { enlaceDe, type Ficha } from "@plan/dominio/ficha";
import type { PrecioObservado } from "@plan/dominio/lugar";
import type { Condiciones, Plan } from "./busqueda";
import { dia, diaDespues, distancia, duracion, fechaCorta, hora, pesos } from "./formatos";
import { notasGenerales } from "./resultados";
import { nombreMunicipio, type Ubicacion } from "./ubicacion";

type Lugar = Plan["actividades"][number]["lugar"];

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** «mié 9», para decir a qué día pertenece una hora que ya pasó la medianoche. */
export const diaDe = (fecha: string, minuto: number) => dia(diaDespues(fecha, Math.floor(minuto / 1440))).replace(/ \S+$/, "");

/** «17:00 a 19:30», con el día cuando termina en otro; null si no hay tiempos. */
export function horasDelPlan({ inicio, actividades }: Plan): string | null {
  const fin = actividades.at(-1)?.tiempo?.finMin;
  if (fin === undefined) return null;
  return `${hora(inicio.minuto)} a ${hora(fin)}${fin >= 1440 ? ` (${diaDe(inicio.fecha, fin)})` : ""}`;
}

/** Con municipio no hay origen exacto ni salida. `elegido` da el nombre del punto con el que se buscó. */
export function origenDelPlan({ origen }: Condiciones, elegido?: Ubicacion) {
  if (origen.tipo === "municipio") {
    return {
      sale: false as const, titulo: "Empiezas en el primer lugar",
      texto: `Buscaste en todo ${nombreMunicipio(origen.codigo)}: el traslado hasta ahí no está incluido.`,
    };
  }
  const nombre = origen.tipo === "gps" ? "tu ubicación" : elegido?.tipo === "punto" ? elegido.nombre : "el punto que elegiste";
  return { sale: true as const, titulo: `Sales de ${nombre}`, icono: (origen.tipo === "gps" ? "mira" : "pin") as NombreIcono };
}

/** El tiempo reservado para llegar a la parada y la distancia en línea recta; no es un tiempo de viaje calculado. */
export function margenDeTraslado({ actividades }: Plan, i: number): string | null {
  const { distanciaM, tiempo } = actividades[i]!;
  if (distanciaM === null || !tiempo) return null;
  return `Margen de traslado: ${duracion(tiempo.trasladoMin) || "0 min"} · ${distancia(distanciaM)}`;
}

const hayEn = ({ hallazgos }: Plan, i: number) => (codigo: Plan["hallazgos"][number]["codigo"]) =>
  hallazgos.some((h) => h.codigo === codigo && h.actividad === i);

const franja = ([abre, cierra]: [number, number]) => (abre === 0 && cierra === 1440 ? "las 24 horas" : `${hora(abre)} – ${hora(cierra)}`);

/** La franja publicada que cubre el inicio de la parada (puede venir del día anterior); null si las fuentes no dan una sola. */
function franjaPublicada(horarios: Lugar["horarios"], fecha: string, inicioMin: number): string | null {
  const hoy = Math.floor(inicioMin / 1440);
  const textos = new Set(horarios.flatMap(({ semana }) => {
    for (const k of [hoy, hoy - 1]) {
      // `Semana` empieza en lunes.
      const dia = semana[(new Date(`${diaDespues(fecha, k)}T00:00Z`).getUTCDay() + 6) % 7];
      const suya = dia?.find(([abre, cierra]) => k * 1440 + abre <= inicioMin && inicioMin < k * 1440 + cierra);
      if (suya) return [franja(suya)];
    }
    return [];
  }));
  return textos.size === 1 ? [...textos][0]! : null;
}

export function horarioDeParada(plan: Plan, i: number): string {
  const { lugar, tiempo } = plan.actividades[i]!;
  if (hayEn(plan, i)("horario_discrepante")) return "Las fuentes no coinciden en el horario";
  if (!tiempo || tiempo.horario === "desconocido") return "Horario no confirmado";
  if (tiempo.horario === "incompatible") return "Fuera del horario publicado";
  const suya = franjaPublicada(lugar.horarios, plan.inicio.fecha, tiempo.inicioMin);
  return suya ? `Horario publicado: ${suya}` : "Dentro del horario publicado";
}

export function avisosDeParada(plan: Plan, i: number): { icono: NombreIcono; texto: string }[] {
  const t = plan.actividades[i]!.tiempo;
  const hay = hayEn(plan, i);
  const cierra = t?.cierraMin != null ? ` a las ${hora(t.cierraMin)}` : "";
  const avisos: [NombreIcono, string | false][] = [
    ["reloj", !!t?.esperaMin && `Esperas ${duracion(t.esperaMin)} a que abra`],
    ["reloj", t?.reducidaPor === "cierre" && `Visita más corta porque cierra${cierra}`],
    ["reloj", t?.reducidaPor !== "cierre" && hay("cierre_proximo") && `Cierra${cierra}, poco después de que salgas`],
    ["reloj", t?.reducidaPor === "tiempo_maximo" && "Visita más corta para ajustarse a tu tiempo"],
    ["duda", hay("precio_discrepante") && "Las fuentes no coinciden en el precio"],
    ["aviso", hay("adultos_con_menores") ? "Orientado a adultos y van menores" : hay("orientado_a_adultos") && "Orientado a adultos"],
  ];
  return avisos.flatMap(([icono, texto]) => (texto ? [{ icono, texto }] : []));
}

/** Lo que vale para todo el plan: se dice una sola vez. */
export function notasDelDetalle(plan: Plan, condiciones: Condiciones): string[] {
  return [
    "Horas sugeridas por Plan B",
    ...notasGenerales([plan], condiciones),
    plan.actividades.some((a) => a.tiempo?.trasladoMin) && "Los márgenes de traslado son tiempo reservado, no una ruta calculada",
    plan.hallazgos.some((h) => h.codigo === "horario_habitual") && "Los horarios son los habituales; pueden cambiar ese día",
  ].filter((nota): nota is string => Boolean(nota));
}

const DIAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

/** «Mar a dom: 10:00 – 18:00». Un día sin dato no se menciona: no es un día cerrado. */
export function semanaPublicada(semana: Semana): string[] {
  const textos = semana.map((dia) => dia && (dia.length ? dia.map(franja).join(" y ") : "cerrado"));
  return textos.flatMap((texto, desde) => {
    if (!texto || textos[desde - 1] === texto) return [];
    let hasta = desde;
    while (textos[hasta + 1] === texto) hasta++;
    return [`${mayuscula(DIAS[desde]!)}${hasta > desde ? ` a ${DIAS[hasta]}` : ""}: ${texto}`];
  });
}

const UNIDADES: Record<PrecioObservado["unidad"], string> = {
  persona: " por persona", entrada: " por entrada", partida: " por partida", mesa: " por mesa", hora: " por hora", grupo: " por grupo", otra: "",
};

/** La tarifa como se publicó: su condición, monto y unidad. No se interpreta a quién le toca. */
export function tarifaPublicada({ condicion, minCentavos, maxCentavos, moneda, unidad, tipo }: PrecioObservado): string {
  const cifra = (c: number) => (moneda === "MXN" ? pesos(c / 100) : `${c / 100} ${moneda}`);
  const monto = maxCentavos === 0 ? "gratis"
    : `${minCentavos === maxCentavos ? cifra(maxCentavos) : `${cifra(minCentavos)} – ${cifra(maxCentavos)}`}${UNIDADES[unidad]}`;
  return `${condicion ? `${mayuscula(condicion)}: ${monto}` : mayuscula(monto)}${tipo === "estimado" ? " (estimado)" : ""}`;
}

export function referenciaUsada({ concepto, minCentavos, maxCentavos, revisadaEl }: NonNullable<Plan["actividades"][number]["costo"]["referencia"]>) {
  return `${mayuscula(concepto)}: ${pesos(minCentavos / 100)} – ${pesos(maxCentavos / 100)} por persona, consumo en el lugar. Referencia revisada el ${fechaCorta(revisadaEl)}.`;
}

const CONTACTOS: Record<Ficha["contactos"][number]["tipo"], string> = {
  phone: "Llamar", website: "Sitio web", facebook: "Facebook", instagram: "Instagram", twitter: "X (Twitter)",
};

/** `enlace` null: el valor no da un enlace seguro y se muestra como texto. */
export function contactosDe(contactos: Ficha["contactos"]) {
  return contactos.map(({ tipo, valor }) => {
    const enlace = enlaceDe(tipo, valor);
    const nombre = tipo === "phone" ? "Teléfono" : CONTACTOS[tipo];
    const repetido = contactos.filter((c) => c.tipo === tipo).length > 1;
    const texto = !enlace ? `${nombre}: ${valor}`
      : tipo === "phone" ? `Llamar · ${valor}`
      : repetido ? `${nombre} · ${valor.replace(/^https?:\/\/(www\.)?/i, "")}`
      : nombre;
    return { tipo, texto, enlace };
  });
}
