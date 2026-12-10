import { useId, useRef, useState } from "react";
import Alternativas from "@components/Alternativas";
import Boton from "@components/Boton";
import Icono from "@components/Icono";
import InfoDeLugar from "@components/InfoDeLugar";
import NumeroParada from "@components/NumeroParada";
import Sello from "@components/Sello";
import type { Condiciones, Consulta, Plan } from "@lib/busqueda";
import { costoDeParada } from "@lib/costos";
import { avisosDeParada, diaDe, horarioDeParada, margenDeTraslado } from "@lib/detalle";
import { diaDespues, diaLargo, duracion, hora } from "@lib/formatos";
import { nombreDe, tipoDe } from "@lib/resultados";
import type { Ubicacion } from "@lib/ubicacion";

/** Hora, marca y contenido; en un contenedor estrecho (o con texto ampliado) la hora pasa arriba. */
export const FILA = "flex gap-x-2 @max-xs:flex-wrap";
export const HORA = "w-12 shrink-0 pt-0.5 text-sm font-bold tabular-nums @max-xs:w-full";

type Props = {
  plan: Plan;
  i: number;
  condiciones: Condiciones;
  origen?: Ubicacion;
  /** La hora de esta parada es el inicio que propuso Plan B. */
  sugerida: boolean;
  consulta: Consulta | undefined;
  consultar: () => void;
  editar: () => void;
  elegirOtro: () => void;
  /** Con el mapa abierto: la parada se puede ubicar en él y se destaca si es la seleccionada. */
  mapa?: { seleccionada: boolean; ubicar: () => void };
};

/** Una parada del itinerario, con un solo desplegable abierto: su información o sus alternativas. */
export default function Parada({ plan, i, condiciones, origen, sugerida, consulta, consultar, editar, elegirOtro, mapa }: Props) {
  const [abierto, setAbierto] = useState<null | "opciones" | "info">(null);
  const id = useId();
  const botones = { opciones: useRef<HTMLButtonElement>(null), info: useRef<HTMLButtonElement>(null) };
  const opciones = useRef<HTMLDivElement>(null);
  const actividad = plan.actividades[i]!;
  const { lugar, tiempo } = actividad;
  const nombre = nombreDe(lugar);
  const costo = costoDeParada(actividad.costo, condiciones.personas);
  const margen = margenDeTraslado(plan, i);

  const jornada = Math.floor((tiempo?.inicioMin ?? 0) / 1440);
  const anterior = Math.floor((i ? (plan.actividades[i - 1]!.tiempo?.inicioMin ?? 0) : plan.inicio.minuto) / 1440);
  const cruza = tiempo && Math.floor(tiempo.finMin / 1440) > jornada;
  const meta = [
    lugar.nombre && tipoDe(lugar),
    tiempo && `cerca de ${duracion(tiempo.duracionMin)}`,
    cruza && `termina a las ${hora(tiempo.finMin)} del ${diaDe(plan.inicio.fecha, tiempo.finMin)}`,
  ].filter(Boolean).join(" · ");

  const alternar = (cual: "opciones" | "info") => {
    const siguiente = abierto === cual ? null : cual;
    setAbierto(siguiente);
    // Lo ya consultado sigue en memoria: abrir otra vez no vuelve a pedirlo.
    if (siguiente === "opciones" && !consulta) consultar();
  };

  const interruptor = (cual: "opciones" | "info", icono: "cambiar" | "info", cerrado: string, abiertoTexto: string) => (
    <Boton ref={botones[cual]} variante="enlace" aria-expanded={abierto === cual} aria-controls={`${id}-${cual}`} onClick={() => alternar(cual)}>
      <Icono nombre={icono} className="size-4" />
      {abierto === cual ? abiertoTexto : cerrado}
      <span className="sr-only"> de {nombre}</span>
    </Boton>
  );

  return (
    <li
      id={`parada-${actividad.ranura}`}
      className={`flex flex-col gap-3 ${mapa?.seleccionada ? "-mx-2 rounded-2xl bg-seleccion px-2 py-2" : ""}`}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !abierto) return;
        botones[abierto].current?.focus();
        setAbierto(null);
      }}
    >
      {margen && (
        <p className={`${FILA} items-center text-sm text-secundario`}>
          <span className="w-12 shrink-0 @max-xs:hidden" />
          <span aria-hidden="true" className="flex w-7 shrink-0 flex-col items-center gap-1">
            <span className="size-1 rounded-full bg-borde" />
            <span className="size-1 rounded-full bg-borde" />
            <span className="size-1 rounded-full bg-borde" />
          </span>
          <span className="min-w-0 flex-1">{margen}</span>
        </p>
      )}
      {jornada > anterior && (
        <p className="flex items-center gap-3 text-sm font-bold before:h-px before:flex-1 before:bg-borde after:h-px after:flex-1 after:bg-borde">
          <span className="inline-block first-letter:uppercase">{diaLargo(diaDespues(plan.inicio.fecha, jornada))}</span>
        </p>
      )}
      <div className={FILA}>
        <p className={HORA}>
          {tiempo && hora(tiempo.inicioMin)}
          {tiempo && jornada > 0 && <span className="block text-xs text-secundario">{diaDe(plan.inicio.fecha, tiempo.inicioMin)}</span>}
          {sugerida && <span className="block text-xs text-secundario">sugerida</span>}
        </p>
        <NumeroParada i={i} className="size-7" />
        <div className="flex min-w-0 flex-1 flex-col gap-2 wrap-anywhere">
          <div>
            <h2 tabIndex={-1} className="text-subtitulo">{nombre}</h2>
            <p className="text-sm text-secundario">{meta}</p>
          </div>
          <p className="flex gap-2">
            <Sello tipo={costo.sello} />
            <span className="min-w-0">
              <span className="block text-[0.9375rem] font-bold">{costo.titulo}</span>
              {costo.detalle && <span className="block text-sm text-secundario">{costo.detalle}</span>}
              <span className="block text-sm text-secundario">{horarioDeParada(plan, i)}</span>
            </span>
          </p>
          {avisosDeParada(plan, i).map(({ icono, texto }) => (
            <p key={texto} className="flex gap-2 text-sm font-semibold">
              <Icono nombre={icono} className="mt-0.5 size-4" />
              {texto}
            </p>
          ))}
          <div className="flex flex-wrap gap-x-3">
            {interruptor("opciones", "cambiar", "Otras opciones", "Ocultar opciones")}
            {interruptor("info", "info", "Ver info", "Cerrar info")}
            {mapa && (
              <Boton variante="enlace" aria-pressed={mapa.seleccionada} onClick={mapa.ubicar}>
                <Icono nombre="mapa" className="size-4" />
                Ver en el mapa
                <span className="sr-only"> de {nombre}</span>
              </Boton>
            )}
          </div>
          <div id={`${id}-info`} hidden={abierto !== "info"} className="@max-xs:-ml-9">
            {abierto === "info" && <InfoDeLugar actividad={actividad} />}
          </div>
          {/* Recibe el foco al reintentar, cuando el botón desaparece. El margen negativo le da el ancho de la marca. */}
          <div ref={opciones} id={`${id}-opciones`} tabIndex={-1} hidden={abierto !== "opciones"} className="-ml-9 rounded-2xl">
            {abierto === "opciones" && consulta && (
              <Alternativas
                plan={plan} i={i} condiciones={condiciones} origen={origen} consulta={consulta} editar={editar} elegirOtro={elegirOtro}
                reintentar={() => {
                  opciones.current?.focus();
                  consultar();
                }}
              />
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
