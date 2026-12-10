import Icono, { type NombreIcono } from "@components/Icono";
import type { Sello as Tipo } from "@lib/costos";

const SELLOS: Record<Tipo, [NombreIcono, string]> = {
  publicado: ["etiqueta", "bg-menta text-carbon"],
  estimado: ["aprox", "bg-azul/25"],
  gratis: ["check", "bg-menta text-carbon"],
  // Trazo discontinuo: no está confirmado.
  sin_costo: ["check", "border border-dashed border-borde bg-seleccion"],
  desconocido: ["duda", "bg-amarillo text-carbon"],
};

/** El dibujo que acompaña a un costo (`@lib/costos`). Decorativo: lo dice el texto de al lado. */
export default function Sello({ tipo }: { tipo: Tipo }) {
  const [icono, color] = SELLOS[tipo];
  return (
    <span aria-hidden="true" className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${color}`}>
      <Icono nombre={icono} className="size-3" />
    </span>
  );
}
