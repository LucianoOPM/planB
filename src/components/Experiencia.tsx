import Icono from "@components/Icono";
import Sello from "@components/Sello";
import type { Condiciones, Plan } from "@lib/busqueda";
import { costoDelPlan } from "@lib/costos";
import { avisosDelPlan, EXPERIENCIAS, limiteDe, metaDePlan, nombreDe, tipoDe } from "@lib/resultados";

/** Un color por posición, el mismo en resultados y detalle (DESIGN §13). */
const PARADAS = ["bg-coral", "bg-amarillo", "bg-menta"];

type Props = { plan: Plan; condiciones: Condiciones; indice: number; abrir: () => void };

/** Un plan en la lista. Toda su superficie abre el detalle: el botón del título se estira sobre ella. */
export default function Experiencia({ plan, condiciones, indice, abrir }: Props) {
  const { titulo, icono, fondo } = EXPERIENCIAS[plan.plantilla] ?? { titulo: "Plan", icono: "asterisco", fondo: "bg-menta text-carbon" };
  const costo = costoDelPlan(plan, condiciones.personas, limiteDe(condiciones));
  const nombres = plan.actividades.map((a) => nombreDe(a.lugar));
  return (
    <article className="relative -mx-2 flex h-full flex-col gap-3 rounded-2xl px-2 py-5 hover:bg-seleccion active:bg-seleccion motion-safe:transition-colors">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className={`grid size-12 shrink-0 -rotate-6 place-items-center rounded-[0.9375rem] ${fondo}`}>
          <Icono nombre={icono} className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl leading-tight font-extrabold">
            <button
              type="button"
              data-plan={indice}
              aria-label={`${titulo}: ${nombres.join(", ")}. Ver plan`}
              onClick={abrir}
              className="text-left after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-hidden focus-visible:after:outline-3 focus-visible:after:outline-enlace"
            >
              {titulo}
            </button>
          </h2>
          <p className="mt-1 text-[0.8125rem] font-semibold text-secundario">{metaDePlan(plan, condiciones.cuando?.modo ?? "hoy_ahora")}</p>
        </div>
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-isla text-isla-texto max-[22.5rem]:hidden">
          <Icono nombre="derecha" />
        </span>
      </div>
      <ol className="flex flex-col gap-2">
        {plan.actividades.map((a, i) => (
          <li key={a.ranura} className="flex gap-3">
            <span aria-hidden="true" className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold text-carbon ${PARADAS[i % PARADAS.length]}`}>
              {i + 1}
            </span>
            <p className="min-w-0 wrap-anywhere">
              <span className="block text-[0.9375rem] font-bold">{nombres[i]}</span>
              {a.lugar.nombre && <span className="block text-[0.8125rem] text-secundario">{tipoDe(a.lugar)}</span>}
            </p>
          </li>
        ))}
      </ol>
      <div className="flex gap-3">
        <Sello tipo={costo.sello} />
        <p className="min-w-0 wrap-anywhere">
          <span className="block text-[0.9375rem] font-bold">{costo.titulo}</span>
          <span className="block text-[0.8125rem] text-secundario">{[costo.detalle, ...avisosDelPlan(plan)].join(" · ")}</span>
        </p>
      </div>
    </article>
  );
}
