import type { ComponentProps, ReactNode } from "react";
import Icono from "@components/Icono";

/** Casilla con forma de cápsula. La selección se distingue por color, borde y marca. */
export default function Chip({ children, ...props }: Omit<ComponentProps<"input">, "type" | "children"> & { children: ReactNode }) {
  return (
    <label className="relative inline-flex max-w-full cursor-pointer">
      <input {...props} type="checkbox" className="peer sr-only" />
      <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-borde px-[min(1rem,4vw)] py-2 wrap-anywheretext-[0.9375rem] font-semibold peer-checked:border-carbon peer-checked:bg-menta peer-checked:text-carbon peer-checked:shadow-[inset_0_0_0_1px_var(--color-carbon)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-enlace peer-disabled:opacity-50 peer-checked:[&>svg]:block">
        <Icono nombre="check" className="hidden size-4" />
        {children}
      </span>
    </label>
  );
}
