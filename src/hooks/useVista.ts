// La vista actual en React: History API, `popstate` y el desplazamiento de cada vista. El foco es de quien la pinta.
import { useEffect, useLayoutEffect, useState } from "react";
import type { Estado } from "@lib/busqueda";
import { claveDe, crearNavegacion, type Vista } from "@lib/historial";

export function useVista({ epoca, activa, pendiente, tanda }: Estado) {
  const [vista, setVista] = useState<Vista>({ vista: "formulario" });
  const [desplazamiento] = useState(() => ({ actual: "formulario", guardado: new Map<string, number>() }));
  const [navegacion] = useState(() => crearNavegacion({
    historial: () => window.history,
    alCambiar: (siguiente) => {
      // Antes de que React pinte la otra: todavía se ve la que se deja.
      const clave = claveDe(siguiente);
      if (clave !== desplazamiento.actual) {
        desplazamiento.guardado.set(desplazamiento.actual, window.scrollY);
        desplazamiento.actual = clave;
      }
      setVista(siguiente);
    },
  }));
  const total = activa?.experiencias.length ?? null;
  const lanzada = pendiente && tanda.estado === "cargando" ? tanda.id : null;

  useEffect(() => {
    // El navegador no sabe qué vista corresponde a cada entrada: la restauración es nuestra.
    window.history.scrollRestoration = "manual";
    const volver = (e: PopStateEvent) => navegacion.volver(e.state);
    window.addEventListener("popstate", volver);
    navegacion.iniciar();
    return () => window.removeEventListener("popstate", volver);
  }, [navegacion]);
  useEffect(() => navegacion.sincronizar({ epoca, total, lanzada }), [navegacion, epoca, total, lanzada]);
  const clave = claveDe(vista);
  // Con llaves: en Chrome `scrollTo` devuelve una promesa y un efecto la tomaría por su limpieza.
  useLayoutEffect(() => {
    window.scrollTo(0, desplazamiento.guardado.get(clave) ?? 0);
  }, [desplazamiento, clave]);

  const { editar, verResultados, abrirDetalle } = navegacion;
  return { vista, editar, verResultados, abrirDetalle };
}
