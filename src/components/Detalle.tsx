// El detalle de un plan, organizado alrededor de su itinerario (PRODUCTO §2.5, DESIGN §13). Solo presenta: el plan llega
// evaluado y las consultas, del reducer. Quien lo use le pone una `key` por plan: los desplegables no pasan a otro.
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import Atribuciones from "@components/Atribuciones";
import Boton from "@components/Boton";
import Cargando from "@components/Cargando";
import Icono from "@components/Icono";
import Isla from "@components/Isla";
import Parada, { FILA, HORA } from "@components/Parada";
import Sello from "@components/Sello";
import type { Condiciones, Consulta, Plan } from "@lib/busqueda";
import { resumenDeCosto } from "@lib/costos";
import { horasDelPlan, notasDelDetalle, origenDelPlan } from "@lib/detalle";
import { dia, duracion, hora } from "@lib/formatos";
import { experienciaDe, limiteDe } from "@lib/resultados";
import type { Ubicacion } from "@lib/ubicacion";

// El mapa se descarga al pedirlo, no con el planificador (PRODUCTO §2.7).
const MapaDelPlan = lazy(() => import("@components/MapaDelPlan"));

type Props = {
  plan: Plan;
  condiciones: Condiciones;
  /** El origen con el que se buscó, para nombrarlo. */
  origen?: Ubicacion;
  consultas: (ranura: string) => Consulta | undefined;
  consultar: (ranura: string) => void;
  volver: () => void;
  editar: () => void;
  elegirOtro: () => void;
};

export default function Detalle({ plan, condiciones, origen, consultas, consultar, volver, editar, elegirOtro }: Props) {
  const { titulo, icono, fondo } = experienciaDe(plan.plantilla);
  const costo = resumenDeCosto(plan, condiciones.personas, limiteDe(condiciones));
  const modo = condiciones.cuando?.modo ?? "hoy_ahora";
  const horas = horasDelPlan(plan);
  const salida = origenDelPlan(condiciones, origen);
  // El mapa es opcional y bajo demanda (PRODUCTO §2.7): hasta que se pide no hay ni biblioteca ni solicitudes.
  const [conMapa, setConMapa] = useState(false);
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const tituloMapa = useRef<HTMLHeadingElement>(null);
  const alternarMapa = () => {
    setSeleccion(null);
    setConMapa((abierto) => !abierto);
  };
  useEffect(() => {
    if (conMapa) tituloMapa.current?.focus();
  }, [conMapa]);
  const verEnElItinerario = (ranura: string) => {
    const parada = document.getElementById(`parada-${ranura}`);
    parada?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    parada?.querySelector("h2")?.focus({ preventScroll: true });
  };

  return (
    <>
      {/* Sin mapa, una sola columna de lectura; con mapa y espacio, el itinerario y el mapa lado a lado. */}
      <div className={conMapa ? "mx-auto grid w-full max-w-lg gap-4 pt-2 lg:max-w-6xl lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] lg:items-start lg:gap-8" : "contents"}>
        <article className="@container mx-auto flex w-full max-w-lg flex-col gap-4 pt-2 pb-4">
          <header className="flex flex-col gap-4 border-b border-linea pb-4">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className={`grid size-14 shrink-0 -rotate-6 place-items-center rounded-2xl ${fondo}`}>
                <Icono nombre={icono} className="size-6" />
              </span>
              {/* Recibe el foco al llegar, pero no es un control: sin anillo. */}
              <h1 tabIndex={-1} className="min-w-0 text-pantalla focus-visible:outline-hidden">
                {titulo}
              </h1>
            </div>
            <dl className="flex flex-wrap gap-x-8 gap-y-3">
              <div className="min-w-32 flex-1">
                <dt className="text-xs font-bold text-secundario">Duración</dt>
                <dd className="text-xl font-extrabold tabular-nums">{plan.total.minutos === null ? "Sin calcular" : duracion(plan.total.minutos)}</dd>
                {horas && <dd className="text-sm text-secundario tabular-nums">{[modo !== "hoy_ahora" && dia(plan.inicio.fecha), horas].filter(Boolean).join(" · ")}</dd>}
              </div>
              <div className="min-w-32 flex-1">
                <dt className="text-xs font-bold text-secundario">{costo.rotulo}</dt>
                <dd className="text-xl font-extrabold wrap-anywhere">{costo.titulo}</dd>
              </div>
            </dl>
            <p className="flex gap-3 text-sm font-semibold">
              <Sello tipo={costo.sello} />
              <span className="min-w-0">{costo.detalle}</span>
            </p>
          </header>

          {salida.sale ? (
            <div className={FILA}>
              <p className={HORA}>
                {hora(plan.inicio.minuto)}
                {modo === "propuesta" && <span className="block text-xs text-secundario">sugerida</span>}
              </p>
              <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center">
                <Icono nombre={salida.icono} className="size-7" />
              </span>
              <p className="min-w-0 flex-1 pt-0.5 font-bold wrap-anywhere">{salida.titulo}</p>
            </div>
          ) : (
            <p>
              <span className="block font-bold">{salida.titulo}</span>
              <span className="block text-sm text-secundario">{salida.texto}</span>
            </p>
          )}

          <ol className="flex flex-col gap-3">
            {plan.actividades.map(({ ranura }, i) => (
              <Parada
                key={ranura} plan={plan} i={i} condiciones={condiciones} origen={origen}
                sugerida={modo === "propuesta" && i === 0 && !salida.sale}
                mapa={conMapa ? { seleccionada: seleccion === ranura, ubicar: () => setSeleccion(ranura) } : undefined}
                consulta={consultas(ranura)} consultar={() => consultar(ranura)} editar={editar} elegirOtro={elegirOtro}
              />
            ))}
          </ol>

          <section className="border-t border-linea pt-3">
            <h2 className="font-bold">Antes de ir</h2>
            <p className="text-sm text-secundario">{notasDelDetalle(plan, condiciones).join(" · ")}</p>
          </section>

          <Atribuciones planes={[plan]} />
        </article>

        {conMapa && (
          <section id="mapa-del-plan" aria-labelledby="titulo-mapa" className="order-first mx-auto flex w-full max-w-lg flex-col gap-3 lg:sticky lg:top-4 lg:order-none lg:max-w-none">
            <h2 id="titulo-mapa" ref={tituloMapa} tabIndex={-1} className="text-plan focus-visible:outline-hidden">
              Mapa del plan
            </h2>
            <Suspense fallback={<Cargando>Cargando el mapa…</Cargando>}>
            <MapaDelPlan plan={plan} seleccion={seleccion} elegir={setSeleccion} verEnElItinerario={verEnElItinerario} />
          </Suspense>
          </section>
        )}
      </div>

      <Isla barra className="px-0!">
        <Boton variante="isla" onClick={volver}>
          <Icono nombre="volver" /> Volver
        </Boton>
        <Boton aria-expanded={conMapa} aria-controls={conMapa ? "mapa-del-plan" : undefined} onClick={alternarMapa}>
          <Icono nombre="mapa" /> {conMapa ? "Ocultar mapa" : "Ver mapa"}
        </Boton>
      </Isla>
    </>
  );
}
