// Estado de la búsqueda (ARQUITECTURA §5.2): reducer puro, sin React ni red. La búsqueda activa solo cambia con una
// respuesta aceptada del servidor; una búsqueda nueva queda aparte, en `pendiente`, hasta entonces. La memoria es la que
// devuelve el servidor, sin construirla ni editarla.
import type { z } from "zod";
import type { peticionGenerar, RespuestaGenerar } from "@contratos/generar";
import type { RespuestaAlternativas } from "@contratos/alternativas";

export type Condiciones = Omit<z.input<typeof peticionGenerar>, "memoria">;
export type Tanda = Extract<RespuestaGenerar, { tipo: "tanda" }>;
export type Plan = Tanda["planes"][number];
type Consultadas = Extract<RespuestaAlternativas, { tipo: "alternativas" }>;
type Rechazo = Exclude<RespuestaGenerar | RespuestaAlternativas, { tipo: "tanda" | "alternativas" }>["tipo"];

/** `rechazada` es una respuesta del dominio (`hora_expirada` es la expiración); las demás no llegaron a atenderse. */
export type Fallo =
  | { estado: "saturada" }
  | { estado: "fallida"; causa: "red" | "sin_respuesta" | "interno" }
  /** El servidor rechazó la entrada: los mensajes se asignan por ruta y código. */
  | { estado: "invalida"; issues: unknown[] }
  | { estado: "rechazada"; motivo: Rechazo };

type Cargando = { estado: "cargando"; id: number };
export type Consulta = Cargando | Fallo | { estado: "lista"; alternativas: Consultadas["alternativas"]; motivo: Consultadas["motivo"] };

export type Estado = {
  /** La de la búsqueda activa. Sube con cada búsqueda nueva aceptada. */
  epoca: number;
  activa: null | {
    condiciones: Condiciones;
    memoria: Tanda["memoria"];
    experiencias: Plan[];
    /** Índice donde empieza cada tanda añadida con «Generar más»; solo para separarlas a la vista. */
    cortes: number[];
    motivo: Tanda["motivo"];
    pocaVariedad: boolean;
  };
  /** La única operación que escribe la búsqueda: una nueva (con `pendiente`) o «Generar más» (sin ella). */
  tanda: { estado: "inactiva" } | Cargando | Fallo;
  pendiente: Condiciones | null;
  alternativas: Record<string, Consulta>;
};

type DeAlternativas = { id: number; epoca: number; clave: string };

export type Accion =
  | { tipo: "buscar"; id: number; condiciones: Condiciones }
  | { tipo: "generarMas"; id: number }
  | { tipo: "tanda"; id: number; respuesta: Tanda }
  | { tipo: "falloTanda"; id: number; fallo: Fallo }
  | { tipo: "descartarPendiente" }
  | { tipo: "consultar"; id: number; clave: string }
  | ({ tipo: "alternativas"; alternativas: Consultadas["alternativas"]; motivo: Consultadas["motivo"] } & DeAlternativas)
  | ({ tipo: "falloAlternativas"; fallo: Fallo } & DeAlternativas);

/** Con una época inicial distinta en cada carga, una entrada antigua del historial no se confunde con la búsqueda nueva. */
export const estadoInicial = (epoca = 0): Estado => ({
  epoca, activa: null, tanda: { estado: "inactiva" }, pendiente: null, alternativas: {},
});

export const claveAlternativas = (indice: number, ranura: string) => `${indice}:${ranura}`;

export const admiteGenerarMas = ({ activa, tanda }: Estado) =>
  activa !== null && tanda.estado !== "cargando" && activa.motivo !== "limite_de_memoria";

/** Fallos que se arreglan repitiendo la misma solicitud; los demás piden cambiar algo. */
export const admiteReintento = ({ tanda }: Estado) => tanda.estado === "saturada" || tanda.estado === "fallida";

const esperada = (peticion: Estado["tanda"] | Consulta | undefined, id: number) => peticion?.estado === "cargando" && peticion.id === id;

export function reducir(estado: Estado, accion: Accion): Estado {
  switch (accion.tipo) {
    case "buscar":
      return { ...estado, pendiente: accion.condiciones, tanda: { estado: "cargando", id: accion.id } };
    case "generarMas":
      return admiteGenerarMas(estado) ? { ...estado, pendiente: null, tanda: { estado: "cargando", id: accion.id } } : estado;
    case "descartarPendiente":
      return { ...estado, pendiente: null, tanda: { estado: "inactiva" } };
    case "falloTanda":
      return esperada(estado.tanda, accion.id) ? { ...estado, tanda: accion.fallo } : estado;
    case "tanda": {
      if (!esperada(estado.tanda, accion.id)) return estado;
      const { planes, memoria, motivo, pocaVariedad } = accion.respuesta;
      const { pendiente, activa } = estado;
      const tanda = { estado: "inactiva" as const };
      if (pendiente) {
        return {
          epoca: estado.epoca + 1, pendiente: null, tanda, alternativas: {},
          activa: { condiciones: pendiente, memoria, experiencias: planes, cortes: [], motivo, pocaVariedad },
        };
      }
      const { experiencias, cortes } = activa!;
      return {
        ...estado, tanda,
        activa: {
          ...activa!, experiencias: [...experiencias, ...planes], cortes: planes.length ? [...cortes, experiencias.length] : cortes,
          memoria, motivo, pocaVariedad,
        },
      };
    }
    case "consultar":
      return { ...estado, alternativas: { ...estado.alternativas, [accion.clave]: { estado: "cargando", id: accion.id } } };
    case "alternativas":
    case "falloAlternativas": {
      const { id, epoca, clave } = accion;
      if (epoca !== estado.epoca || !esperada(estado.alternativas[clave], id)) return estado;
      const consulta: Consulta = accion.tipo === "falloAlternativas"
        ? accion.fallo
        : { estado: "lista", alternativas: accion.alternativas, motivo: accion.motivo };
      return { ...estado, alternativas: { ...estado.alternativas, [clave]: consulta } };
    }
  }
}

/**
 * Si dos solicitudes piden lo mismo (PRODUCTO §2.1): el presupuesto se compara como límite grupal y los intereses sin orden.
 * Nada se redondea ni se interpreta: un valor que solo el servidor completa (el radio) cuenta como distinto si se escribe.
 */
export function mismasCondiciones(a: Condiciones, b: Condiciones) {
  const clave = ({
    presupuesto, personas, menores = null, origen, cuando = { modo: "hoy_ahora" }, maxMinutos = null, caminando = false, intereses = [],
  }: Condiciones) => {
    const o = origen as { tipo: string; lat?: number; lon?: number; radioKm?: number; ref?: string; codigo?: string };
    const c = cuando as { modo: string; fecha?: string; minuto?: number };
    return JSON.stringify([
      presupuesto.modalidad === "persona" ? presupuesto.pesos * personas : presupuesto.pesos, personas, menores,
      o.tipo, o.lat, o.lon, o.radioKm, o.ref, o.codigo, c.modo, c.fecha, c.minuto, maxMinutos, caminando,
      [...new Set(intereses)].sort(),
    ]);
  };
  return clave(a) === clave(b);
}
