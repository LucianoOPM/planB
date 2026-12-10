// Descarga un componente de mapa al montarse y lo muestra. Con React.lazy un fallo de descarga derribaría todo el
// planificador (no tiene límite de error) y no se puede reintentar; aquí un fallo es el aviso de siempre y un botón.
import { type ComponentType, useEffect, useState } from "react";
import Aviso from "@components/Aviso";
import Boton from "@components/Boton";
import Cargando from "@components/Cargando";
import { FALLOS } from "@lib/mapa";

type Estado<P> = { fase: "cargando" } | { fase: "fallo" } | { fase: "listo"; Mapa: ComponentType<P> };

export default function MapaDiferido<P extends object>({ cargar, ...props }: { cargar: () => Promise<{ default: ComponentType<P> }> } & P) {
  const [estado, setEstado] = useState<Estado<P>>({ fase: "cargando" });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let activo = true;
    setEstado({ fase: "cargando" });
    cargar().then(
      (modulo) => activo && setEstado({ fase: "listo", Mapa: modulo.default }),
      () => activo && setEstado({ fase: "fallo" }),
    );
    return () => {
      activo = false;
    };
    // `cargar` es una función nueva en cada render; solo un reintento vuelve a pedirla.
  }, [intento]);

  if (estado.fase === "listo") return <estado.Mapa {...(props as unknown as P)} />;
  if (estado.fase === "cargando") return <Cargando>Cargando el mapa…</Cargando>;
  return (
    <Aviso titulo={FALLOS.descarga.titulo}>
      <p className="text-sm">{FALLOS.descarga.detalle}</p>
      <Boton variante="contorno" onClick={() => setIntento((n) => n + 1)}>
        Intentar de nuevo
      </Boton>
    </Aviso>
  );
}
