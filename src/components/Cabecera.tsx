import type { ReactNode } from "react";
import ControlTema from "@components/ControlTema";

/** Cabecera de las vistas principales: marca provisional, apariencia y, si la vista la usa, la ubicación. */
export default function Cabecera({ children }: { children?: ReactNode }) {
  return (
    // Con poco ancho o texto grande, la ubicación pasa a una segunda fila.
    <header className="contenedor flex flex-wrap items-center gap-3 py-4">
      <p className="mr-auto flex shrink-0 items-center gap-1 text-[1.375rem] font-extrabold tracking-tight">
        plan <span className="inline-flex size-7 items-center justify-center rounded-full bg-coral text-lg text-carbon">b</span>
      </p>
      <ControlTema />
      {children}
    </header>
  );
}
