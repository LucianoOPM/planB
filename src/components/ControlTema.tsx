import { useEffect, useId, useState } from "react";
import Icono from "@components/Icono";
import Segmentado from "@components/Segmentado";
import { elegirTema, type Tema, temaActual } from "@lib/tema";

const OPCIONES = [
  { valor: "sistema", texto: "Sistema" },
  { valor: "claro", texto: "Claro" },
  { valor: "oscuro", texto: "Oscuro" },
] as const;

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
      <button type="button" popoverTarget={panel} aria-label="Apariencia" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-borde md:hidden">
        <Icono nombre="apariencia" />
      </button>
      <div id={panel} popover="auto" className="inset-auto top-[4.5rem] right-4 max-w-[calc(100vw-2rem)] rounded-3xl border-2 border-texto bg-fondo p-3 text-texto">
        {control(true)}
      </div>
    </>
  );
}
