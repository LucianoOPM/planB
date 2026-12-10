// La ubicación en el cliente (PRODUCTO §2.1), sin React. Las coordenadas del usuario solo viven en memoria: aquí no se
// guardan, registran ni envían; viajan en la solicitud de planes y nada más.
import type { RespuestaPuntosReferencia } from "@contratos/puntos-referencia";
import { cobertura, MUNICIPIOS } from "@plan/dominio/cobertura";

export type Ubicacion =
  | { tipo: "gps"; lat: number; lon: number; municipio: string }
  | { tipo: "punto"; ref: string; nombre: string }
  | { tipo: "municipio"; codigo: string };

export type FalloDeUbicacion = "denegado" | "no_disponible" | "fuera";
export type Punto = RespuestaPuntosReferencia["puntos"][number];

export const nombreMunicipio = (codigo: string) => MUNICIPIOS.find((m) => m.codigo === codigo)?.nombre ?? "";

export function rotuloDe(u: Ubicacion | null) {
  if (!u) return { rotulo: "Sin ubicación", nombre: "Elegir", icono: "pin" } as const;
  if (u.tipo === "gps") return { rotulo: "Tu ubicación", nombre: nombreMunicipio(u.municipio), icono: "mira" } as const;
  if (u.tipo === "punto") return { rotulo: "Cerca de", nombre: u.nombre, icono: "pin" } as const;
  return { rotulo: "En todo el municipio", nombre: nombreMunicipio(u.codigo), icono: "municipio" } as const;
}

/** Sin pedir nada al usuario. Donde no se puede consultar, se trata como «por preguntar». */
export async function permisoDeUbicacion(permisos: Pick<Permissions, "query"> | undefined): Promise<PermissionState> {
  try {
    return (await permisos?.query({ name: "geolocation" }))?.state ?? "prompt";
  } catch {
    return "prompt";
  }
}

/** Una sola lectura, con la precisión normal: nunca `watchPosition`. */
export function obtenerUbicacion(
  geo: Pick<Geolocation, "getCurrentPosition"> | undefined,
): Promise<{ ubicacion: Extract<Ubicacion, { tipo: "gps" }> } | { fallo: FalloDeUbicacion }> {
  return new Promise((resolver) => {
    if (!geo) return resolver({ fallo: "no_disponible" });
    geo.getCurrentPosition(
      ({ coords: { latitude: lat, longitude: lon } }) => {
        const dentro = cobertura({ lat, lon });
        resolver(dentro ? { ubicacion: { tipo: "gps", lat, lon, municipio: dentro.municipio } } : { fallo: "fuera" });
      },
      ({ code }) => resolver({ fallo: code === 1 ? "denegado" : "no_disponible" }),
      { timeout: 10_000 },
    );
  });
}

/** `intento`: en qué va el permiso o el GPS; `null` cuando no hay nada que contar. */
export type EstadoUbicacion = { ubicacion: Ubicacion | null; intento: "consultando" | "pedir" | "obteniendo" | FalloDeUbicacion | null };

type Opciones = {
  permisos: () => Pick<Permissions, "query"> | undefined;
  geo: () => Pick<Geolocation, "getCurrentPosition"> | undefined;
  alCambiar: (estado: EstadoUbicacion) => void;
};

export function crearUbicador({ permisos, geo, alCambiar }: Opciones) {
  let estado: EstadoUbicacion = { ubicacion: null, intento: "consultando" };
  /** Sube con cada decisión: lo que responda una anterior ya no cuenta. */
  let turno = 0;
  const poner = (siguiente: EstadoUbicacion) => alCambiar((estado = siguiente));

  /** `true` si la ubicación pasó a ser la del GPS. Si falla, la que había se conserva. */
  async function usarGps() {
    const mio = ++turno;
    poner({ ...estado, intento: "obteniendo" });
    const r = await obtenerUbicacion(geo());
    if (mio !== turno) return false;
    poner("ubicacion" in r ? { ubicacion: r.ubicacion, intento: null } : { ...estado, intento: r.fallo });
    return "ubicacion" in r;
  }

  return {
    estado: () => estado,
    usarGps,
    async iniciar() {
      const mio = turno;
      const permiso = await permisoDeUbicacion(permisos());
      if (mio !== turno) return;
      if (permiso === "granted") await usarGps();
      else poner({ ...estado, intento: permiso === "denied" ? "denegado" : "pedir" });
    },
    elegir(ubicacion: Ubicacion) {
      turno++;
      poner({ ubicacion, intento: null });
    },
  };
}

export const SUBCATEGORIAS: Record<string, string> = {
  parque: "Parque", plaza: "Plaza", playa: "Playa", malecon: "Malecón", area_natural: "Área natural", marina_muelle: "Marina o muelle",
  monumento: "Monumento", sitio_historico: "Sitio histórico", zona_arqueologica: "Zona arqueológica", templo: "Templo",
  museo: "Museo", galeria: "Galería", centro_cultural: "Centro cultural", teatro: "Teatro", auditorio: "Auditorio",
  biblioteca: "Biblioteca", centro_comercial: "Centro comercial", mercado: "Mercado",
  // Las que no sirven de punto de referencia, pero sí aparecen en un plan.
  restaurante: "Restaurante", mariscos: "Mariscos", tacos_antojitos: "Tacos y antojitos", comida_rapida: "Comida rápida",
  cafeteria_neveria: "Cafetería o nevería", heladeria: "Heladería", bar: "Bar", antro: "Antro", cine: "Cine", billar: "Billar",
  boliche: "Boliche", parque_diversiones: "Parque de diversiones", zoologico: "Zoológico", arcade: "Juegos de arcade",
};

/** Palabras sin acentos, mayúsculas ni signos, separadas por un espacio. */
const palabras = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Cada palabra buscada debe estar en el nombre, el tipo o el municipio. Primero, los nombres que empiezan así. */
export function filtrarPuntos(puntos: Punto[], texto: string): Punto[] {
  const buscado = palabras(texto);
  if (!buscado) return [];
  const empiezan: Punto[] = [];
  const resto: Punto[] = [];
  for (const p of puntos) {
    const nombre = palabras(p.nombre);
    const donde = `${nombre} ${palabras(`${SUBCATEGORIAS[p.subcategoria] ?? ""} ${nombreMunicipio(p.municipio)}`)}`;
    if (buscado.split(" ").every((palabra) => donde.includes(palabra))) (nombre.startsWith(buscado) ? empiezan : resto).push(p);
  }
  return [...empiezan, ...resto];
}
