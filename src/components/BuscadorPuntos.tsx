import { useState } from "react";
import Boton from "@components/Boton";
import Aviso from "@components/Aviso";
import { Campo } from "@components/Campo";
import Cargando from "@components/Cargando";
import Icono from "@components/Icono";
import type { Puntos } from "@hooks/usePuntos";
import { enlaceMapa } from "@lib/mapas";
import { filtrarPuntos, nombreMunicipio, type Punto, SUBCATEGORIAS, type Ubicacion } from "@lib/ubicacion";

/** Más de esto no ayuda a elegir; se pide afinar la búsqueda. */
const VISIBLES = 30;

export const ROTULO = "text-xs font-bold tracking-wide text-secundario uppercase";

/** Encabeza la lista, donde se ve: con más de las que caben, avisa de que es una parte. */
export const rotuloResultados = (n: number) =>
  `Cerca de un punto · ${n > VISIBLES ? `mostrando ${VISIBLES} de ` : ""}${n} ${n === 1 ? "resultado" : "resultados"}`;

export function ResultadosPuntos({ coincidencias, onElegir }: { coincidencias: Punto[]; onElegir: (u: Ubicacion) => void }) {
  if (!coincidencias.length) return <p className="text-sm">Ningún punto se llama así. Prueba otro nombre o elige un municipio.</p>;
  const sobran = coincidencias.length - VISIBLES;
  return (
    <>
      <ul className="divide-y divide-linea">
        {coincidencias.slice(0, VISIBLES).map((p) => {
          const mapa = enlaceMapa(p.lat, p.lon);
          return (
            <li key={p.ref} className="py-2">
              <button type="button" onClick={() => onElegir({ tipo: "punto", ref: p.ref, nombre: p.nombre })} className="block min-h-11 w-full rounded-lg text-left wrap-anywhere">
                <span className="block font-bold">{p.nombre}</span>
                <span className="block text-sm text-secundario">
                  {SUBCATEGORIAS[p.subcategoria]} · {nombreMunicipio(p.municipio)}
                </span>
                <span className={`block text-sm ${p.direccion ? "font-semibold" : "text-secundario"}`}>{p.direccion ?? "Sin dirección registrada"}</span>
              </button>
              {mapa && (
                <a href={mapa} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-enlace">
                  <Icono nombre="externo" className="size-4" />
                  Ver en otro mapa
                  <span className="sr-only">
                    : {[p.nombre, p.direccion].filter(Boolean).join(", ")} (se abre en otra pestaña)
                  </span>
                </a>
              )}
            </li>
          );
        })}
      </ul>
      {sobran > 0 && <p className="text-sm text-secundario">Hay {sobran} más. Escribe algo más preciso.</p>}
    </>
  );
}

export default function BuscadorPuntos({ puntos, cargar, onElegir }: { puntos: Puntos; cargar: () => void; onElegir: (u: Ubicacion) => void }) {
  const [texto, setTexto] = useState("");
  const coincidencias = puntos.estado === "listos" && texto.trim() ? filtrarPuntos(puntos.puntos, texto) : null;
  return (
    <div className="flex w-full flex-col gap-2">
      <Campo
        etiqueta="Busca un punto de referencia"
        etiquetaOculta
        icono="pin"
        type="search"
        placeholder="Plaza, parque, museo…"
        autoComplete="off"
        enterKeyHint="search"
        value={texto}
        onFocus={cargar}
        onChange={(e) => {
          cargar();
          setTexto(e.target.value);
        }}
      />
      {puntos.estado === "cargando" && <Cargando>Cargando los puntos…</Cargando>}
      {puntos.estado === "fallo" && (
        <Aviso titulo="No pudimos cargar los puntos.">
          <Boton variante="contorno" onClick={cargar}>
            Intentar de nuevo
          </Boton>
        </Aviso>
      )}
      <p role="status" className={ROTULO}>
        {coincidencias && rotuloResultados(coincidencias.length)}
      </p>
      {coincidencias && <ResultadosPuntos coincidencias={coincidencias} onElegir={onElegir} />}
    </div>
  );
}
