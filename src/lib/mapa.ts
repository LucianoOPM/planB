// Mapa interactivo: carga diferida de MapLibre GL JS y funciones puras (ARQUITECTURA §5.4). Sin React. Nada de esto
// toca la red hasta que se llama a `cargarMapLibre`, y eso solo ocurre cuando el usuario pide abrir un mapa.

/** Por qué no hay mapa. WebGL2 es un requisito del mapa interactivo, no de Plan B. */
export type FalloMapa = "sin_webgl" | "descarga" | "inicio" | "conexion" | "estilo" | "teselas";

export const FALLOS: Record<FalloMapa, { titulo: string; detalle: string; reintentar: boolean }> = {
  sin_webgl: { titulo: "Este navegador no puede mostrar el mapa.", detalle: "Necesita WebGL 2. El resto de Plan B funciona igual.", reintentar: false },
  descarga: { titulo: "No se pudo descargar el mapa.", detalle: "Revisa tu conexión e inténtalo de nuevo.", reintentar: true },
  inicio: { titulo: "El mapa no pudo iniciarse.", detalle: "Puedes intentarlo de nuevo.", reintentar: true },
  conexion: { titulo: "Sin conexión.", detalle: "El mapa necesita internet; vuelve a intentarlo cuando la recuperes.", reintentar: true },
  teselas: { titulo: "El mapa base no se pudo cargar.", detalle: "Puedes intentarlo de nuevo en un rato.", reintentar: true },
  estilo: { titulo: "El mapa no está disponible por ahora.", detalle: "Puedes intentarlo de nuevo en un rato.", reintentar: true },
};

/**
 * La hoja de estilos se añade a mano: un `import("….css")` dinámico lo eleva Astro a la página y se descargaría sin abrir
 * el mapa (medido en F6.6.1); con `?url` solo se conoce su dirección.
 */
const hojaDeEstilos = (href: string) =>
  new Promise<void>((ok, mal) => {
    if (document.querySelector(`link[href="${CSS.escape(href)}"]`)) return ok();
    const enlace = Object.assign(document.createElement("link"), { rel: "stylesheet", href, onload: () => ok(), onerror: () => mal(new Error("css")) });
    document.head.append(enlace);
  });

let carga: Promise<typeof import("maplibre-gl")> | undefined;
/** Biblioteca, hoja de estilos y worker, una sola vez. Si falla, la siguiente llamada vuelve a intentarlo. */
export function cargarMapLibre() {
  return (carga ??= (async () => {
    const [lib, trabajador, hoja] = await Promise.all([
      import("maplibre-gl"),
      import("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url"),
      import("maplibre-gl/dist/maplibre-gl.css?url"),
    ]);
    await hojaDeEstilos(hoja.default);
    lib.setWorkerUrl(trabajador.default);
    return lib;
  })().catch((e) => {
    carga = undefined;
    throw e;
  }));
}

/**
 * Sin cabecera `Referer` (el proveedor no la necesita): el mapa no revela desde qué página se pidió. Es la única
 * transformación de las solicitudes; la IP y el área vista (teselas z/x/y) sí llegan al proveedor.
 */
export const solicitud = (url: string) => ({ url, referrerPolicy: "no-referrer" as const });

/** Puntos con exactamente las mismas coordenadas, agrupados (no se desplazan); el orden de aparición se conserva. */
export function agruparCoincidentes<T extends { lat: number; lon: number }>(puntos: T[]): T[][] {
  const grupos = new Map<string, T[]>();
  for (const p of puntos) {
    const clave = `${p.lat},${p.lon}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), p]);
  }
  return [...grupos.values()];
}

/**
 * Qué hacer con un error del mapa. Antes de que cargue, cualquier error que no sea de una tesela suelta lo deja sin base
 * (estilo, TileJSON, WebGL); después, y los de teselas siempre, solo lo degradan.
 */
export function gravedad(e: { error?: { name?: string }; tile?: unknown }, cargado: boolean): "total" | "parcial" {
  if (e.error?.name === "GPUInitializationError") return "total";
  return cargado || e.tile ? "parcial" : "total";
}

/** El motivo de un fallo total del mapa base. */
export const motivoDeFallo = (e: { error?: { name?: string } }, enLinea: boolean): FalloMapa =>
  e.error?.name === "GPUInitializationError" ? "sin_webgl" : enLinea ? "estilo" : "conexion";
