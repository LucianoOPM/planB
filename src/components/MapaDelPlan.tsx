// El mapa del detalle (PRODUCTO §2.7): un marcador numerado por parada, sin origen, sin líneas y sin alternativas. Solo
// se monta cuando el usuario lo pide. El itinerario es la fuente de verdad; el mapa lo acompaña y nunca lo sustituye.
import { useMemo } from "react";
import Icono from "@components/Icono";
import Mapa, { type PuntoMapa } from "@components/Mapa";
import NumeroParada from "@components/NumeroParada";
import type { Plan } from "@lib/busqueda";
import { hora } from "@lib/formatos";
import { agruparCoincidentes } from "@lib/mapa";
import { enlaceMapa } from "@lib/mapas";
import { nombreDe, tipoDe } from "@lib/resultados";

type Props = {
  plan: Plan;
  /** La ranura de la parada seleccionada, o ninguna. */
  seleccion: string | null;
  elegir: (ranura: string) => void;
  /** Lleva al lector a la parada del itinerario. */
  verEnElItinerario: (ranura: string) => void;
};

export default function MapaDelPlan({ plan, seleccion, elegir, verEnElItinerario }: Props) {
  // Un lugar sin coordenadas válidas no tiene marcador, pero sigue en el itinerario.
  const paradas = useMemo(
    () => plan.actividades.flatMap(({ ranura, lugar }, i) => (Number.isFinite(lugar.lat) && Number.isFinite(lugar.lon) ? [{ ranura, lugar, i }] : [])),
    [plan],
  );
  const puntos = useMemo<PuntoMapa[]>(
    () => paradas.map(({ ranura, lugar, i }) => ({ clave: ranura, lat: lugar.lat!, lon: lugar.lon!, rotulo: String(i + 1), descripcion: `Parada ${i + 1}: ${nombreDe(lugar)}`, tono: i })),
    [paradas],
  );
  const elegidas = (() => {
    const base = puntos.find((p) => p.clave === seleccion);
    // Coordenadas idénticas comparten marcador: se presentan juntas.
    return base ? (agruparCoincidentes(puntos).find((g) => g.includes(base)) ?? []) : [];
  })();

  return (
    <Mapa nombre="Mapa de las paradas del plan" puntos={puntos} seleccion={seleccion} elegir={elegir} className="h-[min(26rem,60dvh)] lg:h-[min(34rem,calc(100dvh-17rem))]">
      {paradas.length < plan.actividades.length && <p className="text-sm text-secundario">Algunas paradas no tienen ubicación conocida y no aparecen en el mapa.</p>}
      <ul aria-live="polite" className="flex flex-col gap-2">
        {elegidas.length === 0 && <li className="text-sm text-secundario">Toca un marcador para ver la parada.</li>}
        {elegidas.map(({ clave }) => {
          const { lugar, i } = paradas.find((p) => p.ranura === clave)!;
          const { tiempo } = plan.actividades[i]!;
          const externo = enlaceMapa(lugar.lat!, lugar.lon!);
          return (
            <li key={clave} className="flex gap-3 rounded-2xl border-2 border-borde p-3 wrap-anywhere">
              <NumeroParada i={i} className="size-7" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="font-bold">{nombreDe(lugar)}</p>
                <p className="text-sm text-secundario">{[lugar.nombre && tipoDe(lugar), tiempo && hora(tiempo.inicioMin)].filter(Boolean).join(" · ")}</p>
                <p className="text-sm">{lugar.direccion ?? "Sin dirección registrada"}</p>
                <div className="flex flex-wrap gap-x-4">
                  <button type="button" onClick={() => verEnElItinerario(clave)} className="inline-flex min-h-11 items-center rounded text-sm font-semibold text-enlace">
                    Ver en el itinerario<span className="sr-only">: {nombreDe(lugar)}</span>
                  </button>
                  {externo && (
                    <a href={externo} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-enlace">
                      <Icono nombre="externo" className="size-4" />
                      Abrir en mapas
                      <span className="sr-only">: {nombreDe(lugar)} (se abre en otra pestaña)</span>
                    </a>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </Mapa>
  );
}
