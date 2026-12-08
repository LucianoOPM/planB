/** Un color por posición, el mismo en resultados y detalle (DESIGN §13). */
const COLORES = ["bg-coral", "bg-amarillo", "bg-menta"];

/** Decorativo: el orden lo da la lista que lo contiene. */
export default function NumeroParada({ i, className = "size-6" }: { i: number; className?: string }) {
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full text-xs font-bold text-carbon ${COLORES[i % COLORES.length]} ${className}`}>
      {i + 1}
    </span>
  );
}
