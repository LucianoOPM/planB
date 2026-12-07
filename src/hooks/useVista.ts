// La vista actual en React: History API y `popstate`. Scroll y foco quedan para F6.
import { useEffect, useState } from "react";
import type { Estado } from "@lib/busqueda";
import { crearNavegacion, type Vista } from "@lib/historial";

export function useVista({ epoca, activa, pendiente, tanda }: Estado) {
  const [vista, setVista] = useState<Vista>({ vista: "formulario" });
  const [navegacion] = useState(() => crearNavegacion({ historial: () => window.history, alCambiar: setVista }));
  const total = activa?.experiencias.length ?? null;
  const lanzada = pendiente && tanda.estado === "cargando" ? tanda.id : null;

  useEffect(() => {
    const volver = (e: PopStateEvent) => navegacion.volver(e.state);
    window.addEventListener("popstate", volver);
    navegacion.iniciar();
    return () => window.removeEventListener("popstate", volver);
  }, [navegacion]);
  useEffect(() => navegacion.sincronizar({ epoca, total, lanzada }), [navegacion, epoca, total, lanzada]);

  const { editar, verResultados, abrirDetalle } = navegacion;
  return { vista, editar, verResultados, abrirDetalle };
}
