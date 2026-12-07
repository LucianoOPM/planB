import { type ComponentProps, useEffect, useRef, useState } from "react";
import Icono from "@components/Icono";
import Panel from "@components/Panel";
import Segmentado from "@components/Segmentado";
import { elegirTema, type Tema, temaActual } from "@lib/tema";

const OPCIONES = [
  { valor: "sistema", texto: "Sistema", icono: "monitor" },
  { valor: "claro", texto: "Claro", icono: "sol" },
  { valor: "oscuro", texto: "Oscuro", icono: "luna" },
] as const;

/** Muestra la preferencia elegida, no el tema que resulta. Sin haberla leído, la predeterminada. */
export function BotonApariencia({ tema, ...boton }: { tema: Tema | null } & ComponentProps<"button">) {
  const elegida = OPCIONES.find((opcion) => opcion.valor === tema);
  return (
    <button {...boton} type="button" aria-haspopup="dialog" aria-label={elegida ? `Apariencia: ${elegida.texto}` : "Apariencia"} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-borde md:hidden">
      <Icono nombre={(elegida ?? OPCIONES[0]).icono} />
    </button>
  );
}

/** En pantallas anchas va a la vista; en las estrechas, tras un botón para no quitar sitio a la ubicación. */
export default function ControlTema() {
  const panel = useRef<HTMLDialogElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  // El servidor no conoce la preferencia: no se marca ninguna hasta leerla de la página.
  const [tema, setTema] = useState<Tema | null>(null);
  useEffect(() => setTema(temaActual()), []);

  const control = (leyendaOculta: boolean) => (
    <Segmentado
      leyenda="Apariencia"
      leyendaOculta={leyendaOculta}
      opciones={OPCIONES}
      valor={tema}
      onCambio={(nuevo) => {
        elegirTema(nuevo);
        setTema(nuevo);
      }}
    />
  );

  const abrir = () => {
    panel.current?.showModal();
    // showModal() enfoca el primer radio; se pasa al elegido para que las flechas partan de él.
    panel.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
  };

  return (
    <>
      <div className="shrink-0 max-md:hidden">{control(false)}</div>
      <BotonApariencia ref={boton} tema={tema} onClick={abrir} />
      <Panel ref={panel} aria-label="Apariencia" onClose={() => boton.current?.focus()} className="inset-auto top-[4.5rem] right-4 max-w-[calc(100vw-2rem)] rounded-3xl border-2 border-texto">
        <div className="p-3">
          {control(true)}
          {/* Solo se ve al enfocarlo: con lector de pantalla no hay otro modo de salir sin teclado. */}
          <form method="dialog">
            <button className="sr-only rounded-full text-sm font-semibold focus:not-sr-only focus:mt-2 focus:min-h-11 focus:w-full">Cerrar</button>
          </form>
        </div>
      </Panel>
    </>
  );
}
