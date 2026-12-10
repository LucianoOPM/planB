import { type ReactNode, type Ref, useEffect, useId, useImperativeHandle, useRef } from "react";
import Icono, { type NombreIcono } from "@components/Icono";
import Panel from "@components/Panel";

export type ControlSelector = { abrir: () => void; cerrar: () => void };

type Props = {
  /** Cómo se lee `nombre`: «Cerca de» un punto, «En» un municipio… */
  rotulo?: string;
  nombre: string;
  icono?: NombreIcono;
  ref?: Ref<ControlSelector>;
  children: ReactNode;
};

/**
 * La ubicación en la cabecera y su panel, que es una vista completa en móvil y un panel anclado a la cabecera en
 * escritorio. Al abrirse añade una entrada al historial, así «atrás» lo cierra sin salir de la vista.
 */
export default function SelectorUbicacion({ rotulo = "Cerca de", nombre, icono = "pin", ref, children }: Props) {
  const titulo = useId();
  const panel = useRef<HTMLDialogElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  const abrir = () => {
    if (!panel.current || panel.current.open) return;
    panel.current.showModal();
    // Con lo que ya había (la vista): al volver, la vista es la misma.
    history.pushState({ ...history.state, panel: true }, "");
  };
  useImperativeHandle(ref, () => ({ abrir, cerrar: () => panel.current?.close() }), []);

  useEffect(() => {
    const alVolver = () => panel.current?.close();
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, []);

  const alCerrar = () => {
    // Cerrado con Escape, con su botón o al elegir: se retira la entrada que añadió.
    if ((history.state as { panel?: boolean } | null)?.panel) history.back();
    boton.current?.focus();
  };

  return (
    <>
      <button ref={boton} type="button" aria-haspopup="dialog" onClick={abrir} className="flex min-h-11 min-w-0 items-center gap-[min(0.5rem,2.5vw)] rounded-full border border-borde px-[min(1rem,5vw)] text-left max-md:flex-1 max-md:basis-40 md:max-w-72">
        <Icono nombre={icono} />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-xs font-semibold text-secundario">{rotulo}</span>
          <span className="block truncate text-sm font-bold">{nombre}</span>
        </span>
        <Icono nombre="abajo" />
      </button>
      <Panel
        ref={panel}
        aria-labelledby={titulo}
        onClose={alCerrar}
        className="inset-0 size-full max-h-none max-w-none overflow-y-auto md:inset-auto md:top-[4.5rem] md:right-[max(1.5rem,calc((100%-70rem)/2))] md:h-fit md:max-h-[calc(100dvh-6rem)] md:w-96 md:rounded-3xl md:border-2 md:border-texto"
      >
        <div className="min-h-full p-6">
          <div className="mb-4 flex items-center gap-2">
            <form method="dialog">
              <button aria-label="Cerrar" className="-ml-3 inline-flex size-11 items-center justify-center rounded-full">
                <Icono nombre="volver" />
              </button>
            </form>
            <h2 id={titulo} className="text-plan">
              ¿Desde dónde?
            </h2>
          </div>
          {children}
        </div>
      </Panel>
    </>
  );
}
