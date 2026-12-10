import type { ReactNode } from "react";

/** Progreso indeterminado. Los puntos se quedan quietos con «reducir movimiento»; el texto basta. */
export default function Cargando({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex min-h-13 items-center justify-center gap-3 px-5 font-semibold">
      <span aria-hidden="true" className="flex gap-1">
        <span className="size-2 rounded-full bg-coral motion-safe:animate-pulse" />
        <span className="size-2 rounded-full bg-amarillo motion-safe:animate-pulse motion-safe:[animation-delay:200ms]" />
        <span className="size-2 rounded-full bg-menta motion-safe:animate-pulse motion-safe:[animation-delay:400ms]" />
      </span>
      {children}
    </p>
  );
}
