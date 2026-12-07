// Generación de una tanda de planes (PRODUCTO §3.4 y §3.7). La validez la decide solo `evaluar`; aquí se eligen qué
// combinaciones se prueban y en qué orden: voraz, con topes, y reproducible a partir de la semilla y lo ya mostrado.
import { PARAMETROS, type Parametros } from "@config/parametros";
import type { Plantilla } from "@config/plantillas";
import { costoDe } from "./economia";
import { evaluar, franjaDe, impedimentosDelLugar, sinGratuidad } from "./evaluar";
import type { Codigo, Contexto, Evaluacion, Experiencia } from "./experiencia";
import { haversineKm } from "./geografia";
import type { Lugar } from "./lugar";

/** Lo mínimo de una experiencia ya mostrada para no repetirla y medir la novedad. */
export type Presentada = { plantilla: string; actividades: { ranura: string; lugar: Pick<Lugar, "ref" | "subcategoria"> }[] };

export type PlanGenerado = {
  plantilla: string;
  /** Lugar que da identidad a la experiencia: el de su primera ranura obligatoria. */
  ancla: string;
  inicio: Contexto["inicio"];
  actividades: Experiencia["actividades"];
  evaluacion: Evaluacion;
};

export type Tanda = {
  planes: PlanGenerado[];
  /** Por qué la tanda está incompleta. `agotado` solo si se probó todo lo admisible. */
  motivo: null | "agotado" | "limite_de_busqueda" | "limite_de_memoria";
  evaluaciones: number;
  /** Hallazgos incompatibles de las combinaciones descartadas. */
  descartes: Partial<Record<Codigo, number>>;
  plantillasSinCandidatos: string[];
  /** Varios planes, todos de la misma familia. */
  pocaVariedad: boolean;
};

type Busqueda = {
  plantillas: Plantilla[];
  lugares: Lugar[];
  contexto: Contexto;
  /** Subcategoría → intereses pedidos que cubre: ordenan, nunca excluyen. */
  intereses?: ReadonlyMap<string, readonly string[]>;
  semilla: string;
  /** Experiencias de tandas anteriores, con cada lugar ya resuelto a su identidad vigente. */
  previas?: Presentada[];
  /** Anclas ya mostradas. */
  anclas?: string[];
};
type Ranura = Plantilla["ranuras"][number];
type Elegido = Experiencia["actividades"][number];

const punto = (l: Lugar) => ({ lat: l.lat!, lon: l.lon! });
const recortadaPorTiempo = (e: Evaluacion) => e.actividades.some((a) => a.tiempo?.reducidaPor === "tiempo_maximo");
const mismosLugares = (plan: Presentada) => [...new Set(plan.actividades.map((a) => a.lugar.ref))].sort().join();
export const ranuraAncla = (plantilla: Plantilla) => plantilla.ranuras.find((r) => r.obligatoria)!.id;
/** Banda de proximidad de una distancia, la misma que fija el margen de traslado. */
export const bandaDe = (km: number, p: Parametros) => p.reservas.findIndex(([hasta]) => km <= hasta);

export function admite(r: Ranura, l: Lugar): boolean {
  const subcategorias = l.estado === "recomendable" ? r.subcategorias : l.estado === "contextual" ? r.contextuales : undefined;
  return !!subcategorias?.includes(l.subcategoria ?? "") && r.catalogos?.includes(l.catalogo) !== false;
}

export function fnv1a(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

function comparar(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
  return 0;
}

/**
 * Falso si ni siquiera solo puede entrar en un plan, sea cual sea la hora o la posición: no se combina. Son condiciones
 * necesarias, no suficientes: la validez la decide `evaluar` sobre el itinerario completo.
 */
export function puedeEntrar(l: Lugar, contexto: Contexto, p: Parametros): boolean {
  if (impedimentosDelLugar(l, contexto, p).length) return false;
  const { limiteCentavos, maxMinutos } = contexto;
  // Las dos comparaciones siguientes no son las de `evaluar`, que mira totales (duraciones con traslados y esperas, y suma
  // de costos): aquí se descarta lo que un solo lugar, con lo mínimo que aporta, ya excede.
  if (maxMinutos !== null && p.duraciones[l.subcategoria!]!.min > maxMinutos) return false;
  const costo = costoDe(l, contexto, p);
  return !sinGratuidad(costo, limiteCentavos) && costo.minCentavos <= limiteCentavos;
}

/** Orden por niveles discretos, sin pesos; a igualdad, sorteo reproducible por semilla, ranura y lugar. */
export function ordenarCandidatos(candidatos: Lugar[], semilla: string, ranura: string, niveles: (l: Lugar) => number[]): Lugar[] {
  return candidatos
    .map((l) => ({ l, nivel: [...niveles(l), fnv1a([semilla, ranura, l.ref].join("|"))] }))
    .sort((a, b) => comparar(a.nivel, b.nivel) || (a.l.ref < b.l.ref ? -1 : 1))
    .map((x) => x.l);
}

export function generarTanda(
  { plantillas, lugares, contexto, intereses = new Map(), semilla, previas = [], anclas = [] }: Busqueda,
  p: Parametros = PARAMETROS,
): Tanda {
  const { topes } = p;
  const { origen } = contexto;
  let evaluaciones = 0;
  let topeDeCandidatos = false;
  const descartes: Tanda["descartes"] = {};

  const posibles = lugares.filter((l) => puedeEntrar(l, contexto, p));

  const azar = (...partes: string[]) => fnv1a([semilla, ...partes].join("|"));
  const afin = (l: Lugar) => intereses.has(l.subcategoria ?? "");
  const porId = new Map(plantillas.map((x) => [x.id, x]));
  const anclaDe = ({ plantilla, actividades }: Presentada) => {
    const suya = porId.get(plantilla);
    return suya && actividades.find((a) => a.ranura === ranuraAncla(suya))?.lugar;
  };
  const lugaresVistos = new Set(previas.flatMap((x) => x.actividades.map((a) => a.lugar.ref)));

  /** Recomendables antes que contextuales; después afinidad, banda de proximidad, novedad y sorteo reproducible. */
  function ordenar(candidatos: Lugar[], ranura: string, desde: { lat: number; lon: number } | null, novedad: (l: Lugar) => number): Lugar[] {
    const banda = (l: Lugar) => (desde ? bandaDe(haversineKm(desde, punto(l)), p) : 0);
    return ordenarCandidatos(candidatos, semilla, ranura,
      (l) => [Number(l.estado !== "recomendable"), Number(!afin(l)), banda(l), novedad(l)]);
  }

  const preparadas = plantillas.map((plantilla) => {
    const propios = new Map(plantilla.ranuras.map((r) => [r.id, posibles.filter((l) => admite(r, l))]));
    const aporta = (r: Ranura) => propios.get(r.id)!.some(afin);
    // 0: una obligatoria cubre un interés; 1: solo una opcional; 2: ninguna.
    const afinidad = plantilla.ranuras.some((r) => r.obligatoria && aporta(r)) ? 0 : plantilla.ranuras.some(aporta) ? 1 : 2;
    const completa = plantilla.ranuras.every((r) => !r.obligatoria || propios.get(r.id)!.length > 0);
    return { plantilla, propios, aporta, afinidad, completa };
  });

  /** Cede una vez por combinación probada (null si no se admite), para repartir el presupuesto entre plantillas. */
  function* combinaciones({ plantilla, propios, aporta }: (typeof preparadas)[number]): Generator<PlanGenerado | null> {
    const c = contexto.modo === "propuesta" ? { ...contexto, inicio: { ...contexto.inicio, minuto: plantilla.hora } } : contexto;
    const [primera, ...resto] = plantilla.ranuras.filter((r) => r.obligatoria)
      .sort((a, b) => propios.get(a.id)!.length - propios.get(b.id)!.length) as [Ranura, ...Ranura[]];
    const identidad = ranuraAncla(plantilla);
    const ancladas = new Set(previas.filter((x) => x.plantilla === plantilla.id).map((x) => anclaDe(x)?.subcategoria));
    // Primero lo no mostrado; en la ranura del ancla, antes una subcategoría que esta plantilla aún no usó.
    const novedad = (r: Ranura) => (l: Lugar) =>
      lugaresVistos.has(l.ref) ? 2 : Number(r.id === identidad && ancladas.has(l.subcategoria));

    // Todas las opcionales; si hay varias, cada omisión individual (antes la que no aporta interés, y la última); ninguna.
    const opcionales = plantilla.ranuras.filter((r) => !r.obligatoria);
    const omisiones = [...opcionales].reverse().sort((a, b) => Number(aporta(a)) - Number(aporta(b)));
    const niveles: Ranura[][][] = [[opcionales]];
    if (opcionales.length > 1) niveles.push(omisiones.map((o) => opcionales.filter((r) => r !== o)));
    if (opcionales.length) niveles.push([[]]);

    function armar(elegidos: Elegido[]): PlanGenerado {
      const actividades = plantilla.ranuras.flatMap((r) => elegidos.filter((e) => e.ranura === r.id));
      const evaluacion = evaluar({ plantilla, actividades }, c, p);
      evaluaciones++;
      for (const h of evaluacion.hallazgos) if (h.gravedad === "incompatible") descartes[h.codigo] = (descartes[h.codigo] ?? 0) + 1;
      const ancla = actividades.find((a) => a.ranura === identidad)!.lugar.ref;
      return { plantilla: plantilla.id, ancla, inicio: c.inicio, actividades, evaluacion };
    }

    /**
     * Una opcional entra si cubre un interés que lo ya elegido no cubre; si no, solo junto a sus paradas vecinas y cuando el
     * sorteo amplía esta experiencia (uno por obligatorias y ranura, no por candidato).
     */
    function conValor(r: Ranura, elegidos: Elegido[]): (l: Lugar) => boolean {
      const deRanura = (id: string) => elegidos.find((e) => e.ranura === id)?.lugar;
      const cubiertos = new Set(elegidos.flatMap((e) => intereses.get(e.lugar.subcategoria ?? "") ?? []));
      const itinerario = plantilla.ranuras.flatMap((x) => (x.id === r.id ? [null] : deRanura(x.id) ?? []));
      const i = itinerario.indexOf(null);
      const vecinas = [itinerario[i - 1], itinerario[i + 1]].flatMap((v) => (v ? [punto(v)] : []));
      const obligatorias = plantilla.ranuras.filter((x) => x.obligatoria).map((x) => deRanura(x.id)!.ref);
      const amplia = azar(...obligatorias, "opcional", plantilla.id, r.id) / 2 ** 32 < p.opcionales.probabilidad;
      return (l) => !!intereses.get(l.subcategoria ?? "")?.some((x) => !cubiertos.has(x))
        || (amplia && vecinas.every((v) => haversineKm(v, punto(l)) <= p.opcionales.cercaKm));
    }

    function* extender(ranuras: Ranura[], elegidos: Elegido[]): Generator<Elegido[]> {
      const [r, ...otras] = ranuras;
      if (!r) {
        yield elegidos;
        return;
      }
      const primero = elegidos[0]!.lugar;
      const delCatalogo = propios.get(r.id)!.filter((l) => p.mezclarCatalogos || l.catalogo === primero.catalogo);
      const tope = r.obligatoria ? topes.candidatosPorRanura : topes.candidatosPorOpcional;
      const admitidos = r.obligatoria ? delCatalogo : delCatalogo.filter(conValor(r, elegidos));
      topeDeCandidatos ||= admitidos.length > tope;
      for (const lugar of ordenar(admitidos, r.id, punto(primero), novedad(r)).slice(0, tope)) {
        yield* extender(otras, [...elegidos, { ranura: r.id, lugar }]);
      }
    }

    function* desde(lugar: Lugar): Generator<PlanGenerado | null> {
      for (const base of extender(resto, [{ ranura: primera.id, lugar }])) {
        const recortados: PlanGenerado[][] = [];
        let cabeEntero = false;
        for (const variantes of niveles) {
          const acortadas: PlanGenerado[] = [];
          recortados.push(acortadas);
          for (const variante of variantes) {
            for (const elegidos of extender(variante, base)) {
              const plan = armar(elegidos);
              const { valida } = plan.evaluacion;
              if (valida && !recortadaPorTiempo(plan.evaluacion)) {
                cabeEntero = true;
                yield plan;
              } else {
                if (valida) acortadas.push(plan);
                yield null;
              }
            }
          }
          if (cabeEntero) break;
        }
        // Nada cabe sin acortar: se acorta, con las menos opcionales posibles.
        if (!cabeEntero) yield* recortados.findLast((x) => x.length) ?? [];
      }
    }

    // Primero un plan por cada lugar de la ranura que se resuelve antes; después, el resto de sus combinaciones.
    const pendientes: Generator<PlanGenerado | null>[] = [];
    const iniciales = ordenar(propios.get(primera.id)!, primera.id, origen.tipo === "municipio" ? null : origen, novedad(primera));
    for (const lugar of iniciales) {
      const suyas = desde(lugar);
      let paso = suyas.next();
      while (!paso.done) {
        yield paso.value;
        if (paso.value) break;
        paso = suyas.next();
      }
      if (!paso.done) pendientes.push(suyas);
    }
    for (const suyas of pendientes) yield* suyas;
  }

  /**
   * Orden entre planes ya válidos, con lo que devuelve `evaluar`: compacidad (banda del tramo más largo entre actividades,
   * para que unos metros no cuenten), certeza (proporción desconocida de sus costos y horarios, uno de cada por actividad,
   * PRODUCTO §3.4) y actividades fuera de la franja preferente.
   */
  function calidad({ evaluacion: { actividades } }: PlanGenerado): number[] {
    const desconocidos = actividades.filter((a) => a.costo.estado === "desconocido").length
      + actividades.filter((a) => a.tiempo!.horario === "desconocido").length;
    return [
      bandaDe(Math.max(0, ...actividades.slice(1).map((a) => a.distanciaM!)) / 1000, p),
      desconocidos / (2 * actividades.length),
      actividades.filter((a) => a.tiempo!.franja !== "preferente").length,
    ];
  }

  // Un grupo por nivel de afinidad. Sus planes se ordenan por intereses aún sin representar, escalera de novedad, veces que
  // ya salió su familia y `calidad`; el sorteo, de familia y de plantilla, decide los empates.
  const sorteadas = preparadas.filter((x) => x.completa)
    .map((x) => ({ x, clave: [x.afinidad, azar("familia", x.plantilla.familia), azar("plantilla", x.plantilla.id)] }))
    .sort((a, b) => comparar(a.clave, b.clave));
  const grupos = [...Map.groupBy(sorteadas, (s) => s.x.afinidad).values()]
    .map((grupo) => grupo.map(({ x }) => ({ pasos: combinaciones(x), terminada: false })));

  // Lo mostrado: las tandas anteriores y, a medida que se eligen, los planes de esta.
  const historia: Presentada[] = [...previas];
  const anclasVistas = new Set(anclas);
  const claves = new Set(previas.map(mismosLugares));
  const interesesDe = (x: Presentada) => x.actividades.flatMap((a) => intereses.get(a.lugar.subcategoria ?? "") ?? []);
  const familia = (x: Presentada) => porId.get(x.plantilla)?.familia;

  /**
   * Escalera de novedad (PRODUCTO §3.7): 1 plantilla nueva, 2 ancla de otra subcategoría, 3 otro lugar como ancla, 4 ancla
   * mostrada en otra plantilla, 5 misma plantilla y ancla con otros complementos.
   */
  function peldano(plan: PlanGenerado): number {
    const ancla = anclaDe(plan)!;
    const suyas = historia.filter((x) => x.plantilla === plan.plantilla);
    if (suyas.some((x) => anclaDe(x)?.ref === ancla.ref)) return 5;
    if (anclasVistas.has(ancla.ref)) return 4;
    if (!suyas.length) return 1;
    return suyas.some((x) => anclaDe(x)?.subcategoria === ancla.subcategoria) ? 3 : 2;
  }

  /** Planes con la misma ancla que otro de su plantilla: solo entran cuando no queda nada más. */
  const aplazados: PlanGenerado[] = [];

  /** Avanza una plantilla hasta su siguiente plan nuevo, su final o el máximo de evaluaciones seguidas. */
  function turno(cola: (typeof grupos)[number][number]): PlanGenerado | null {
    const desde = evaluaciones;
    while (evaluaciones < topes.evaluaciones && evaluaciones - desde < topes.evaluacionesPorTurno) {
      const { value, done } = cola.pasos.next();
      if (done) {
        cola.terminada = true;
        break;
      }
      if (!value || claves.has(mismosLugares(value))) continue;
      if (peldano(value) < 5) return value;
      aplazados.push(value);
    }
    return null;
  }

  const planes: PlanGenerado[] = [];
  const completa = () => planes.length >= topes.planesPorTanda;
  const quedan = () => grupos.some((g) => g.some((c) => !c.terminada));

  /** Voraz: cada elección cambia qué intereses, anclas y familias ya están representados. */
  function elegir(candidatos: PlanGenerado[]) {
    let resto = candidatos;
    while (!completa() && (resto = resto.filter((x) => !claves.has(mismosLugares(x)))).length) {
      const cubiertos = new Set(historia.flatMap(interesesDe));
      const [mejor] = resto
        .map((plan) => ({
          plan,
          orden: [
            -new Set(interesesDe(plan).filter((i) => !cubiertos.has(i))).size,
            peldano(plan),
            historia.filter((x) => familia(x) === familia(plan)).length,
            ...calidad(plan),
          ],
        }))
        .sort((a, b) => comparar(a.orden, b.orden));
      const { plan } = mejor!;
      claves.add(mismosLugares(plan));
      anclasVistas.add(plan.ancla);
      historia.push(plan);
      planes.push(plan);
    }
  }

  while (quedan() && !completa() && evaluaciones < topes.evaluaciones) {
    for (const grupo of grupos) {
      elegir(grupo.filter((c) => !c.terminada).flatMap((cola) => turno(cola) ?? []));
      if (completa()) break;
    }
  }
  elegir(aplazados);
  // En una salida nocturna, con la tanda ya elegida, cede el primer lugar quien tenga una parada a deshora (a su hora de
  // llegada) y sin horario publicado. El orden es estable: dentro de cada grupo, y si todos están así, queda como estaba.
  // En `propuesta` no hay hora de salida: cada plantilla pone la suya y el minuto del contexto es un relleno.
  const { minuto } = contexto.inicio;
  if (contexto.modo !== "propuesta" && (minuto >= p.ordenNocturno.desde || minuto < p.ordenNocturno.hasta)) {
    const aDeshora = ({ actividades, evaluacion }: PlanGenerado) => actividades.some(({ lugar }, i) => {
      const { horario, llegadaMin } = evaluacion.actividades[i]!.tiempo!;
      return horario === "desconocido" && franjaDe(lugar, llegadaMin, p) !== "preferente";
    });
    planes.sort((a, b) => Number(aDeshora(a)) - Number(aDeshora(b)));
  }

  return {
    planes,
    motivo: completa() ? null : quedan() || topeDeCandidatos ? "limite_de_busqueda" : "agotado",
    evaluaciones,
    descartes,
    plantillasSinCandidatos: preparadas.filter((x) => !x.completa).map((x) => x.plantilla.id),
    pocaVariedad: planes.length > 1 && new Set(planes.map(familia)).size === 1,
  };
}
