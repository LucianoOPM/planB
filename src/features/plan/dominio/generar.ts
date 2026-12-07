// Generación de una tanda de planes (PRODUCTO §3.4 y §3.7). La validez la decide solo `evaluar`; aquí se eligen qué
// combinaciones se prueban y en qué orden: voraz, con topes, y reproducible a partir de la semilla.
import { PARAMETROS, type Parametros } from "@config/parametros";
import type { Plantilla } from "@config/plantillas";
import { costoDe } from "./economia";
import { evaluar } from "./evaluar";
import type { Codigo, Contexto, Evaluacion, Experiencia } from "./experiencia";
import { haversineKm } from "./geografia";
import type { Lugar } from "./lugar";

export type PlanGenerado = {
  plantilla: string;
  inicio: Contexto["inicio"];
  actividades: Experiencia["actividades"];
  evaluacion: Evaluacion;
};

export type Tanda = {
  planes: PlanGenerado[];
  /** Por qué la tanda está incompleta. `agotado` solo si se probó todo lo admisible. */
  motivo: null | "agotado" | "limite_de_busqueda";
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
  /** Subcategorías que cubren algún interés pedido: ordenan, nunca excluyen. */
  afines: ReadonlySet<string>;
  semilla: string;
};
type Ranura = Plantilla["ranuras"][number];
type Elegido = Experiencia["actividades"][number];

const punto = (l: Lugar) => ({ lat: l.lat!, lon: l.lon! });
const recortadaPorTiempo = (e: Evaluacion) => e.actividades.some((a) => a.tiempo?.reducidaPor === "tiempo_maximo");
const mismosLugares = (plan: PlanGenerado) => plan.actividades.map((a) => a.lugar.ref).sort().join();

function admite(r: Ranura, l: Lugar): boolean {
  const subcategorias = l.estado === "recomendable" ? r.subcategorias : l.estado === "contextual" ? r.contextuales : undefined;
  return !!subcategorias?.includes(l.subcategoria ?? "") && r.catalogos?.includes(l.catalogo) !== false;
}

function fnv1a(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

function comparar(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
  return 0;
}

export function generarTanda({ plantillas, lugares, contexto, afines, semilla }: Busqueda, p: Parametros = PARAMETROS): Tanda {
  const { topes } = p;
  const { origen, limiteCentavos, maxMinutos } = contexto;
  let evaluaciones = 0;
  let topeDeCandidatos = false;
  const descartes: Tanda["descartes"] = {};

  // Lo que ni siquiera solo puede entrar en un plan, sea cual sea la hora o la posición: no se combina.
  const posibles = lugares.filter((l) => {
    if (l.lat === null || l.lon === null) return false;
    if (origen.tipo === "municipio" ? l.municipio !== origen.codigo : haversineKm(origen, punto(l)) > origen.radioKm) return false;
    const duracion = p.duraciones[l.subcategoria ?? ""];
    if (!duracion || (maxMinutos !== null && duracion.min > maxMinutos)) return false;
    const { minCentavos, maxCentavos } = costoDe(l, contexto, p);
    return limiteCentavos === 0 ? maxCentavos === 0 : minCentavos <= limiteCentavos;
  });

  const azar = (...partes: string[]) => fnv1a([semilla, ...partes].join("|"));
  const afin = (l: Lugar) => afines.has(l.subcategoria ?? "");
  const bandaDe = (km: number) => p.reservas.findIndex(([hasta]) => km <= hasta);

  /** Recomendables antes que contextuales; después afinidad, banda de proximidad y sorteo reproducible. */
  function ordenar(candidatos: Lugar[], ranura: string, desde: { lat: number; lon: number } | null): Lugar[] {
    const banda = (l: Lugar) => (desde ? bandaDe(haversineKm(desde, punto(l))) : 0);
    return candidatos
      .map((l) => ({ l, nivel: [Number(l.estado !== "recomendable"), Number(!afin(l)), banda(l), azar(ranura, l.ref)] }))
      .sort((a, b) => comparar(a.nivel, b.nivel) || (a.l.ref < b.l.ref ? -1 : 1))
      .map((x) => x.l);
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
    const [ancla, ...resto] = plantilla.ranuras.filter((r) => r.obligatoria)
      .sort((a, b) => propios.get(a.id)!.length - propios.get(b.id)!.length) as [Ranura, ...Ranura[]];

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
      return { plantilla: plantilla.id, inicio: c.inicio, actividades, evaluacion };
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
      topeDeCandidatos ||= delCatalogo.length > tope;
      for (const lugar of ordenar(delCatalogo, r.id, punto(primero)).slice(0, tope)) {
        yield* extender(otras, [...elegidos, { ranura: r.id, lugar }]);
      }
    }

    function* deAncla(lugar: Lugar): Generator<PlanGenerado | null> {
      for (const base of extender(resto, [{ ranura: ancla.id, lugar }])) {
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

    // Primero un plan por cada ancla; después, el resto de sus combinaciones.
    const pendientes: Generator<PlanGenerado | null>[] = [];
    for (const lugar of ordenar(propios.get(ancla.id)!, ancla.id, origen.tipo === "municipio" ? null : origen)) {
      const suyas = deAncla(lugar);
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
      bandaDe(Math.max(0, ...actividades.slice(1).map((a) => a.distanciaM!)) / 1000),
      desconocidos / (2 * actividades.length),
      actividades.filter((a) => a.tiempo!.franja !== "preferente").length,
    ];
  }

  // Un grupo por nivel de afinidad. Sus planes se ordenan con uno de cada familia antes de repetir y, dentro de eso, por
  // `calidad`; el sorteo, de familia y de plantilla, decide los empates.
  const sorteadas = preparadas.filter((x) => x.completa)
    .map((x) => ({ x, clave: [x.afinidad, azar("familia", x.plantilla.familia), azar("plantilla", x.plantilla.id)] }))
    .sort((a, b) => comparar(a.clave, b.clave));
  const grupos = [...Map.groupBy(sorteadas, (s) => s.x.afinidad).values()]
    .map((grupo) => grupo.map(({ x }) => ({ familia: x.plantilla.familia, pasos: combinaciones(x), terminada: false })));

  /** Avanza una plantilla hasta su siguiente plan, su final o el máximo de evaluaciones seguidas. */
  function turno(cola: (typeof grupos)[number][number]): PlanGenerado | null {
    const desde = evaluaciones;
    while (evaluaciones < topes.evaluaciones && evaluaciones - desde < topes.evaluacionesPorTurno) {
      const { value, done } = cola.pasos.next();
      if (done) cola.terminada = true;
      if (done || value) return value ?? null;
    }
    return null;
  }

  const planes: PlanGenerado[] = [];
  const presentadas: string[] = [];
  const vistos = new Set<string>();
  const completa = () => planes.length >= topes.planesPorTanda;
  const quedan = () => grupos.some((g) => g.some((c) => !c.terminada));
  while (quedan() && !completa() && evaluaciones < topes.evaluaciones) {
    for (const grupo of grupos) {
      const porCalidad = grupo.filter((c) => !c.terminada)
        .flatMap((cola) => {
          const plan = turno(cola);
          return plan ? [{ plan, familia: cola.familia }] : [];
        })
        .sort((a, b) => comparar(calidad(a.plan), calidad(b.plan)));
      // `vez`: cuántos planes de su familia van delante, entre los ya presentados y los mejores de este grupo.
      const enOrden = porCalidad
        .map((h, i) => {
          const delante = [...presentadas, ...porCalidad.slice(0, i).map((o) => o.familia)];
          return { ...h, vez: delante.filter((f) => f === h.familia).length };
        })
        .sort((a, b) => a.vez - b.vez);
      for (const { plan, familia } of enOrden) {
        if (completa() || vistos.has(mismosLugares(plan))) continue;
        vistos.add(mismosLugares(plan));
        presentadas.push(familia);
        planes.push(plan);
      }
      if (completa()) break;
    }
  }

  return {
    planes,
    motivo: completa() ? null : quedan() || topeDeCandidatos ? "limite_de_busqueda" : "agotado",
    evaluaciones,
    descartes,
    plantillasSinCandidatos: preparadas.filter((x) => !x.completa).map((x) => x.plantilla.id),
    pocaVariedad: planes.length > 1 && new Set(presentadas).size === 1,
  };
}
