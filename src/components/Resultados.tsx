// Resultados y sus estados (PRODUCTO §2.5, DESIGN §6–8). Solo presenta: el estado llega del reducer y lo que se puede
// hacer, en `acciones`. Quien la use le pone `key={estado.epoca}`: cada búsqueda empieza de cero.
import { useEffect, useRef } from "react";
import Boton from "@components/Boton";
import Cargando from "@components/Cargando";
import EstadoEnvio from "@components/EstadoEnvio";
import Experiencia from "@components/Experiencia";
import Icono from "@components/Icono";
import Isla from "@components/Isla";
import { LIMITES } from "@config/entrada";
import { PARAMETROS } from "@config/parametros";
import { admiteReintento, type Estado } from "@lib/busqueda";
import { encabezado, FUENTES, fuentesDe, notasGenerales, resumenDeCondiciones } from "@lib/resultados";
import type { Ubicacion } from "@lib/ubicacion";

export type AccionesDeResultados = {
  abrir: (indice: number) => void;
  editar: () => void;
  /** Volver al formulario directamente en lo que se quiere cambiar. */
  cambiar: (que: "presupuesto" | "hora" | "punto") => void;
  generarMas: () => void;
  reintentar: () => void;
  descartar: () => void;
  nueva: () => void;
  ampliar: (radioKm: number) => void;
  salirAhora: () => void;
};

type Props = {
  estado: Estado & { activa: NonNullable<Estado["activa"]> };
  /** El origen de esta búsqueda, solo si la cabecera ya muestra otro. */
  otroOrigen?: Ubicacion;
  acciones: AccionesDeResultados;
};

/** Una columna, dos y tres, separadas por líneas; las filas se alinean por arriba. */
const REJILLA = "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3";
const CELDA = "border-t border-linea md:border-l md:px-5 max-lg:md:[&:nth-child(2n+1)]:border-l-0 max-lg:md:[&:nth-child(2n+1)]:pl-0 lg:[&:nth-child(3n+1)]:border-l-0 lg:[&:nth-child(3n+1)]:pl-0";

const Nota = ({ titulo, texto }: { titulo: string; texto: string }) => (
  <p role="status" className="border-t border-linea py-4 text-center">
    <span className="block font-bold">{titulo}</span>
    <span className="block text-sm text-secundario">{texto}</span>
  </p>
);

export default function Resultados({ estado, otroOrigen, acciones }: Props) {
  const { activa, tanda, pendiente } = estado;
  const { condiciones, experiencias, cortes, motivo } = activa;
  const total = experiencias.length;
  const cargando = tanda.estado === "cargando";
  const fallo = tanda.estado !== "inactiva" && !cargando;
  /** Lo que se resuelve cambiando algo: repetir el mismo botón volvería a fallar. */
  const hayQueCambiar = !pendiente && (tanda.estado === "rechazada" || tanda.estado === "invalida");
  const reintento = !pendiente && admiteReintento(estado);

  // Con ideas nuevas el foco pasa a la primera, sin mover la lectura; no si el usuario ya está en otra.
  const contenido = useRef<HTMLDivElement>(null);
  const vistas = useRef(total);
  useEffect(() => {
    const primera = vistas.current;
    vistas.current = total;
    if (!primera || total <= primera || contenido.current?.contains(document.activeElement)) return;
    contenido.current?.querySelector<HTMLElement>(`[data-plan="${primera}"]`)?.focus({ preventScroll: true });
  }, [total]);

  const aviso = (
    <EstadoEnvio
      tanda={tanda}
      modo={(pendiente ?? condiciones).cuando?.modo ?? "hoy_ahora"}
      salirAhora={acciones.salirAhora}
      cambiarHora={() => acciones.cambiar("hora")}
      elegirOtro={() => acciones.cambiar("punto")}
    />
  );
  const contorno = (texto: string, accion: () => void) => (
    <Boton variante="contorno" onClick={accion}>
      {texto}
    </Boton>
  );

  const [dinero, momento] = resumenDeCondiciones(condiciones, otroOrigen);
  const radio = condiciones.origen.tipo === "municipio" ? null : (condiciones.origen.radioKm ?? PARAMETROS.radioKmPredeterminado);
  const mayor = radio === null ? undefined : LIMITES.radiosKm.find((km) => km > radio);
  const agotada = motivo === "agotado";
  const { titulo, texto } = total
    ? encabezado(experiencias, condiciones, activa)
    : agotada
      ? { titulo: "Con estas condiciones no sale ningún plan.", texto: radio === null ? "Aquí no hay radio que ampliar." : "Prueba un cambio. Nada cambia si no lo eliges." }
      : { titulo: "Todavía no encontramos un plan.", texto: "Revisamos una parte de las opciones; podría haber alguno." };

  const inicios = [0, ...cortes.filter((corte) => corte > 0)];
  const agregadas = cortes.length ? total - cortes.at(-1)! : 0;
  const fuentes = fuentesDe(experiencias);

  return (
    <>
      <div ref={contenido} className="flex flex-col gap-4 pt-2 pb-4">
        <header className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-x-10">
          <p className="border-b border-linea pb-3 text-sm lg:col-start-2 lg:row-start-1">
            <span className="block font-bold">{dinero}</span>
            <span className="block text-secundario">{momento}</span>
          </p>
          <div className="flex flex-col gap-1 lg:col-start-1 lg:row-span-2 lg:row-start-1">
            {/* Recibe el foco al llegar, pero no es un control: sin anillo. */}
            <h1 tabIndex={-1} className="text-[2rem] leading-tight font-extrabold focus-visible:outline-hidden">
              {titulo}
            </h1>
            <p className="text-[0.9375rem] text-secundario">{texto}</p>
          </div>
          {total > 0 && (
            <p className="flex gap-2 text-[0.8125rem] text-secundario lg:col-start-2 lg:row-start-2">
              <Icono nombre="info" className="mt-0.5 size-4" />
              {notasGenerales(experiencias, condiciones).join(" · ")}
            </p>
          )}
        </header>

        {pendiente && cargando && <Cargando>Armando tu plan…</Cargando>}
        {pendiente && fallo && (
          <div className="flex flex-col items-start gap-3">
            {aviso}
            <p className="text-sm text-secundario">Sigues viendo la búsqueda anterior.</p>
            <div className="flex flex-wrap gap-2">
              {admiteReintento(estado) && contorno("Intentar de nuevo", acciones.reintentar)}
              {tanda.estado === "invalida" && contorno("Editar búsqueda", acciones.editar)}
              {contorno("Descartar el cambio", acciones.descartar)}
            </div>
          </div>
        )}

        {!total && !pendiente && !cargando && (
          <div className="flex flex-col items-start gap-3">
            {agotada ? (
              <>
                {mayor && contorno(`Buscar hasta ${mayor} km`, () => acciones.ampliar(mayor))}
                {contorno("Cambiar presupuesto", () => acciones.cambiar("presupuesto"))}
                {contorno("Cambiar día u hora", () => acciones.cambiar("hora"))}
                {radio === null && contorno("Elegir un punto de referencia", () => acciones.cambiar("punto"))}
              </>
            ) : (
              <>
                {!fallo && contorno("Buscar de nuevo", acciones.generarMas)}
                {contorno("Editar búsqueda", acciones.editar)}
              </>
            )}
          </div>
        )}

        {inicios.map((desde, i) => total > 0 && (
          <div key={desde}>
            {desde > 0 && (
              <p className="flex items-center gap-3 py-2 text-sm font-bold text-secundario before:h-px before:flex-1 before:bg-linea after:h-px after:flex-1 after:bg-linea">Más ideas</p>
            )}
            <ul className={REJILLA}>
              {experiencias.slice(desde, inicios[i + 1] ?? total).map((plan, j) => (
                <li key={desde + j} className={CELDA}>
                  <Experiencia plan={plan} condiciones={condiciones} indice={desde + j} abrir={() => acciones.abrir(desde + j)} />
                </li>
              ))}
            </ul>
          </div>
        ))}

        <p role="status" className="sr-only">
          {agregadas === 1 ? "Se agregó 1 idea" : agregadas ? `Se agregaron ${agregadas} ideas` : ""}
        </p>

        {!pendiente && cargando && (
          <div className="border-t border-linea pt-2">
            <Cargando>{total ? "Buscando más ideas…" : "Armando tu plan…"}</Cargando>
            {total > 0 && <p className="text-center text-sm text-secundario">Las anteriores siguen disponibles.</p>}
            <div aria-hidden="true" className={`${REJILLA} gap-x-10 pt-4`}>
              {["", "max-md:hidden", "max-lg:hidden"].map((visible) => (
                <div key={visible} className={`flex flex-col gap-3 *:h-4 *:rounded-full *:bg-linea motion-safe:*:animate-pulse ${visible}`}>
                  <span className="w-2/3" />
                  <span />
                  <span className="w-1/2" />
                </div>
              ))}
            </div>
          </div>
        )}
        {!pendiente && fallo && (
          <div className="flex flex-col items-start gap-3 border-t border-linea pt-4">
            {aviso}
            {total > 0 ? (
              <p className="text-sm text-secundario">Tus ideas anteriores siguen aquí.</p>
            ) : (
              reintento && contorno("Intentar de nuevo", acciones.reintentar)
            )}
          </div>
        )}
        {total > 0 && !pendiente && tanda.estado === "inactiva" && (
          motivo === "limite_de_memoria" ? <Nota titulo="Llegamos al máximo de ideas para esta búsqueda." texto="Empieza otra para ver más." />
            : motivo === "limite_de_busqueda" ? <Nota titulo="Puede haber más." texto="Esta vez revisamos una parte." />
            : agotada && total > 1 && <Nota titulo="Ya viste todo lo que sale con estas condiciones." texto="Tus ideas siguen arriba." />
        )}

        {fuentes.length > 0 && (
          <footer className="border-t border-linea pt-3 text-xs text-secundario">
            Datos:{" "}
            {fuentes.map((id, i) => (
              <span key={id}>
                {i > 0 && " · "}
                {id === "osm" ? (
                  // En pestaña aparte: salir de la página perdería los resultados, que solo viven en memoria.
                  <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-enlace underline">
                    {FUENTES[id]}
                  </a>
                ) : (
                  FUENTES[id]
                )}
              </span>
            ))}
          </footer>
        )}
      </div>

      {total > 0 && (
        <Isla barra>
          <Boton variante="isla" onClick={acciones.editar}>
            <Icono nombre="lapiz" /> Editar
          </Boton>
          {motivo === "limite_de_memoria" ? (
            <Boton onClick={acciones.nueva} aria-disabled={cargando || undefined}>
              <Icono nombre="asterisco" /> Búsqueda nueva
            </Boton>
          ) : reintento ? (
            <Boton onClick={acciones.reintentar}>
              <Icono nombre="asterisco" /> Intentar de nuevo
            </Boton>
          ) : (
            !agotada && !hayQueCambiar && (
              // `aria-disabled` y no `disabled`: el foco se queda en el botón; el coordinador ignora la repetición.
              <Boton onClick={acciones.generarMas} aria-disabled={cargando || undefined}>
                <Icono nombre="asterisco" /> Dame más ideas
              </Boton>
            )
          )}
        </Isla>
      )}
    </>
  );
}
