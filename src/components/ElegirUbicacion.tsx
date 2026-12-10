import { useId } from "react";
import AvisoUbicacion from "@components/AvisoUbicacion";
import Boton from "@components/Boton";
import BuscadorPuntos, { ROTULO } from "@components/BuscadorPuntos";
import Cargando from "@components/Cargando";
import Icono from "@components/Icono";
import type { Puntos } from "@hooks/usePuntos";
import type { EstadoUbicacion, Ubicacion } from "@lib/ubicacion";
import { MUNICIPIOS } from "@plan/dominio/cobertura";

type Props = {
  intento: EstadoUbicacion["intento"];
  usarGps: () => void;
  puntos: Puntos;
  cargar: () => void;
  elegir: (u: Ubicacion) => void;
};

/** El contenido del selector: GPS, un punto de referencia o todo un municipio. */
export default function ElegirUbicacion({ intento, usarGps, puntos, cargar, elegir }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <Boton variante="contorno" onClick={usarGps} disabled={intento === "obteniendo"}>
        <Icono nombre="mira" />
        Usar mi ubicación
      </Boton>
      {intento === "obteniendo" && <Cargando>Buscando dónde están…</Cargando>}
      {(intento === "denegado" || intento === "no_disponible" || intento === "fuera") && <AvisoUbicacion fallo={intento} />}
      <BuscadorPuntos puntos={puntos} cargar={cargar} onElegir={elegir} />
      <Municipios elegir={elegir} />
    </div>
  );
}

/** Los tres municipios cubiertos, también en la pantalla de ubicación cuando el GPS no sirve. */
export function Municipios({ elegir }: { elegir: (u: Ubicacion) => void }) {
  const titulo = useId();
  return (
    <>
      {/* Grupo y no encabezado: el nivel sería distinto en el panel y en la pantalla. */}
      <p id={titulo} className={`mt-2 ${ROTULO}`}>O en todo un municipio</p>
      <div role="group" aria-labelledby={titulo} className="flex flex-wrap gap-2">
        {MUNICIPIOS.map((m) => (
          <button key={m.codigo} type="button" onClick={() => elegir({ tipo: "municipio", codigo: m.codigo })} className="min-h-11 rounded-full border border-borde px-4 text-[0.9375rem] font-semibold">
            {m.nombre}
          </button>
        ))}
      </div>
      <p className="text-sm text-secundario">Sin radio ni distancia al primer lugar.</p>
    </>
  );
}
