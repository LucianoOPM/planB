import AvisoUbicacion from "@components/AvisoUbicacion";
import Boton from "@components/Boton";
import BuscadorPuntos from "@components/BuscadorPuntos";
import Cargando from "@components/Cargando";
import Icono from "@components/Icono";
import type { Puntos } from "@hooks/usePuntos";
import type { EstadoUbicacion, Ubicacion } from "@lib/ubicacion";

type Props = {
  intento: EstadoUbicacion["intento"];
  usarGps: () => void;
  puntos: Puntos;
  cargar: () => void;
  elegir: (u: Ubicacion) => void;
  abrirSelector: () => void;
};

/** Mientras no hay desde dónde salir. Con el permiso ya concedido no hay bienvenida, solo la espera. */
export default function PantallaUbicacion({ intento, usarGps, puntos, cargar, elegir, abrirSelector }: Props) {
  if (intento === "consultando" || intento === null) return null;
  if (intento === "obteniendo") return <Cargando>Buscando dónde están…</Cargando>;
  return (
    <section className="mx-auto flex w-full max-w-sm flex-col items-start gap-4 pt-8">
      <div aria-hidden="true" className="flex items-center gap-2">
        <span className="size-24 rounded-full bg-amarillo" />
        <span className="size-14 rounded-2xl bg-menta" />
        <span className="size-6 rounded-full bg-azul" />
      </div>
      <h1 className="text-titular">¿Dónde andan?</h1>
      {intento === "pedir" ? (
        <>
          <p className="text-secundario">Con tu ubicación proponemos planes cerca. Se usa para esta búsqueda; no se guarda ni viaja en enlaces.</p>
          <Boton className="w-full" onClick={usarGps}>
            <Icono nombre="mira" />
            Usar mi ubicación
          </Boton>
          <p className="self-center text-center text-sm text-secundario">También puedes elegir un lugar desde arriba.</p>
        </>
      ) : (
        <>
          <AvisoUbicacion fallo={intento}>
            {intento === "no_disponible" && (
              <Boton variante="contorno" onClick={usarGps}>
                Intentar de nuevo
              </Boton>
            )}
            {intento === "fuera" && (
              <Boton variante="contorno" onClick={abrirSelector}>
                Elegir un punto
              </Boton>
            )}
          </AvisoUbicacion>
          {intento !== "fuera" && <BuscadorPuntos puntos={puntos} cargar={cargar} onElegir={elegir} />}
        </>
      )}
    </section>
  );
}
