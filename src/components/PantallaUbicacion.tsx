import AvisoUbicacion from "@components/AvisoUbicacion";
import Boton from "@components/Boton";
import BuscadorPuntos from "@components/BuscadorPuntos";
import Cargando from "@components/Cargando";
import { Municipios } from "@components/ElegirUbicacion";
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

const ENLACE = "min-h-11 self-center rounded px-2 text-center text-sm font-semibold text-enlace";

/**
 * Mientras no hay desde dónde salir. Con el permiso ya concedido no hay bienvenida, solo la espera. Si el GPS no sirve
 * se elige aquí mismo; mientras aún puede servir, el selector queda a un toque.
 */
export default function PantallaUbicacion({ intento, usarGps, puntos, cargar, elegir, abrirSelector }: Props) {
  if (intento === "consultando" || intento === null) return null;
  // La espera puede no acabar: el plazo del navegador no corre mientras su pregunta de permiso sigue abierta.
  if (intento === "obteniendo") {
    return (
      <div className="flex flex-col pt-8">
        <Cargando>Buscando dónde están…</Cargando>
        <button type="button" onClick={abrirSelector} className={ENLACE}>
          Elegir sin esperar
        </button>
      </div>
    );
  }
  return (
    <section className="mx-auto flex w-full max-w-sm flex-col items-start gap-4 pt-8">
      {/* Con texto muy ampliado en pantallas estrechas, las formas se recortan y el titular se limita para no partirse. */}
      <div aria-hidden="true" className="flex max-w-full items-center gap-2 overflow-hidden">
        <span className="size-24 shrink-0 rounded-full bg-amarillo" />
        <span className="size-14 shrink-0 rounded-2xl bg-menta" />
        <span className="size-6 shrink-0 rounded-full bg-azul" />
      </div>
      <h1 className="max-w-full text-titular wrap-anywhere max-[22.5rem]:text-[min(2.5rem,21vw)]">¿Dónde andan?</h1>
      {intento === "pedir" ? (
        <>
          <p className="text-secundario">Con tu ubicación proponemos planes cerca. Se usa para esta búsqueda; no se guarda ni viaja en enlaces.</p>
          <Boton className="w-full" onClick={usarGps}>
            <Icono nombre="mira" />
            Usar mi ubicación
          </Boton>
          <button type="button" onClick={abrirSelector} className={ENLACE}>
            También puedes elegir un punto o un municipio.
          </button>
        </>
      ) : (
        <>
          <AvisoUbicacion fallo={intento}>
            {intento === "no_disponible" && (
              <Boton variante="contorno" onClick={usarGps}>
                Intentar de nuevo
              </Boton>
            )}
          </AvisoUbicacion>
          <div className="flex w-full flex-col gap-3">
            <BuscadorPuntos puntos={puntos} cargar={cargar} onElegir={elegir} />
            <Municipios elegir={elegir} />
          </div>
        </>
      )}
    </section>
  );
}
