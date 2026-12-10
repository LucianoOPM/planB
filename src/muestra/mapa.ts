// Prueba de concepto F6.6.1 (solo en desarrollo, `/muestra`): carga bajo demanda de MapLibre GL JS y datos para el mapa.
// No es la implementación definitiva (F6.6.2): sin contratos, sin proveedor intercambiable.

/** Estilos de OpenFreeMap, sin clave. Todo lo demás (teselas, sprites, fuentes) lo declara el estilo en el mismo dominio. */
export const ESTILOS = {
  claro: "https://tiles.openfreemap.org/styles/liberty",
  oscuro: "https://tiles.openfreemap.org/styles/dark",
} as const;
export type Tema = keyof typeof ESTILOS;

export type PuntoMapa = {
  ref: string; nombre: string; subcategoria: string; municipio: string; lat: number; lon: number; direccion: string | null;
};
export type Zona = { id: string; etiqueta: string } & ({ caja: [number, number, number, number] } | { centro: [number, number]; zoom: number });
export type DatosMapa = {
  /** Los 5 primeros: un plan de ejemplo con puntos reales. */
  plan: PuntoMapa[];
  coincidentes: PuntoMapa[];
  homonimos: PuntoMapa[];
  zonas: Zona[];
};

/**
 * La hoja de estilos se añade a mano: un `import("….css")` dinámico lo eleva Astro a la página y se descargaría sin abrir
 * el mapa (medido en producción); con `?url` solo se conoce su dirección.
 */
const hojaDeEstilos = (href: string) =>
  new Promise<void>((ok, mal) => {
    const enlace = Object.assign(document.createElement("link"), { rel: "stylesheet", href, onload: () => ok(), onerror: () => mal(new Error("css")) });
    document.head.append(enlace);
  });

let carga: Promise<typeof import("maplibre-gl")> | undefined;
/** Biblioteca, hoja de estilos y worker: una sola descarga, solo al llamar. Si falla, la siguiente llamada reintenta. */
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

/** Puntos con exactamente las mismas coordenadas, agrupados; los demás quedan solos. El orden de aparición se conserva. */
export function agruparCoincidentes<T extends { lat: number; lon: number }>(puntos: T[]): T[][] {
  return [...Map.groupBy(puntos, (p) => `${p.lat},${p.lon}`).values()];
}

export type Aviso = { clase: "sin_webgl" | "carga" | "estilo" | "teselas" | "contexto"; texto: string };

/** Clasifica un error del mapa por sus propiedades, sin depender de `instanceof` (la clase vive en el módulo cargado). */
export function clasificarError(e: { error?: Error & { name?: string }; sourceId?: string; tile?: unknown }): Aviso {
  if (e.error?.name === "GPUInitializationError") return { clase: "sin_webgl", texto: "Este dispositivo no puede mostrar el mapa." };
  if (e.tile || e.sourceId) return { clase: "teselas", texto: "Parte del mapa no se pudo cargar." };
  return { clase: "estilo", texto: "No se pudo cargar el mapa." };
}

