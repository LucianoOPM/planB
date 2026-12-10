import type { ComponentProps } from "react";

const VARIANTES = {
  // El vw de los márgenes evita que crezcan con el texto en pantallas estrechas.
  principal: "min-h-13 rounded-full bg-coral px-[min(1.5rem,6vw)] text-carbon shadow-[0_4px_14px_-2px_rgb(33_33_33/0.16)]",
  contorno: "min-h-11 rounded-full border-2 border-texto px-[min(1.25rem,5vw)]",
  /** Acción secundaria dentro de la isla carbón. */
  isla: "min-h-13 rounded-full px-[min(1.25rem,5vw)] text-isla-texto",
  enlace: "min-h-11 rounded text-sm text-enlace underline-offset-4 hover:underline",
};

export default function Boton({ variante = "principal", className = "", ...props }: ComponentProps<"button"> & { variante?: keyof typeof VARIANTES }) {
  return <button type="button" {...props} className={`inline-flex items-center justify-center gap-2 text-center font-semibold disabled:opacity-50 aria-disabled:opacity-50 motion-safe:transition-opacity motion-safe:active:opacity-80 ${VARIANTES[variante]} ${className}`} />;
}
