import type { ReactNode } from "react";

/**
 * Acciones contextuales al pie de la vista; va al final del contenido (posición en `.isla`, global.css).
 * Sin `barra`, un solo botón coral (formulario); con `barra`, la cápsula carbón para dos acciones
 * (resultados y detalle), que se apilan cuando no caben.
 */
export default function Isla({ barra = false, className = "", children }: { barra?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={`isla mt-auto px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] max-[22.5rem]:px-4 ${className}`}>
      <div
        className={`mx-auto flex w-full max-w-sm flex-wrap gap-1 *:flex-auto max-[22.5rem]:*:px-3 ${barra ? "isla-barra rounded-[1.875rem] border border-isla-borde bg-isla p-[3px] text-isla-texto shadow-[0_4px_14px_-2px_rgb(33_33_33/0.18)]" : ""}`}
      >
        {children}
      </div>
    </div>
  );
}
