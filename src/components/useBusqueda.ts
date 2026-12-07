// La búsqueda en React: el reducer y su coordinador. Las Actions se inyectan (en la página, `actions` de `astro:actions`).
import { useEffect, useReducer, useState } from "react";
import { estadoInicial, reducir } from "./busqueda";
import { type Acciones, crearPeticiones } from "./peticiones";

export function useBusqueda(acciones: Acciones) {
  const [inicial] = useState(() => estadoInicial(Date.now()));
  const [estado, despachar] = useReducer(reducir, inicial);
  const [{ buscar, generarMas, reintentar, consultar, liberar }] = useState(() => crearPeticiones({ acciones, despachar, inicial }));
  useEffect(() => liberar, [liberar]);
  return { estado, buscar, generarMas, reintentar, consultar };
}
