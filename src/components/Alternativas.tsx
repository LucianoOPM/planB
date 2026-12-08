import Boton from "@components/Boton";
import Cargando from "@components/Cargando";
import Sello from "@components/Sello";
import { avisosNuevos, desdeDonde, duracionResultante, gruposDeAlternativas, mensajeDeAlternativas } from "@lib/alternativas";
import type { Condiciones, Consulta, Plan } from "@lib/busqueda";
import { costoDeParada, costoDelPlan, type Sello as TipoSello } from "@lib/costos";
import { avisosDeParada, horarioDeParada } from "@lib/detalle";
import { distancia } from "@lib/formatos";
import { limiteDe, nombreDe, tipoDe } from "@lib/resultados";
import type { Ubicacion } from "@lib/ubicacion";

type Props = {
  plan: Plan;
  /** La parada que se consulta. */
  i: number;
  condiciones: Condiciones;
  origen?: Ubicacion;
  consulta: Consulta;
  reintentar: () => void;
  editar: () => void;
  elegirOtro: () => void;
};

const Costo = ({ sello, titulo, detalle }: { sello: TipoSello; titulo: string; detalle: string }) => (
  <p className="flex gap-2">
    <Sello tipo={sello} />
    <span className="min-w-0">
      <span className="block font-bold">{titulo}</span>
      {detalle && <span className="block text-secundario">{detalle}</span>}
    </span>
  </p>
);

const Rotulo = ({ children }: { children: string }) => <p className="text-xs font-bold text-secundario uppercase">{children}</p>;

/** Hasta tres reemplazos para una parada, para consultar: ninguno cambia el plan. */
export default function Alternativas({ plan, i, condiciones, origen, consulta, reintentar, editar, elegirOtro }: Props) {
  const actual = plan.actividades[i]!.lugar;
  const mensaje = mensajeDeAlternativas(consulta);
  const lista = consulta.estado === "lista" ? consulta.alternativas : [];
  const desde = desdeDonde(plan, i, condiciones, origen);
  const [boton, accion] = mensaje?.accion === "reintentar" ? (["Intentar de nuevo", reintentar] as const)
    : mensaje?.accion === "editar" ? (["Editar búsqueda", editar] as const)
    : mensaje?.accion === "punto" ? (["Elegir otro lugar", elegirOtro] as const)
    : [null, null];

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-seleccion p-4 text-sm wrap-anywhere">
      {consulta.estado === "cargando" && <Cargando>Buscando otras opciones…</Cargando>}

      {mensaje && (
        <div role={mensaje.accion ? "alert" : "status"} className="flex flex-col items-start gap-2">
          <p className="text-base font-bold">{mensaje.titulo}</p>
          {mensaje.texto && <p className="text-secundario">{mensaje.texto}</p>}
          {boton && (
            <Boton variante="contorno" onClick={accion}>
              {boton}
            </Boton>
          )}
        </div>
      )}

      {consulta.estado === "lista" && lista.length > 0 && (
        <>
          <p role="status">
            <span className="sr-only">{lista.length === 1 ? "1 opción. " : `${lista.length} opciones. `}</span>
            <span className="block text-base font-bold">¿Y si hacemos otra cosa?</span>
            <span className="block text-secundario">En lugar de {nombreDe(actual)}</span>
          </p>
          {gruposDeAlternativas(lista, i, actual).map((grupo) => (
            <div key={grupo.titulo} className="flex flex-col gap-2">
              <Rotulo>{grupo.titulo}</Rotulo>
              <ul className="flex flex-col divide-y divide-borde/40">
                {grupo.planes.map((otro) => {
                  const parada = otro.actividades[i]!;
                  const metros = parada.distanciaM;
                  return (
                    <li key={parada.lugar.ref} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                      <p>
                        <span className="block text-base font-bold">{nombreDe(parada.lugar)}</span>
                        <span className="block text-secundario">
                          {[parada.lugar.nombre && tipoDe(parada.lugar), metros !== null && desde && `a ${distancia(metros)} de ${desde}`].filter(Boolean).join(" · ")}
                        </span>
                      </p>
                      <Rotulo>Esta parada</Rotulo>
                      <Costo {...costoDeParada(parada.costo, condiciones.personas)} />
                      <p className="text-secundario">{[horarioDeParada(otro, i), ...avisosDeParada(otro, i).map((a) => a.texto)].join(" · ")}</p>
                      <Rotulo>El plan completo</Rotulo>
                      <Costo {...costoDelPlan(otro, condiciones.personas, limiteDe(condiciones))} />
                      <p className="font-semibold">{duracionResultante(otro, plan)}</p>
                      {avisosNuevos(otro, plan, i).map((aviso) => (
                        <p key={aviso} className="text-secundario">
                          {aviso}
                        </p>
                      ))}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {consulta.motivo && (
            <p className="text-secundario">
              {consulta.motivo === "agotado" ? "No hay más opciones con estas condiciones." : "Revisamos una parte de los lugares; podría haber otras."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
