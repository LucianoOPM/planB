// Control de carga de las Actions (ARQUITECTURA §7): cupos de solicitudes simultáneas y plazo cooperativo de carga. Locales
// al proceso. Nada se cancela a medias: no se empieza el paso siguiente, y el cupo se libera al terminar el trabajo.
import type { PlanServicio } from "./servicio";

/** La solicitud no sigue: no había cupo, venció su plazo de carga o el cliente cerró la conexión. */
export class Interrumpida extends Error {
  constructor(readonly motivo: "saturado" | "plazo_agotado" | "desconectado") {
    super(motivo);
  }
}

/** Como mucho `maximo` tareas a la vez; la que no cabe falla sin ejecutarse ni esperar. */
export function crearCupo(maximo: number) {
  let enCurso = 0;
  return async <T>(tarea: () => Promise<T>): Promise<T> => {
    if (enCurso >= maximo) throw new Interrumpida("saturado");
    enCurso++;
    try {
      return await tarea();
    } finally {
      enCurso--;
    }
  };
}

/** Devuelve la comprobación de una solicitud. El reloj es monotónico: no le afectan los cambios de hora del sistema. */
export function crearPlazo(ms: number, signal: AbortSignal, reloj: () => number = () => performance.now()) {
  const limite = reloj() + ms;
  return () => {
    if (signal.aborted) throw new Interrumpida("desconectado");
    if (reloj() >= limite) throw new Interrumpida("plazo_agotado");
  };
}

type Carga = ConstructorParameters<typeof PlanServicio>[0];

/** El repositorio de planes, comprobando antes y después de cada paso de carga. La consulta en curso no se cancela. */
export function conPlazo(repositorio: Carga, comprobar: () => void): Carga {
  const paso = <A extends unknown[], R>(cargar: (...a: A) => Promise<R>) => async (...a: A) => {
    comprobar();
    const resultado = await cargar.apply(repositorio, a);
    comprobar();
    return resultado;
  };
  return {
    cargarActividades: paso(repositorio.cargarActividades),
    cargarCandidatos: paso(repositorio.cargarCandidatos),
    cargarFichas: paso(repositorio.cargarFichas),
    cargarIntereses: paso(repositorio.cargarIntereses),
    cargarPorRef: paso(repositorio.cargarPorRef),
  };
}
