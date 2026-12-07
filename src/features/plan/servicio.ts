// Servicio: lógica de negocio. Recibe el repositorio por el constructor y se apoya en las funciones puras de dominio/.
import { VISITA_CULTURAL } from "@config/plantillas";
import { referenciasUsables } from "@config/referencias-economicas";
import { cobertura, municipioCubierto } from "./dominio/cobertura";
import { crearContexto, type Origen, type Solicitud } from "./dominio/experiencia";
import { generarPlan, type PlanGenerado } from "./dominio/generar";
import { SUBCATEGORIAS_DE_REFERENCIA, unificarPuntos, type PuntoReferencia } from "./dominio/referencias";
import type { CatalogoRepositorio } from "./repositorio";

export class CatalogoServicio {
  constructor(private readonly repositorio: Pick<CatalogoRepositorio, "cargarPuntos">) {}

  /** Lista acotada de puntos de referencia para elegir como origen. */
  async puntosReferencia(): Promise<PuntoReferencia[]> {
    return unificarPuntos(await this.repositorio.cargarPuntos(SUBCATEGORIAS_DE_REFERENCIA));
  }
}

export type Generacion = { tipo: "fuera_de_cobertura" } | { tipo: "tanda"; planes: PlanGenerado[] };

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
    private readonly repositorio: Pick<CatalogoRepositorio, "cargarCandidatos">,
    private readonly referencias = referenciasUsables("produccion"),
  ) {}

  /** `ahora` es el reloj del servidor. Un fallo del repositorio se propaga: no es una tanda sin resultados. */
  async generar(solicitud: Solicitud, ahora: Date): Promise<Generacion> {
    const contexto = crearContexto(solicitud, ahora, this.referencias);
    const { origen } = contexto;
    const cubierto = origen.tipo === "municipio" ? municipioCubierto(origen.codigo) : cobertura(origen) !== null;
    if (!cubierto) return { tipo: "fuera_de_cobertura" };

    const { ranuras } = VISITA_CULTURAL;
    const lugares = await this.repositorio.cargarCandidatos({
      subcategorias: ranuras.flatMap((r) => r.subcategorias),
      contextuales: ranuras.flatMap((r) => r.contextuales ?? []),
      ...zonaDe(origen),
    });
    const plan = generarPlan(VISITA_CULTURAL, lugares, contexto);
    return { tipo: "tanda", planes: plan ? [plan] : [] };
  }
}
