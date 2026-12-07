import { useEffect, useId, useState } from "react";
import Icono from "@components/Icono";
import Segmentado from "@components/Segmentado";
import { elegirTema, type Tema, temaActual } from "@lib/tema";

const OPCIONES = [
  { valor: "sistema", texto: "Sistema", icono: "monitor" },
  { valor: "claro", texto: "Claro", icono: "sol" },
  { valor: "oscuro", texto: "Oscuro", icono: "luna" },
] as const;

/** Muestra la preferencia elegida, no el tema que resulta. Sin haberla leído, la predeterminada. */
export function BotonApariencia({ tema, panel }: { tema: Tema | null; panel: string }) {
  const elegida = OPCIONES.find((opcion) => opcion.valor === tema);
  return (
    <button type="button" popoverTarget={panel} aria-label={elegida ? `Apariencia: ${elegida.texto}` : "Apariencia"} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-borde md:hidden">
      <Icono nombre={(elegida ?? OPCIONES[0]).icono} />
    </button>
  );
}

/** En pantallas anchas va a la vista; en las estrechas, tras un botón para no quitar sitio a la ubicación. */
export default function ControlTema() {
  const panel = useId();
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

  return (
    <>
      <div className="shrink-0 max-md:hidden">{control(false)}</div>
      <BotonApariencia tema={tema} panel={panel} />
      <div id={panel} popover="auto" className="inset-auto top-[4.5rem] right-4 max-w-[calc(100vw-2rem)] rounded-3xl border-2 border-texto bg-fondo p-3 text-texto">
        {control(true)}
      </div>
    </>
  );
}
