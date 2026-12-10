import type { ReactNode } from "react";
import Icono, { type NombreIcono } from "@components/Icono";

/** Algo que el usuario debe saber, con su salida. `alert` interrumpe; úsese solo tras una acción suya. */
export default function Aviso({ titulo, icono = "aviso", rol = "status", children }: { titulo: string; icono?: NombreIcono; rol?: "status" | "alert"; children?: ReactNode }) {
  return (
    <div role={rol} className="flex flex-col items-start gap-2">
      <p className="flex gap-3 font-bold">
        <Icono nombre={icono} className="mt-0.5 size-6" />
        {titulo}
      </p>
      {children}
    </div>
  );
}
