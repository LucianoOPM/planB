// Servicio: lógica de negocio. Recibe el repositorio por el constructor y se apoya en las funciones puras de dominio/.
import { PLANTILLAS } from "@config/plantillas";
import { referenciasUsables } from "@config/referencias-economicas";
import { cobertura, municipioCubierto } from "./dominio/cobertura";
import { crearContexto, type Origen, type Solicitud } from "./dominio/experiencia";
import { generarTanda, type Tanda } from "./dominio/generar";
import { SUBCATEGORIAS_DE_REFERENCIA, unificarPuntos, type PuntoReferencia } from "./dominio/referencias";
import type { CatalogoRepositorio } from "./repositorio";

export class CatalogoServicio {
  constructor(private readonly repositorio: Pick<CatalogoRepositorio, "cargarPuntos">) {}

  /** Lista acotada de puntos de referencia para elegir como origen. */
  async puntosReferencia(): Promise<PuntoReferencia[]> {
    return unificarPuntos(await this.repositorio.cargarPuntos(SUBCATEGORIAS_DE_REFERENCIA));
  }
}

export type PeticionPlanes = Omit<Solicitud, "cuando"> & {
  /** `propuesta`: fecha futura sin hora; cada plantilla pone la suya. */
  cuando: { modo: "hoy_ahora" } | { modo: "indicada"; fecha: string; minuto: number } | { modo: "propuesta"; fecha: string };
  intereses?: string[];
  semilla?: string;
};

export type Generacion = { tipo: "fuera_de_cobertura" } | ({ tipo: "tanda"; semilla: string } & Tanda);

/** Preselección de la consulta. Con 111 km por grado (algo menos que el real) la caja contiene todo el radio. */
function zonaDe(origen: Origen) {
  if (origen.tipo === "municipio") return { municipio: origen.codigo };
  const { lat, lon, radioKm } = origen;
  const dLat = radioKm / 111;
  const dLon = dLat / Math.cos((lat * Math.PI) / 180);
  return { caja: { sur: lat - dLat, norte: lat + dLat, oeste: lon - dLon, este: lon + dLon } };
}

export class PlanServicio {
  constructor(
    private readonly repositorio: Pick<CatalogoRepositorio, "cargarCandidatos" | "cargarIntereses">,
    private readonly referencias = referenciasUsables("produccion"),
  ) {}

  /** `ahora` es el reloj del servidor. Un fallo del repositorio se propaga: no es una tanda sin resultados. */
  async generar(peticion: PeticionPlanes, ahora: Date): Promise<Generacion> {
    const { cuando, intereses = [], semilla = crypto.randomUUID() } = peticion;
    // En `propuesta` el minuto es un relleno: `generarTanda` pone el de cada plantilla.
    const contexto = crearContexto(
      { ...peticion, cuando: cuando.modo === "propuesta" ? { ...cuando, minuto: 0 } : cuando }, ahora, this.referencias,
    );
    const { origen } = contexto;
    const cubierto = origen.tipo === "municipio" ? municipioCubierto(origen.codigo) : cobertura(origen) !== null;
    if (!cubierto) return { tipo: "fuera_de_cobertura" };

    const ranuras = PLANTILLAS.flatMap((x) => x.ranuras);
    const lugares = await this.repositorio.cargarCandidatos({
      subcategorias: [...new Set(ranuras.flatMap((r) => r.subcategorias))],
      contextuales: [...new Set(ranuras.flatMap((r) => r.contextuales ?? []))],
      ...zonaDe(origen),
    });
    const porSubcategoria = intereses.length ? await this.repositorio.cargarIntereses() : new Map<string, string[]>();
    const afines = new Set([...porSubcategoria].filter(([, suyos]) => suyos.some((i) => intereses.includes(i))).map(([s]) => s));
    return { tipo: "tanda", semilla, ...generarTanda({ plantillas: PLANTILLAS, lugares, contexto, afines, semilla }) };
  }
}
