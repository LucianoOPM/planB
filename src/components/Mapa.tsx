// El mapa interactivo (PRODUCTO §2.7, ARQUITECTURA §5.4): MapLibre GL JS con teselas de OpenFreeMap, cargado solo al montarse,
// y solo se monta cuando el usuario lo pide. Quien lo use pone los puntos y la selección; el mapa nunca trae datos de la red
// salvo el mapa base. Un fallo del mapa no afecta a la página: aquí queda el aviso y, si procede, un reintento manual.
import type { Map as MapaLibre, Marker } from "maplibre-gl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import Aviso from "@components/Aviso";
import Boton from "@components/Boton";
import Cargando from "@components/Cargando";
import { ENCUADRE, ESTILO_DEL_MAPA, TEXTOS_DEL_MAPA, ZOOM_MAXIMO } from "@config/mapa";
import { agruparCoincidentes, cargarMapLibre, FALLOS, type FalloMapa, gravedad, motivoDeFallo, solicitud } from "@lib/mapa";

export type PuntoMapa = {
  clave: string;
  lat: number;
  lon: number;
  /** Lo que dice el marcador: el número de la parada o del resultado. */
  rotulo: string;
  /** Lo que lee el lector de pantalla: «Parada 1: Plaza de Armas». */
  descripcion: string;
  /** 0, 1 o 2: coral, amarillo o menta. */
  tono: number;
};

const TONOS = ["bg-coral", "bg-amarillo", "bg-menta"];
/** Pasado este tiempo sin mapa se avisa de que tarda, sin reintentar solo. */
const LENTO_MS = 8000;

// Sin `scale` ni `translate` en el elemento: se componen con el `transform` con que MapLibre lo coloca y lo desplazan.
function marcador(grupo: PuntoMapa[], elegir: () => void) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = `grid min-h-9 min-w-9 place-items-center rounded-full border-2 border-carbon px-1 text-xs font-bold text-carbon shadow-md aria-pressed:ring-4 aria-pressed:ring-carbon aria-pressed:ring-offset-2 aria-pressed:ring-offset-crema ${TONOS[grupo[0]!.tono % TONOS.length]}`;
  el.textContent = grupo.map((p) => p.rotulo).join("·");
  el.setAttribute("aria-label", grupo.map((p) => p.descripcion).join("; "));
  el.setAttribute("aria-pressed", "false");
  el.addEventListener("click", elegir);
  return el;
}

type Props = {
  /** Nombra el mapa para quien lo explora con lector de pantalla. */
  nombre: string;
  puntos: PuntoMapa[];
  seleccion: string | null;
  elegir: (clave: string) => void;
  /** Alto del mapa; el ancho es el de su contenedor. */
  className?: string;
  /** El panel del punto seleccionado, bajo el mapa. */
  children?: ReactNode;
};

export default function Mapa({ nombre, puntos, seleccion, elegir, className = "h-96", children }: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const [mapa, setMapa] = useState<MapaLibre | null>(null);
  const [fallo, setFallo] = useState<FalloMapa | null>(null);
  const [parcial, setParcial] = useState(false);
  const [lento, setLento] = useState(false);
  const [perdido, setPerdido] = useState(false);
  const [intento, setIntento] = useState(0);
  const marcadores = useRef(new Map<string, HTMLElement>());
  // Lo último que pidió quien nos usa, sin rehacer el mapa cuando solo cambia la función.
  const alElegir = useRef(elegir);
  alElegir.current = elegir;
  // Los marcadores se crean cuando la biblioteca ya está lista, a veces después de que cambie la selección.
  const seleccionActual = useRef(seleccion);
  seleccionActual.current = seleccion;

  // Ciclo de vida: se crea al montarse y se destruye al desmontarse, incluso si la biblioteca aún se descarga.
  useEffect(() => {
    let cancelado = false;
    let creado: MapaLibre | undefined;
    setFallo(null);
    setParcial(false);
    setLento(false);
    setPerdido(false);
    let aviso: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      let lib: Awaited<ReturnType<typeof cargarMapLibre>>;
      try {
        lib = await cargarMapLibre();
      } catch {
        if (!cancelado) setFallo("descarga");
        return;
      }
      if (cancelado || !contenedor.current) return;
      const caer = (motivo: FalloMapa) => {
        clearTimeout(aviso);
        if (cancelado) return;
        creado?.remove();
        creado = undefined;
        setMapa(null);
        setFallo(motivo);
      };
      try {
        creado = new lib.Map({
          container: contenedor.current,
          style: ESTILO_DEL_MAPA,
          center: [-97.86, 22.25],
          zoom: 10,
          maxZoom: ZOOM_MAXIMO,
          dragRotate: false,
          cooperativeGestures: true,
          attributionControl: { compact: false },
          locale: { ...TEXTOS_DEL_MAPA, "Map.Title": nombre },
          transformRequest: solicitud,
        });
      } catch (e) {
        caer(motivoDeFallo({ error: e as Error }, true) === "sin_webgl" ? "sin_webgl" : "inicio");
        return;
      }
      const m = creado;
      m.touchZoomRotate.disableRotation();
      m.addControl(new lib.NavigationControl({ showCompass: false }), "top-right");
      let cargado = false;
      // Teselas que fallaron y que llegaron desde el último reposo del mapa, y si alguna llegó alguna vez.
      let falladas = 0;
      let llegadas = 0;
      let conBase = false;
      m.on("error", (e) => {
        if (cancelado) return;
        // Una tesela suelta o un error tras cargar degrada el mapa; sin estilo, o sin WebGL2, no hay mapa.
        if (gravedad(e as never, cargado) === "total") return caer(motivoDeFallo(e as never, navigator.onLine));
        falladas++;
      });
      m.on("sourcedata", (e) => {
        if (e.tile?.state === "loaded") llegadas++;
      });
      // Reposo: sin una sola tesela desde que se abrió no hay mapa base (los marcadores flotarían sobre un recuadro vacío);
      // con alguna caída después, el mapa sigue y solo se avisa. El navegador restaura solo un contexto perdido.
      m.on("idle", () => {
        if (cancelado) return;
        conBase ||= llegadas > 0;
        if (falladas && !conBase) return caer("teselas");
        if (falladas) setParcial(true);
        else if (llegadas) setParcial(false);
        falladas = llegadas = 0;
      });
      m.on("webglcontextlost", () => setPerdido(true));
      m.on("webglcontextrestored", () => setPerdido(false));
      // Pasado el plazo sin mapa solo se avisa de que tarda: sin reintentos automáticos.
      aviso = setTimeout(() => setLento(true), LENTO_MS);
      m.once("load", () => {
        cargado = true;
        clearTimeout(aviso);
        setLento(false);
        setMapa(m);
      });
    })();
    return () => {
      cancelado = true;
      clearTimeout(aviso);
      creado?.remove();
      setMapa(null);
    };
    // `nombre` no cambia con el mapa abierto.
  }, [intento]);

  // Marcadores: solo con el mapa base cargado, así nunca flotan sobre un recuadro vacío. Se encuadran todos con margen.
  useEffect(() => {
    if (!mapa) return;
    const puestos: Marker[] = [];
    let cancelado = false;
    cargarMapLibre().then((lib) => {
      if (cancelado) return;
      for (const grupo of agruparCoincidentes(puntos)) {
        const el = marcador(grupo, () => alElegir.current(grupo[0]!.clave));
        for (const p of grupo) marcadores.current.set(p.clave, el);
        puestos.push(new lib.Marker({ element: el }).setLngLat([grupo[0]!.lon, grupo[0]!.lat]).addTo(mapa));
      }
      if (seleccionActual.current) marcadores.current.get(seleccionActual.current)?.setAttribute("aria-pressed", "true");
      if (puntos.length) {
        const caja = puntos.reduce((c, p) => c.extend([p.lon, p.lat]), new lib.LngLatBounds([puntos[0]!.lon, puntos[0]!.lat], [puntos[0]!.lon, puntos[0]!.lat]));
        mapa.fitBounds(caja, { padding: ENCUADRE.margen, maxZoom: ENCUADRE.zoomMaximo, duration: 0 });
      }
    });
    return () => {
      cancelado = true;
      for (const m of puestos) m.remove();
      marcadores.current.clear();
    };
  }, [mapa, puntos]);

  // La selección destaca el marcador y, si queda fuera de la vista, lo trae.
  useEffect(() => {
    for (const el of new Set(marcadores.current.values())) el.setAttribute("aria-pressed", "false");
    const punto = puntos.find((p) => p.clave === seleccion);
    if (!mapa || !punto) return;
    marcadores.current.get(punto.clave)?.setAttribute("aria-pressed", "true");
    if (!mapa.getBounds().contains([punto.lon, punto.lat])) {
      mapa.easeTo({ center: [punto.lon, punto.lat], duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 300 });
    }
  }, [mapa, puntos, seleccion]);

  return (
    <div className="flex flex-col gap-3">
      <div className={`relative overflow-hidden rounded-2xl border-2 border-borde bg-linea ${className}`}>
        {/* Siempre en el árbol: MapLibre necesita su contenedor; con un fallo se oculta y el aviso ocupa su lugar. */}
        <div ref={contenedor} className={`size-full ${fallo ? "invisible" : ""}`} />
        {!mapa && !fallo && (
          <div className="absolute inset-0 grid place-content-center gap-2 text-center">
            <Cargando>Cargando el mapa…</Cargando>
            {lento && <p className="px-5 text-sm text-secundario">Está tardando más de lo normal. Puedes seguir con el itinerario mientras tanto.</p>}
          </div>
        )}
        {fallo && (
          <div className="absolute inset-0 grid place-content-center p-5">
            <Aviso titulo={FALLOS[fallo].titulo}>
              <p className="text-sm">{FALLOS[fallo].detalle}</p>
              {FALLOS[fallo].reintentar && (
                <Boton variante="contorno" onClick={() => setIntento((n) => n + 1)}>
                  Intentar de nuevo
                </Boton>
              )}
            </Aviso>
          </div>
        )}
      </div>
      {perdido && !fallo && (
        <div role="status" className="flex flex-col items-start gap-2 text-sm">
          <p>El mapa se detuvo y se reanuda solo. Si no vuelve, puedes reiniciarlo.</p>
          <Boton variante="contorno" onClick={() => setIntento((n) => n + 1)}>
            Reiniciar el mapa
          </Boton>
        </div>
      )}
      {parcial && !fallo && (
        <p role="status" className="text-sm text-secundario">
          Algunas partes del mapa no se cargaron. Los lugares y el itinerario siguen completos.
        </p>
      )}
      {!fallo && children}
    </div>
  );
}
