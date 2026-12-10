// Servicio: lógica de negocio. Recibe el repositorio por el constructor y se apoya en las funciones puras de dominio/.
import { PARAMETROS } from "@config/parametros";
import { PLANTILLAS } from "@config/plantillas";
import { referenciasUsables } from "@config/referencias-economicas";
import { buscarAlternativas, type Alternativas } from "./dominio/alternativas";
import { cobertura, municipioCubierto } from "./dominio/cobertura";
import { evaluar } from "./dominio/evaluar";
import { crearContexto, horaLocal, type Contexto, type Origen, type Solicitud } from "./dominio/experiencia";
import { direccionPublica, fichaPublica, type Ficha } from "./dominio/ficha";
import { generarTanda, type Tanda } from "./dominio/generar";
import type { Lugar } from "./dominio/lugar";
import { esPuntoDeReferencia, SUBCATEGORIAS_DE_REFERENCIA, unificarPuntos, type PuntoReferencia } from "./dominio/referencias";
import type { CatalogoRepositorio } from "./repositorio";

export class CatalogoServicio {
  constructor(private readonly repositorio: Pick<CatalogoRepositorio, "cargarProveedores" | "cargarPuntos">) {}

  /** La atribución de `data_sources`, sin la mención a una tabla interna que trae la de Overture. */
  async proveedores() {
    return (await this.repositorio.cargarProveedores()).map((p) => ({ ...p, atribucion: p.atribucion.replace(" (place_source_datasets)", "") }));
  }

  /** Lista acotada de puntos de referencia para elegir como origen, ordenada por nombre, municipio y referencia. */
  async puntosReferencia(): Promise<PuntoReferencia[]> {
    // La cobertura va antes de unir repetidos: uno de fuera no puede llevarse consigo al que está dentro.
    const cubiertos = (await this.repositorio.cargarPuntos(SUBCATEGORIAS_DE_REFERENCIA)).filter((p) => cobertura(p));
    return unificarPuntos(cubiertos)
      .map((p) => ({ ...p, direccion: direccionPublica(p.direccion) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es-MX") || a.municipio.localeCompare(b.municipio) || (a.ref < b.ref ? -1 : 1));
  }
}

export type PeticionPlanes = Omit<Solicitud, "cuando" | "origen"> & {
  /** Un punto de referencia llega como `ref`: sus coordenadas son las del catálogo, nunca las del cliente. */
  origen: Exclude<Solicitud["origen"], { lat: number }> | { tipo: "gps"; lat: number; lon: number; radioKm?: number }
    | { tipo: "punto"; ref: string; radioKm?: number };
  /** `propuesta`: fecha futura sin hora; cada plantilla pone la suya. */
  cuando: { modo: "hoy_ahora" } | { modo: "indicada"; fecha: string; minuto: number } | { modo: "propuesta"; fecha: string };
  intereses?: string[];
  semilla?: string;
  /** La que devolvió la tanda anterior de esta búsqueda («Generar más»); sin ella es una búsqueda nueva. */
  memoria?: Memoria;
};

/** Un plan tal como viaja entre cliente y servidor: solo referencias (ARQUITECTURA §5.1). */
export type PlanRef = { plantilla: string; actividades: { ranura: string; ref: string }[] };

/** La guarda el cliente. Sus referencias valen para identificar lo mostrado, nunca como datos de un lugar. */
export type Memoria = {
  semilla: string;
  generacion: number;
  experiencias: PlanRef[];
  anclas: string[];
};

/** La búsqueda del plan, sin su memoria, y la parada que se quiere cambiar. */
export type PeticionAlternativas = Omit<PeticionPlanes, "memoria"> & {
  plan: PlanRef;
  /** Hora de inicio del plan mostrado; se conserva. */
  inicio: { fecha: string; minuto: number };
  ranura: string;
};

/** `punto_no_disponible`: la referencia elegida no existe o ya no sirve como punto de referencia. */
type SinOrigen = { tipo: "fuera_de_cobertura" } | { tipo: "punto_no_disponible" };

export type ConsultaAlternativas =
  | SinOrigen
  /** Plantilla o ranura desconocidas, o una parada que ya no está en el catálogo: no se puede reevaluar el itinerario. */
  | { tipo: "plan_no_disponible" }
  /** El plan ya terminó: pasó su final estimado o el tope desde su inicio. */
  | { tipo: "hora_expirada" }
  | ({ tipo: "alternativas"; fichas: Fichas } & Alternativas);

/** Dirección, contactos y fuentes de los lugares devueltos, por su referencia. */
type Fichas = Map<string, Ficha>;

/** `hora_expirada`: la hora indicada ya pasó, o la fecha sin hora ya llegó. No se sustituye: la elige el usuario. */
export type Generacion = SinOrigen | { tipo: "hora_expirada" } | ({ tipo: "tanda"; semilla: string; memoria: Memoria; fichas: Fichas } & Tanda);

/** Minutos entre dos momentos locales: America/Monterrey no tiene cambio de horario. */
const minutosEntre = (desde: Contexto["inicio"], hasta: Contexto["inicio"]) =>
  (Date.parse(hasta.fecha) - Date.parse(desde.fecha)) / 60_000 + hasta.minuto - desde.minuto;

/** Preselección de la consulta. Con 111 km por grado (algo menos que el real) la caja contiene todo el radio. */
function zonaDe(origen: Origen) {
  if (origen.tipo === "municipio") return { municipio: origen.codigo };
  const { lat, lon, radioKm } = origen;
  const dLat = radioKm / 111;
  const dLon = dLat / Math.cos((lat * Math.PI) / 180);
  return { caja: { sur: lat - dLat, norte: lat + dLat, oeste: lon - dLon, este: lon + dLon } };
}

const cubierto = (origen: Origen) =>
  origen.tipo === "municipio" ? municipioCubierto(origen.codigo) : cobertura(origen) !== null;

export class PlanServicio {
  constructor(
    private readonly repositorio: Pick<CatalogoRepositorio, "cargarActividades" | "cargarCandidatos" | "cargarFichas" | "cargarIntereses" | "cargarPorRef">,
    private readonly referencias = referenciasUsables("produccion"),
    /** Se llama justo antes del motor; si lanza, no se ejecuta (plazo de carga). */
    private readonly antesDelMotor: () => void = () => {},
  ) {}

  /** `ahora` es el reloj del servidor. Un fallo del repositorio se propaga: no es una tanda sin resultados. */
  async generar(peticion: PeticionPlanes, ahora: Date): Promise<Generacion> {
    const { cuando, intereses = [] } = peticion;
    if (cuando.modo !== "hoy_ahora") {
      const hoy = horaLocal(ahora);
      // «Fecha sin hora» es solo futura: hoy es «hoy, desde ahora» o una hora indicada.
      const expirada = cuando.fecha < hoy.fecha
        || (cuando.fecha === hoy.fecha && (cuando.modo === "propuesta" || cuando.minuto < hoy.minuto));
      if (expirada) return { tipo: "hora_expirada" };
    }
    const memoria = peticion.memoria ?? { semilla: peticion.semilla ?? crypto.randomUUID(), generacion: 0, experiencias: [], anclas: [] };
    const { semilla, generacion, experiencias } = memoria;
    const resuelto = await this.resolverOrigen(peticion.origen);
    if (!resuelto) return { tipo: "punto_no_disponible" };
    // En `propuesta` el minuto es un relleno: `generarTanda` pone el de cada plantilla.
    const contexto = crearContexto(
      { ...peticion, origen: resuelto, cuando: cuando.modo === "propuesta" ? { ...cuando, minuto: 0 } : cuando }, ahora, this.referencias,
    );
    const { origen } = contexto;
    if (!cubierto(origen)) return { tipo: "fuera_de_cobertura" };

    const { topes } = PARAMETROS;
    const cupo = generacion < topes.generaciones ? topes.experienciasEnMemoria - experiencias.length : 0;
    if (cupo <= 0) {
      return {
        tipo: "tanda", semilla, memoria, planes: [], motivo: "limite_de_memoria", evaluaciones: 0, descartes: {},
        plantillasSinCandidatos: [], pocaVariedad: false, fichas: new Map(),
      };
    }

    const ranuras = PLANTILLAS.flatMap((x) => x.ranuras);
    const lugares = await this.repositorio.cargarCandidatos({
      subcategorias: [...new Set(ranuras.flatMap((r) => r.subcategorias))],
      contextuales: [...new Set(ranuras.flatMap((r) => r.contextuales ?? []))],
      ...zonaDe(origen),
    });
    const pedidos = await this.interesesPedidos(intereses);

    // Cada referencia recordada se resuelve a la identidad vigente del lugar; la que ya no existe se compara tal cual.
    const recordadas = [...new Set([...experiencias.flatMap((e) => e.actividades.map((a) => a.ref)), ...memoria.anclas])];
    const vigentes = recordadas.length ? await this.repositorio.cargarPorRef(recordadas) : new Map<string, Lugar>();
    const resolver = (ref: string) => vigentes.get(ref) ?? { ref, subcategoria: null };

    const cuantos = Math.min(cupo, topes.planesPorTanda);
    this.antesDelMotor();
    const tanda = generarTanda({
      plantillas: PLANTILLAS, lugares, contexto, intereses: pedidos,
      semilla: generacion ? `${semilla}#${generacion}` : semilla,
      previas: experiencias.map((e) => ({
        plantilla: e.plantilla, actividades: e.actividades.map((a) => ({ ranura: a.ranura, lugar: resolver(a.ref) })),
      })),
      anclas: memoria.anclas.map((ref) => resolver(ref).ref),
    }, { ...PARAMETROS, topes: { ...topes, planesPorTanda: cuantos } });
    const recortada = cuantos < topes.planesPorTanda && tanda.planes.length === cuantos;

    return {
      tipo: "tanda",
      semilla,
      ...tanda,
      fichas: await this.fichasDe(tanda.planes),
      motivo: recortada ? "limite_de_memoria" : tanda.motivo,
      memoria: {
        semilla,
        generacion: generacion + 1,
        experiencias: [...experiencias, ...tanda.planes.map((x) => ({
          plantilla: x.plantilla, actividades: x.actividades.map((a) => ({ ranura: a.ranura, ref: a.lugar.ref })),
        }))],
        anclas: [...new Set([...memoria.anclas, ...tanda.planes.map((x) => x.ancla)])],
      },
    };
  }

  /** Hasta tres reemplazos válidos para una parada. No recibe ni devuelve la memoria: consultar no consume novedad. */
  async alternativas(peticion: PeticionAlternativas, ahora: Date): Promise<ConsultaAlternativas> {
    const { plan, inicio, ranura, intereses = [], semilla = "" } = peticion;
    // Se evalúa a la hora del plan, también en «hoy, desde ahora»: reevaluar con el momento actual es otra operación.
    // La hora actual solo decide si el plan sigue vigente.
    const transcurridos = minutosEntre(inicio, horaLocal(ahora));
    if (transcurridos > PARAMETROS.vigenciaMaximaMin) return { tipo: "hora_expirada" };
    const origen = await this.resolverOrigen(peticion.origen);
    if (!origen) return { tipo: "punto_no_disponible" };
    const contexto = crearContexto({ ...peticion, origen, cuando: { modo: "indicada", ...inicio } }, ahora, this.referencias);
    if (!cubierto(contexto.origen)) return { tipo: "fuera_de_cobertura" };

    const plantilla = PLANTILLAS.find((x) => x.id === plan.plantilla);
    const suRanura = plantilla?.ranuras.find((r) => r.id === ranura);
    if (!plantilla || !suRanura || !plan.actividades.some((a) => a.ranura === ranura)) return { tipo: "plan_no_disponible" };
    const vigentes = await this.repositorio.cargarPorRef(plan.actividades.map((a) => a.ref));
    if (plan.actividades.some((a) => !vigentes.has(a.ref))) return { tipo: "plan_no_disponible" };
    const actividades = plan.actividades.map((a) => ({ ranura: a.ranura, lugar: vigentes.get(a.ref)! }));
    if (transcurridos > 0) {
      // El final estimado sale de evaluar el plan tal como es; si no tiene tiempos, queda solo el tope.
      const fin = evaluar({ plantilla, actividades }, contexto).actividades.at(-1)?.tiempo?.finMin;
      if (fin !== undefined && transcurridos > fin - inicio.minuto) return { tipo: "hora_expirada" };
    }

    const lugares = await this.repositorio.cargarCandidatos({
      subcategorias: suRanura.subcategorias, contextuales: suRanura.contextuales ?? [], ...zonaDe(contexto.origen),
    });
    const actividadesDe = await this.repositorio.cargarActividades();
    const pedidos = await this.interesesPedidos(intereses);
    this.antesDelMotor();
    const encontradas = buscarAlternativas({ plantilla, ranura, lugares, contexto, semilla, actividades, actividadesDe, intereses: pedidos });
    return { tipo: "alternativas", ...encontradas, fichas: await this.fichasDe(encontradas.alternativas) };
  }

  /** Solo de los lugares que se van a devolver, ya listas para mostrarse. */
  private async fichasDe(planes: { actividades: { lugar: Lugar }[] }[]): Promise<Fichas> {
    const devueltos = new Map(planes.flatMap((p) => p.actividades.map((a) => [a.lugar.ref, a.lugar] as const)));
    const crudas = await this.repositorio.cargarFichas([...devueltos.values()]);
    return new Map([...crudas].map(([ref, cruda]) => [ref, fichaPublica(cruda)]));
  }

  private async resolverOrigen(origen: PeticionPlanes["origen"]): Promise<Solicitud["origen"] | null> {
    if (origen.tipo !== "punto") return origen;
    const { ref, radioKm } = origen;
    const lugar = (await this.repositorio.cargarPorRef([ref])).get(ref);
    return lugar && esPuntoDeReferencia(lugar) ? { tipo: "punto", lat: lugar.lat!, lon: lugar.lon!, radioKm } : null;
  }

  /** Subcategoría → intereses pedidos que cubre. */
  private async interesesPedidos(intereses: string[]) {
    const porSubcategoria = intereses.length ? await this.repositorio.cargarIntereses() : new Map<string, string[]>();
    return new Map([...porSubcategoria].flatMap(([s, suyos]) => {
      const cubre = suyos.filter((i) => intereses.includes(i));
      return cubre.length ? [[s, cubre] as const] : [];
    }));
  }
}
