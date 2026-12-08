import type { ReactNode } from "react";
import Aviso from "@components/Aviso";
import Boton from "@components/Boton";
import Cargando from "@components/Cargando";
import type { NombreIcono } from "@components/Icono";
import type { Estado } from "@lib/busqueda";
import type { Borrador } from "@lib/formulario";
import { erroresDelServidor } from "@lib/formulario";

type Props = {
  tanda: Estado["tanda"];
  /** El modo de fecha de lo que se pidió. */
  modo: Borrador["cuando"];
  reintentar: () => void;
  salirAhora: () => void;
  cambiarHora: () => void;
  elegirOtro: () => void;
};

const FALLOS = {
  red: ["No hay conexión.", "Revisa tu conexión e inténtalo otra vez."],
  sin_respuesta: ["La búsqueda tardó demasiado.", ""],
  interno: ["Algo falló de nuestro lado.", ""],
  saturada: ["Hay muchas búsquedas en este momento.", "Espera un poco e inténtalo otra vez."],
} as const;

export default function EstadoEnvio({ tanda, modo, reintentar, salirAhora, cambiarHora, elegirOtro }: Props) {
  if (tanda.estado === "inactiva") return null;
  if (tanda.estado === "cargando") return <Cargando>Armando tu plan…</Cargando>;

  const boton = (texto: string, accion: () => void) => (
    <Boton variante="contorno" onClick={accion}>
      {texto}
    </Boton>
  );
  const aviso = (icono: NombreIcono, titulo: string, texto: string, acciones?: ReactNode) => (
    <Aviso rol="alert" icono={icono} titulo={titulo}>
      {texto && <p className="text-sm text-secundario">{texto}</p>}
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </Aviso>
  );

  if (tanda.estado === "invalida") {
    return aviso("aviso", erroresDelServidor(tanda.issues).general ?? "Revisa lo marcado en el formulario.", "");
  }
  if (tanda.estado === "rechazada") {
    if (tanda.motivo === "hora_expirada") {
      return modo === "propuesta"
        ? aviso("reloj", "«Solo la fecha» es para otro día.", "Para hoy, elige una hora o sal desde ahora.", <>{boton("Cambiar fecha", cambiarHora)}{boton("Salir desde ahora", salirAhora)}</>)
        : aviso("reloj", "Esa hora ya pasó.", "Elige otra o sal desde ahora.", <>{boton("Cambiar hora", cambiarHora)}{boton("Salir desde ahora", salirAhora)}</>);
    }
    if (tanda.motivo === "punto_no_disponible") return aviso("pin", "Ese punto de referencia ya no está disponible.", "", boton("Elegir otro lugar", elegirOtro));
    if (tanda.motivo === "fuera_de_cobertura") {
      return aviso("municipio", "Ese origen está fuera de la zona.", "Solo hay planes en Tampico, Ciudad Madero y Altamira.", boton("Elegir un punto", elegirOtro));
    }
  }
  const causa = tanda.estado === "saturada" ? "saturada" : tanda.estado === "fallida" ? tanda.causa : "interno";
  const [titulo, texto] = FALLOS[causa];
  return aviso(causa === "sin_respuesta" || causa === "saturada" ? "reloj" : "aviso", titulo, texto, boton("Intentar de nuevo", reintentar));
}
