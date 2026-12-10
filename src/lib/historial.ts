// Vistas y History API (ARQUITECTURA §5.2). En `history.state` solo van vista, época e índice; la URL no cambia. Los datos
// están en memoria: una entrada que ya no corresponde a ellos se corrige donde está, sin añadir otra.
export type Vista =
  | { vista: "formulario" }
  | { vista: "resultados"; epoca: number }
  | { vista: "detalle"; epoca: number; indice: number };

const FORMULARIO: Vista = { vista: "formulario" };

/** Una por pantalla distinta: para recordar su desplazamiento y saber cuándo cambió. */
export const claveDe = (v: Vista) =>
  v.vista === "formulario" ? v.vista : `${v.vista}:${v.epoca}${v.vista === "detalle" ? `:${v.indice}` : ""}`;

/** Lo que se puede mostrar de una entrada. `total` es el número de experiencias, o `null` si no hay búsqueda. */
export function resolverVista(marca: unknown, epoca: number, total: number | null): Vista {
  const m = (marca ?? {}) as { vista?: unknown; epoca?: unknown; indice?: unknown };
  if (total === null || (m.vista !== "resultados" && m.vista !== "detalle")) return FORMULARIO;
  const indice = m.indice as number;
  if (m.vista === "detalle" && m.epoca === epoca && Number.isInteger(indice) && indice >= 0 && indice < total) {
    return { vista: "detalle", epoca, indice };
  }
  return { vista: "resultados", epoca };
}

type Historial = Pick<History, "state" | "pushState" | "replaceState">;
/** `lanzada`: la solicitud de una búsqueda nueva en curso. */
type Busqueda = { epoca: number; total: number | null; lanzada: number | null };

export function crearNavegacion({ historial, alCambiar }: { historial: () => Historial; alCambiar: (vista: Vista) => void }) {
  let actual = FORMULARIO;
  let busqueda: Busqueda = { epoca: 0, total: null, lanzada: null };
  /** Cambios de vista hechos por el usuario, y los que había al lanzar la última búsqueda. */
  let navegaciones = 0;
  let alLanzar = 0;
  let ultimaLanzada: number | null = null;

  const mostrar = (vista: Vista, escribir?: "pushState" | "replaceState") => {
    actual = vista;
    if (escribir) historial()[escribir](vista, "");
    alCambiar(vista);
  };

  /** Navegación pedida por el usuario. Ir a donde ya está no añade entrada. */
  function ir(destino: Vista) {
    const vista = resolverVista(destino, busqueda.epoca, busqueda.total);
    if (vista.vista !== destino.vista || JSON.stringify(vista) === JSON.stringify(actual)) return;
    navegaciones++;
    mostrar(vista, "pushState");
  }

  return {
    iniciar: () => mostrar(resolverVista(historial().state, busqueda.epoca, busqueda.total), "replaceState"),
    /** `popstate`: nunca crea entradas. */
    volver(marca: unknown) {
      const vista = resolverVista(marca, busqueda.epoca, busqueda.total);
      // Cerrar un panel con entrada propia vuelve a la misma vista: el usuario no se movió.
      if (JSON.stringify(vista) !== JSON.stringify(actual)) navegaciones++;
      mostrar(vista, JSON.stringify(vista) === JSON.stringify(marca) ? undefined : "replaceState");
    },
    editar: () => ir(FORMULARIO),
    verResultados: () => ir({ vista: "resultados", epoca: busqueda.epoca }),
    abrirDetalle: (indice: number) => ir({ vista: "detalle", epoca: busqueda.epoca, indice }),
    /** Cada cambio de la búsqueda. Una nueva aceptada lleva a sus resultados si el usuario no se movió desde que la pidió. */
    sincronizar(siguiente: Busqueda) {
      if (siguiente.lanzada !== null && siguiente.lanzada !== ultimaLanzada) {
        ultimaLanzada = siguiente.lanzada;
        alLanzar = navegaciones;
      }
      const nueva = siguiente.total !== null && siguiente.epoca !== busqueda.epoca;
      busqueda = siguiente;
      if (!nueva) return;
      const resultados: Vista = { vista: "resultados", epoca: siguiente.epoca };
      // Los resultados o el detalle anteriores ya no existen: se sustituyen en su sitio.
      if (actual.vista !== "formulario") mostrar(resultados, "replaceState");
      else if (alLanzar === navegaciones) mostrar(resultados, "pushState");
    },
  };
}
