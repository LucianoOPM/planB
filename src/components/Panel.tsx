import type { ComponentProps } from "react";

/**
 * Panel de la cabecera: un <dialog> modal, que todos los navegadores del stack tienen (la API popover
 * no). Se abre con showModal(): el navegador mete el foco, deja inerte el resto de la página y cierra
 * con Escape. El contenido va en un hijo que lo cubre, así solo una pulsación fuera llega al <dialog>.
 */
export default function Panel({ className = "", ...props }: ComponentProps<"dialog">) {
  return (
    <dialog
      {...props}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) evento.currentTarget.close();
      }}
      className={`bg-fondo text-texto backdrop:bg-transparent ${className}`}
    />
  );
}
