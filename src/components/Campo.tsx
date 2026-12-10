import { type ComponentProps, useId } from "react";
import Icono, { type NombreIcono } from "@components/Icono";

const CAJA = "flex min-h-13 items-center gap-3 rounded-[0.875rem] border border-borde px-4 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-enlace";
const CONTROL = "min-w-0 flex-1 self-stretch bg-transparent focus-visible:outline-hidden";

/** Campo de texto o número con etiqueta persistente y error unido al control. */
export function Campo({ etiqueta, etiquetaOculta = false, icono, error, ...props }: ComponentProps<"input"> & { etiqueta: string; etiquetaOculta?: boolean; icono?: NombreIcono; error?: string }) {
  const propio = useId();
  const id = props.id ?? propio;
  return (
    // flex y no grid: el ancho propio de <input> no debe ensanchar la columna con texto ampliado.
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className={etiquetaOculta ? "sr-only" : "text-sm font-semibold"}>
        {etiqueta}
      </label>
      <div className={`${CAJA} ${error || props["aria-invalid"] ? "border-2 border-error" : ""}`}>
        {icono && <Icono nombre={icono} className="size-5 text-secundario" />}
        <input {...props} id={id} aria-invalid={error ? true : props["aria-invalid"]} aria-describedby={error ? `${id}-error` : props["aria-describedby"]} className={`${CONTROL} placeholder:text-secundario`} />
      </div>
      {error && (
        <p id={`${id}-error`} className="flex gap-2 text-sm text-error">
          <Icono nombre="aviso" className="size-4" />
          {error}
        </p>
      )}
    </div>
  );
}

/** `<select>` nativo con el mismo aspecto que el campo. */
export function Selector({ etiqueta, children, ...props }: ComponentProps<"select"> & { etiqueta: string }) {
  const propio = useId();
  const id = props.id ?? propio;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">
        {etiqueta}
      </label>
      <div className={`${CAJA} relative`}>
        <select {...props} id={id} className={`${CONTROL} appearance-none pr-8 [&>option]:bg-fondo`}>
          {children}
        </select>
        <Icono nombre="abajo" className="pointer-events-none absolute right-4 size-5" />
      </div>
    </div>
  );
}
