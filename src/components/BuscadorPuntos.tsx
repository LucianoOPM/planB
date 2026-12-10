import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import Boton from "@components/Boton";
import Aviso from "@components/Aviso";
import { Campo } from "@components/Campo";
import Cargando from "@components/Cargando";
import Icono from "@components/Icono";
import NumeroParada from "@components/NumeroParada";
import type { Puntos } from "@hooks/usePuntos";
import { enlaceMapa } from "@lib/mapas";
import { filtrarPuntos, nombreMunicipio, type Punto, SUBCATEGORIAS, type Ubicacion } from "@lib/ubicacion";

// El mapa se descarga al pedirlo, no con el selector (PRODUCTO §2.7).
const MapaDePuntos = lazy(() => import("@components/MapaDePuntos"));

/** Más de esto no ayuda a elegir; se pide afinar la búsqueda. */
const VISIBLES = 30;
/** Con más resultados que esto el mapa dejaría de distinguir homónimos y sería un explorador del catálogo. */
const MAPA_HASTA = 8;

export const ROTULO = "text-xs font-bold tracking-wide text-secundario uppercase";

/** Encabeza la lista, donde se ve: con más de las que caben, avisa de que es una parte. */
export const rotuloResultados = (n: number) =>
  `Cerca de un punto · ${n > VISIBLES ? `mostrando ${VISIBLES} de ` : ""}${n} ${n === 1 ? "resultado" : "resultados"}`;

/** Con el mapa abierto, cada resultado lleva el número de su marcador y se puede ubicar en él. */
type ConMapa = { seleccion: string | null; ubicar: (ref: string) => void };

export function ResultadosPuntos({ coincidencias, onElegir, mapa: conMapa }: { coincidencias: Punto[]; onElegir: (u: Ubicacion) => void; mapa?: ConMapa }) {
  if (!coincidencias.length) return <p className="text-sm">Ningún punto se llama así. Prueba otro nombre o elige un municipio.</p>;
  const sobran = coincidencias.length - VISIBLES;
  return (
    <>
      <ul className="divide-y divide-linea">
        {coincidencias.slice(0, VISIBLES).map((p, i) => {
          const mapa = enlaceMapa(p.lat, p.lon);
          return (
            <li key={p.ref} className={`py-2 ${conMapa?.seleccion === p.ref ? "bg-seleccion" : ""}`}>
              <div className="flex gap-3">
                {conMapa && <NumeroParada i={i} className="mt-1 size-7" />}
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => onElegir({ tipo: "punto", ref: p.ref, nombre: p.nombre })} className="block min-h-11 w-full rounded-lg text-left wrap-anywhere">
                    <span className="block font-bold">{p.nombre}</span>
                    <span className="block text-sm text-secundario">
                      {SUBCATEGORIAS[p.subcategoria]} · {nombreMunicipio(p.municipio)}
                    </span>
                    <span className={`block text-sm ${p.direccion ? "font-semibold" : "text-secundario"}`}>{p.direccion ?? "Sin dirección registrada"}</span>
                  </button>
                  <div className="flex flex-wrap gap-x-4">
                    {conMapa && (
                      <Boton variante="enlace" aria-pressed={conMapa.seleccion === p.ref} onClick={() => conMapa.ubicar(p.ref)}>
                        <Icono nombre="mapa" className="size-4" />
                        Ver en el mapa
                        <span className="sr-only"> de {p.nombre}</span>
                      </Boton>
                    )}
                    {mapa && (
                      <a href={mapa} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-enlace">
                        <Icono nombre="externo" className="size-4" />
                        Ver en otro mapa
                        <span className="sr-only">
                          : {[p.nombre, p.direccion].filter(Boolean).join(", ")} (se abre en otra pestaña)
                        </span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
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
  const coincidencias = useMemo(() => (puntos.estado === "listos" && texto.trim() ? filtrarPuntos(puntos.puntos, texto) : null), [puntos, texto]);
  // El mapa solo ayuda a distinguir varios resultados; se pide con un botón y nunca se abre solo.
  const [conMapa, setConMapa] = useState(false);
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const visibles = useMemo(() => coincidencias?.slice(0, VISIBLES) ?? [], [coincidencias]);
  const hayMapa = visibles.length > 1 && visibles.length <= MAPA_HASTA;
  useEffect(() => setSeleccion(null), [coincidencias]);
  // El panel del selector sigue montado al cerrarse: el mapa no, para no dejar un contexto gráfico y teselas en segundo plano.
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = raiz.current?.closest("dialog");
    const cerrar = () => setConMapa(false);
    panel?.addEventListener("close", cerrar);
    return () => panel?.removeEventListener("close", cerrar);
  }, []);
  return (
    <div ref={raiz} className="flex w-full flex-col gap-2">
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
      {coincidencias && coincidencias.length > MAPA_HASTA && <p className="text-sm text-secundario">Con {MAPA_HASTA} resultados o menos puedes verlos en un mapa.</p>}
      {hayMapa && (
        <Boton variante="contorno" aria-expanded={conMapa} aria-controls={conMapa ? "mapa-de-puntos" : undefined} onClick={() => setConMapa((abierto) => !abierto)}>
          <Icono nombre="mapa" /> {conMapa ? "Ocultar mapa" : "Ver en el mapa"}
        </Boton>
      )}
      {hayMapa && conMapa && (
        <div id="mapa-de-puntos">
          <Suspense fallback={<Cargando>Cargando el mapa…</Cargando>}>
            <MapaDePuntos puntos={visibles} seleccion={seleccion} seleccionar={setSeleccion} onElegir={onElegir} />
          </Suspense>
        </div>
      )}
      {coincidencias && (
        <ResultadosPuntos coincidencias={coincidencias} onElegir={onElegir} mapa={hayMapa && conMapa ? { seleccion, ubicar: setSeleccion } : undefined} />
      )}
    </div>
  );
}
