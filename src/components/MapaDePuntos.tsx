// El mapa de desambiguación del selector de ubicación (PRODUCTO §2.7, única excepción): muestra solo los puntos de
// referencia que la búsqueda ya encontró, para distinguir homónimos por su posición real. No elige coordenadas libres,
// no muestra el resto del catálogo y no mueve ni fusiona registros: dos puntos en el mismo lugar se agrupan.
import { useMemo } from "react";
import Boton from "@components/Boton";
import Icono from "@components/Icono";
import Mapa, { type PuntoMapa } from "@components/Mapa";
import { agruparCoincidentes } from "@lib/mapa";
import { enlaceMapa } from "@lib/mapas";
import { nombreMunicipio, type Punto, SUBCATEGORIAS, type Ubicacion } from "@lib/ubicacion";

type Props = {
  /** Los resultados que se muestran, en el orden de la lista. */
  puntos: Punto[];
  seleccion: string | null;
  seleccionar: (ref: string) => void;
  onElegir: (u: Ubicacion) => void;
};

export default function MapaDePuntos({ puntos, seleccion, seleccionar, onElegir }: Props) {
  const enElMapa = useMemo(() => puntos.flatMap((p, i) => (Number.isFinite(p.lat) && Number.isFinite(p.lon) ? [{ p, i }] : [])), [puntos]);
  const marcas = useMemo<PuntoMapa[]>(
    () => enElMapa.map(({ p, i }) => ({ clave: p.ref, lat: p.lat, lon: p.lon, rotulo: String(i + 1), descripcion: `Resultado ${i + 1}: ${p.nombre}${p.direccion ? `, ${p.direccion}` : ""}`, tono: i })),
    [enElMapa],
  );
  const base = marcas.find((m) => m.clave === seleccion);
  const elegidos = base ? (agruparCoincidentes(marcas).find((g) => g.includes(base)) ?? []) : [];

  return (
    <Mapa nombre="Mapa de los puntos encontrados" puntos={marcas} seleccion={seleccion} elegir={seleccionar} className="h-72">
      <ul aria-live="polite" className="flex flex-col gap-2">
        {elegidos.length === 0 && <li className="text-sm text-secundario">Toca un marcador para ver el punto.</li>}
        {elegidos.length > 1 && <li className="text-sm text-secundario">Estos puntos tienen las mismas coordenadas; el mapa no puede distinguirlos.</li>}
        {elegidos.map(({ clave }) => {
          const { p, i } = enElMapa.find(({ p }) => p.ref === clave)!;
          const externo = enlaceMapa(p.lat, p.lon);
          return (
            <li key={clave} className="flex flex-col gap-1 rounded-2xl border-2 border-borde p-3 wrap-anywhere">
              <p className="font-bold">
                {i + 1}. {p.nombre}
              </p>
              <p className="text-sm text-secundario">
                {SUBCATEGORIAS[p.subcategoria]} · {nombreMunicipio(p.municipio)}
              </p>
              <p className={`text-sm ${p.direccion ? "font-semibold" : "text-secundario"}`}>{p.direccion ?? "Sin dirección registrada"}</p>
              <div className="flex flex-wrap items-center gap-x-4">
                <Boton variante="contorno" onClick={() => onElegir({ tipo: "punto", ref: p.ref, nombre: p.nombre })}>
                  Elegir este punto<span className="sr-only">: {p.nombre}</span>
                </Boton>
                {externo && (
                  <a href={externo} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-enlace">
                    <Icono nombre="externo" className="size-4" />
                    Ver en otro mapa
                    <span className="sr-only">: {p.nombre} (se abre en otra pestaña)</span>
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Mapa>
  );
}
