// Lo que dicen las alternativas de una parada (PRODUCTO §3.7), sin React. El servidor ya reevaluó cada plan: aquí no se
// recalcula nada, solo se compara lo que devolvió.
import type { Condiciones, Consulta, Plan } from "./busqueda";
import { avisosDeParada, horarioDeParada, origenDelPlan } from "./detalle";
import { duracion } from "./formatos";
import { nombreDe } from "./resultados";
import type { Ubicacion } from "./ubicacion";

type Alternativa = Extract<Consulta, { estado: "lista" }>["alternativas"][number];

export type Mensaje = { titulo: string; texto: string; accion: "reintentar" | "editar" | "punto" | null };

const mensaje = (titulo: string, texto: string, accion: Mensaje["accion"] = null): Mensaje => ({ titulo, texto, accion });

/** Lo que se dice cuando no hay opciones que listar; null mientras carga o si las hay. */
export function mensajeDeAlternativas(consulta: Consulta): Mensaje | null {
  switch (consulta.estado) {
    case "cargando":
      return null;
    case "lista":
      if (consulta.alternativas.length) return null;
      // Solo `agotado` permite afirmar que no hay otra.
      return consulta.motivo === "limite_de_busqueda"
        ? mensaje("No encontramos otra opción.", "Revisamos una parte de los lugares; podría haber otras.")
        : mensaje("No hay otra opción para esta parada.", "Revisamos todas las que cumplen estas condiciones.");
    case "saturada":
      return mensaje("Hay muchas solicitudes en este momento.", "Intenta de nuevo en unos segundos.", "reintentar");
    case "fallida":
      return consulta.causa === "red" ? mensaje("No pudimos conectar.", "Revisa tu conexión.", "reintentar")
        : consulta.causa === "sin_respuesta" ? mensaje("La consulta tardó demasiado.", "Puedes intentarlo otra vez.", "reintentar")
        : mensaje("Algo falló de nuestro lado.", "Puedes intentarlo otra vez.", "reintentar");
    case "invalida":
      return mensaje("No pudimos consultar con estos datos.", "Edita la búsqueda para seguir.", "editar");
    case "rechazada":
      return consulta.motivo === "hora_expirada"
        ? mensaje("Este plan ya no está vigente.", "Ya pasó su hora de término o empezó hace más de 12 h. Pide ideas nuevas.", "editar")
        : consulta.motivo === "plan_no_disponible" ? mensaje("Un lugar de este plan ya no está en el catálogo.", "Pide ideas nuevas para seguir.", "editar")
        : consulta.motivo === "punto_no_disponible" ? mensaje("Ese punto de referencia ya no está disponible.", "", "punto")
        : mensaje("Ese origen está fuera de la zona.", "Solo hay planes en Tampico, Ciudad Madero y Altamira.", "punto");
  }
}

const ACTIVIDADES: Record<string, string> = {
  restaurante: "comer", mariscos: "comer", tacos_antojitos: "comer", comida_rapida: "comer",
  cafeteria_neveria: "café o postre", heladeria: "café o postre", bar: "tomar algo", antro: "bailar",
  parque: "pasear", plaza: "pasear", malecon: "pasear", playa: "pasear", area_natural: "pasear", marina_muelle: "pasear",
  museo: "ver exposiciones", galeria: "ver exposiciones", centro_cultural: "ver exposiciones",
  cine: "ver una película", billar: "jugar", boliche: "jugar", arcade: "jugar", parque_diversiones: "visitar", zoologico: "visitar",
  monumento: "visitar", sitio_historico: "visitar", zona_arqueologica: "visitar", templo: "visitar",
  centro_comercial: "recorrer", mercado: "recorrer",
};

const de = (lugares: { subcategoria: string | null }[]) =>
  [...new Set(lugares.flatMap((l) => ACTIVIDADES[l.subcategoria ?? ""] ?? []))].join(" o ");

/** Primero la misma actividad que la parada actual; después, otra que cumple el mismo propósito del plan. */
export function gruposDeAlternativas(alternativas: Alternativa[], i: number, actual: { subcategoria: string | null }) {
  return ([true, false] as const).flatMap((misma) => {
    const planes = alternativas.filter((a) => a.mismaActividad === misma);
    if (!planes.length) return [];
    const que = misma ? de([actual]) : de(planes.map((p) => p.actividades[i]!.lugar));
    return [{ titulo: [misma ? "Misma actividad" : "Mismo propósito", que].filter(Boolean).join(" · "), planes }];
  });
}

/** Desde dónde se mide la distancia de la parada `i`; null si no hay desde dónde (municipio, primera parada). */
export function desdeDonde(plan: Plan, i: number, condiciones: Condiciones, elegido?: Ubicacion): string | null {
  if (i > 0) return nombreDe(plan.actividades[i - 1]!.lugar);
  const origen = origenDelPlan(condiciones, elegido);
  return origen.sale ? origen.titulo.replace("Sales de ", "") : null;
}

/** Sin juicios: durar más o menos no es mejor ni peor. */
export function duracionResultante(alternativa: Plan, plan: Plan): string {
  const nueva = alternativa.total.minutos;
  if (nueva === null) return "Duración sin calcular";
  const diferencia = nueva - (plan.total.minutos ?? nueva);
  return diferencia === 0
    ? `Duraría lo mismo: ${duracion(nueva)}`
    : `Duraría ${duracion(nueva)} (${duracion(Math.abs(diferencia))} ${diferencia > 0 ? "más" : "menos"})`;
}

/** Lo que el cambio provoca en las otras paradas: horario o avisos que no tenían. */
export function avisosNuevos(alternativa: Plan, plan: Plan, cambiada: number): string[] {
  const de = (p: Plan, j: number) => [horarioDeParada(p, j), ...avisosDeParada(p, j).map((a) => a.texto)];
  return alternativa.actividades.flatMap((a, j) => {
    if (j === cambiada) return [];
    const antes = de(plan, j);
    return de(alternativa, j).filter((texto) => !antes.includes(texto)).map((texto) => `${nombreDe(a.lugar)}: ${texto}`);
  });
}
