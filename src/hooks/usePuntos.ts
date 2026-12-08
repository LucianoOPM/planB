// La lista de puntos de referencia: se pide al usarla, una vez, y queda en memoria.
import { useCallback, useRef, useState } from "react";
import { CARGA } from "@config/carga";
import type { RespuestaPuntosReferencia } from "@contratos/puntos-referencia";
import type { Punto } from "@lib/ubicacion";

export type Puntos = { estado: "sin_pedir" | "cargando" | "fallo" } | { estado: "listos"; puntos: Punto[] };

export function usePuntos(pedir: () => Promise<{ data?: RespuestaPuntosReferencia }>) {
  const [puntos, setPuntos] = useState<Puntos>({ estado: "sin_pedir" });
  /** Pedida o ya recibida: solo un fallo permite volver a pedirla. */
  const pedida = useRef(false);

  const cargar = useCallback(() => {
    if (pedida.current) return;
    pedida.current = true;
    setPuntos({ estado: "cargando" });
    const plazo = new Promise<never>((_, rechazar) => setTimeout(rechazar, CARGA.esperaClienteMs));
    Promise.race([pedir(), plazo])
      .then(({ data }) => {
        if (!data) throw new Error("sin datos");
        setPuntos({ estado: "listos", puntos: data.puntos });
      })
      .catch(() => {
        pedida.current = false;
        setPuntos({ estado: "fallo" });
      });
  }, [pedir]);

  return { puntos, cargar };
}
