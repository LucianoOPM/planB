// La ubicación en React. Vive solo en memoria: recargar la olvida.
import { useEffect, useState } from "react";
import { crearUbicador, type EstadoUbicacion } from "@lib/ubicacion";

export function useUbicacion() {
  const [estado, setEstado] = useState<EstadoUbicacion>({ ubicacion: null, intento: "consultando" });
  const [{ iniciar, usarGps, elegir }] = useState(() =>
    crearUbicador({ permisos: () => navigator.permissions, geo: () => navigator.geolocation, alCambiar: setEstado }),
  );
  useEffect(() => void iniciar(), [iniciar]);
  return { ...estado, usarGps, elegir };
}
