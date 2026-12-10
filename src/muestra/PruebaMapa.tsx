// Prueba de concepto F6.6.1 (solo en desarrollo): MapLibre GL JS con estilos de OpenFreeMap y puntos reales del catálogo.
// No es el mapa definitivo del detalle ni del selector (F6.6.2).
import type { LngLatBoundsLike, Map as MapaLibre, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import Boton from "@components/Boton";
import { enlaceMapa } from "@lib/mapas";
import { agruparCoincidentes, type Aviso, cargarMapLibre, clasificarError, type DatosMapa, ESTILOS, type PuntoMapa, type Tema } from "./mapa";

const COLORES = ["bg-coral", "bg-amarillo", "bg-menta"];
const CONJUNTOS = { plan: "Plan (5 paradas)", coincidentes: "Coordenadas coincidentes", homonimos: "Homónimos" } as const;
type Conjunto = keyof typeof CONJUNTOS;
type Preferencia = "app" | Tema;

/** El tema de la aplicación: la elección manual (`data-tema`) o, sin ella, la del sistema. */
const temaDeLaApp = (): Tema => {
  const manual = document.documentElement.dataset.tema;
  return manual === "claro" || manual === "oscuro" ? manual : matchMedia("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro";
};

function marcador(grupo: PuntoMapa[], primero: number, conNumero: boolean, elegir: () => void) {
  const el = document.createElement("button");
  el.type = "button";
  const color = COLORES[primero % COLORES.length];
  el.className = `grid min-h-9 min-w-9 place-items-center rounded-full border-2 border-carbon px-1 text-xs font-bold text-carbon shadow-md ${conNumero ? color : "bg-crema"}`;
  el.textContent = conNumero ? grupo.map((_, i) => primero + i + 1).join("·") : grupo.length > 1 ? String(grupo.length) : "";
  el.setAttribute("aria-label", grupo.map((p, i) => `${conNumero ? `${primero + i + 1}. ` : ""}${p.nombre}`).join(" y "));
  el.addEventListener("click", elegir);
  return el;
}

export default function PruebaMapa({ datos }: { datos: DatosMapa }) {
  const [abierto, setAbierto] = useState(false);
  const [conjunto, setConjunto] = useState<Conjunto>("plan");
  const [preferencia, setPreferencia] = useState<Preferencia>("app");
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [lento, setLento] = useState<string>("");
  const [elegidos, setElegidos] = useState<PuntoMapa[]>([]);
  const contenedor = useRef<HTMLDivElement>(null);
  const [mapa, setMapa] = useState<MapaLibre | null>(null);

  const puntos = conjunto === "plan" ? datos.plan : conjunto === "coincidentes" ? datos.coincidentes : datos.homonimos;
  const numerados = conjunto === "plan";
  const tema: Tema = preferencia === "app" ? temaDeLaApp() : preferencia;

  // Ciclo de vida del mapa: se crea al abrir y se destruye al cerrar o desmontar, incluso si la importación aún no resolvió.
  useEffect(() => {
    if (!abierto) return;
    let cancelado = false;
    let creado: MapaLibre | undefined;
    const t0 = performance.now();
    setAviso(null);
    setLento("");
    (async () => {
      let lib: Awaited<ReturnType<typeof cargarMapLibre>>;
      try {
        lib = await cargarMapLibre();
      } catch {
        if (!cancelado) setAviso({ clase: "carga", texto: "No se pudo cargar el mapa." });
        return;
      }
      if (cancelado || !contenedor.current) return;
      let mapa: MapaLibre;
      try {
        mapa = new lib.Map({
          container: contenedor.current,
          style: ESTILOS[tema],
          center: [-97.86, 22.25],
          zoom: 11,
          maxZoom: 17,
          dragRotate: false,
          attributionControl: { compact: false },
          // Solo para la auditoría de privacidad y de red de F6.6.1: registra qué URL pide el mapa y de qué tipo.
          transformRequest: (url, tipo) => {
            ((window as unknown as { __peticiones?: unknown[] }).__peticiones ??= []).push({ url, tipo });
            return { url };
          },
        });
      } catch (e) {
        if (!cancelado) setAviso(clasificarError({ error: e as Error }));
        return;
      }
      mapa.touchZoomRotate.disableRotation();
      mapa.addControl(new lib.NavigationControl({ showCompass: false }), "top-right");
      mapa.on("error", (e) => {
        if (!cancelado) setAviso(clasificarError(e as never));
      });
      mapa.on("webglcontextlost", () => setAviso({ clase: "contexto", texto: "El mapa se detuvo; se reanuda solo." }));
      mapa.on("webglcontextrestored", () => setAviso(null));
      mapa.once("load", () => setLento(`Utilizable en ${Math.round(performance.now() - t0)} ms`));
      mapa.once("idle", () => setLento((s) => `${s} · inactivo en ${Math.round(performance.now() - t0)} ms`));
      creado = mapa;
      (window as unknown as { __mapaPoC?: MapaLibre }).__mapaPoC = mapa;
      setMapa(mapa);
    })();
    return () => {
      cancelado = true;
      creado?.remove();
      setMapa(null);
      delete (window as unknown as { __mapaPoC?: MapaLibre }).__mapaPoC;
    };
  }, [abierto]);

  // Cambio de tema: solo se cambia el estilo, el mapa y sus marcadores siguen.
  const urlEstilo = ESTILOS[tema];
  const aplicado = useRef("");
  useEffect(() => {
    if (!mapa) {
      aplicado.current = "";
      return;
    }
    if (aplicado.current && aplicado.current !== urlEstilo) mapa.setStyle(urlEstilo);
    aplicado.current = urlEstilo;
  }, [mapa, urlEstilo]);

  // El tema de la aplicación puede cambiar con el mapa abierto.
  const [, repintar] = useState(0);
  useEffect(() => {
    if (preferencia !== "app") return;
    const alCambiar = () => repintar((n) => n + 1);
    const observador = new MutationObserver(alCambiar);
    observador.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
    const sistema = matchMedia("(prefers-color-scheme: dark)");
    sistema.addEventListener("change", alCambiar);
    return () => {
      observador.disconnect();
      sistema.removeEventListener("change", alCambiar);
    };
  }, [preferencia]);

  // Marcadores: se rehacen al cambiar de conjunto y se ajusta la vista a todos.
  useEffect(() => {
    if (!mapa) return;
    let cancelado = false;
    const marcadores: Marker[] = [];
    cargarMapLibre().then((lib) => {
      if (cancelado) return;
      setElegidos([]);
      let n = 0;
      for (const grupo of agruparCoincidentes(puntos)) {
        const primero = n;
        n += grupo.length;
        marcadores.push(new lib.Marker({ element: marcador(grupo, primero, numerados, () => setElegidos(grupo)) }).setLngLat([grupo[0].lon, grupo[0].lat]).addTo(mapa));
      }
      if (puntos.length) {
        const caja = puntos.reduce((c, p) => c.extend([p.lon, p.lat]), new lib.LngLatBounds([puntos[0].lon, puntos[0].lat], [puntos[0].lon, puntos[0].lat]));
        mapa.fitBounds(caja, { padding: 56, maxZoom: 16, duration: 0 });
      }
    });
    return () => {
      cancelado = true;
      for (const m of marcadores) m.remove();
    };
  }, [mapa, conjunto, datos]);

  const ir = (id: string) => {
    const z = datos.zonas.find((x) => x.id === id);
    if (!mapa || !z) return;
    if ("caja" in z) mapa.fitBounds(z.caja as LngLatBoundsLike, { padding: 24, duration: 0 });
    else mapa.jumpTo({ center: z.centro, zoom: z.zoom });
  };

  return (
    <section aria-labelledby="t-mapa" className="grid max-w-3xl grid-cols-1 gap-3">
      <h2 id="t-mapa" className="text-subtitulo">Evaluación de mapa (F6.6.1)</h2>
      <p className="text-sm text-secundario">
        MapLibre GL JS + OpenFreeMap. Solo en desarrollo. Los puntos son reales (catálogo, solo lectura); no hay marcador del usuario.
      </p>
      <div className="flex flex-wrap gap-2">
        <Boton variante={abierto ? "contorno" : "principal"} onClick={() => setAbierto((a) => !a)} aria-expanded={abierto}>
          {abierto ? "Cerrar mapa" : "Ver mapa"}
        </Boton>
        {(Object.keys(CONJUNTOS) as Conjunto[]).map((c) => (
          <Boton key={c} variante="contorno" aria-pressed={conjunto === c} className={conjunto === c ? "bg-seleccion" : ""} onClick={() => setConjunto(c)}>
            {CONJUNTOS[c]} ({(c === "plan" ? datos.plan : c === "coincidentes" ? datos.coincidentes : datos.homonimos).length})
          </Boton>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Estilo del mapa">
        {([["app", "Tema de la app"], ["claro", "Claro (Liberty)"], ["oscuro", "Oscuro (Dark)"]] as const).map(([v, t]) => (
          <Boton key={v} variante="contorno" aria-pressed={preferencia === v} className={preferencia === v ? "bg-seleccion" : ""} onClick={() => setPreferencia(v)}>
            {t}
          </Boton>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Ir a">
        {datos.zonas.map((z) => (
          <Boton key={z.id} variante="enlace" disabled={!abierto} onClick={() => ir(z.id)}>
            {z.etiqueta}
          </Boton>
        ))}
      </div>
      {abierto && (
        <>
          <div
            ref={contenedor}
            role="region"
            aria-label="Mapa"
            className="h-[28rem] w-full overflow-hidden rounded-xl border-2 border-borde bg-linea max-md:h-[22rem]"
          />
          {aviso && <p role="status" className="rounded-xl border-2 border-borde p-3 text-sm" data-aviso={aviso.clase}>{aviso.texto} El resto de la pantalla sigue disponible.</p>}
          <p className="text-sm text-secundario" data-medida>{lento}</p>
        </>
      )}
      <div aria-live="polite" className="grid gap-2">
        {elegidos.map((p) => (
          <div key={p.ref} className="rounded-xl border-2 border-borde p-3 text-sm">
            <p className="font-bold">{p.nombre}</p>
            <p className="text-secundario">{p.subcategoria} · municipio {p.municipio}{p.direccion ? ` · ${p.direccion}` : ""}</p>
            <p className="text-secundario">{p.lat}, {p.lon} · <code>{p.ref}</code></p>
            <a className="inline-flex min-h-11 items-center text-enlace underline" target="_blank" rel="noopener noreferrer" href={enlaceMapa(p.lat, p.lon) ?? "#"}>
              Abrir en mapas
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
