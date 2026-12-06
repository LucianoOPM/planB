// Servicio: lógica de negocio. Recibe el repositorio por el constructor y se apoya en las funciones puras de dominio/.
import { SUBCATEGORIAS_DE_REFERENCIA, unificarPuntos, type PuntoReferencia } from "./dominio/referencias";
import type { CatalogoRepositorio } from "./repositorio";

export class CatalogoServicio {
  constructor(private readonly repositorio: Pick<CatalogoRepositorio, "cargarPuntos">) {}

  /** Lista acotada de puntos de referencia para elegir como origen. */
  async puntosReferencia(): Promise<PuntoReferencia[]> {
    return unificarPuntos(await this.repositorio.cargarPuntos(SUBCATEGORIAS_DE_REFERENCIA));
  }
}
