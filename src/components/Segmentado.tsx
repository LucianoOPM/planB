import { useId } from "react";

type Props<T extends string> = {
  leyenda: string;
  /** La leyenda se lee pero no se ve (la cabecera ya da el contexto o no hay sitio). */
  leyendaOculta?: boolean;
  opciones: readonly { valor: T; texto: string }[];
  /** `null` mientras no se sabe cuál está elegida. */
  valor: T | null;
  onCambio: (valor: T) => void;
};

/** Control segmentado: radios nativos, con sus flechas de teclado. */
export default function Segmentado<T extends string>({ leyenda, leyendaOculta = false, opciones, valor, onCambio }: Props<T>) {
  const nombre = useId();
  return (
    <fieldset className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <legend className={leyendaOculta ? "sr-only" : "float-left text-sm font-semibold"}>{leyenda}</legend>
      <div className="flex flex-wrap rounded-3xl border border-borde p-px">
        {opciones.map((opcion) => (
          <label key={opcion.valor} className="relative inline-flex cursor-pointer">
            <input type="radio" name={nombre} value={opcion.valor} checked={valor === opcion.valor} onChange={() => onCambio(opcion.valor)} className="peer sr-only" />
            <span className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold peer-checked:bg-texto peer-checked:text-fondo peer-focus-visible:outline-3 peer-focus-visible:outline-enlace">
              {opcion.texto}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
