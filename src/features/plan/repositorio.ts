// Repositorio: único acceso de la aplicación a PostgreSQL, de solo lectura. Cada catálogo se consulta por separado, con un
// número fijo de consultas (lugares, horarios y precios) en serie: sin N+1.
// shortcut: en serie por el bloqueo de Bun SQL con Promise.all descrito en ARQUITECTURA §3; paralelizar solo si medir lo pide.
import { and, between, eq, inArray, isNotNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { CATALOGOS_HABILITADOS } from "@config/catalogos";
import type { DbLectura } from "@db/lectura";
import { categoryActivities, categoryInterests, dataSources, openingHourDays, openingHours, openingHourSlots, osmPlaces, places, placeSources, prices } from "@db/schema";
import { filasASemana, type FilaFranja } from "@db/semana";
import type { FichaCruda, Fuente } from "./dominio/ficha";
import type { Catalogo, HorarioObservado, Lugar, PrecioObservado } from "./dominio/lugar";
import { ESTADOS_DE_REFERENCIA, type PuntoReferencia } from "./dominio/referencias";

export type Filtro = {
  /** Subcategorías (únicas en el vocabulario) que admiten las ranuras: entran sus lugares recomendables. */
  subcategorias: string[];
  /** Subcategorías cuya ranura autoriza además los contextuales. */
  contextuales?: string[];
  municipio?: string;
  /** Preselección aproximada; el radio exacto lo comprueba el dominio. */
  caja?: { sur: number; norte: number; oeste: number; este: number };
};

const columnas = (t: typeof places | typeof osmPlaces) => ({
  nombre: t.name, categoria: t.category, subcategoria: t.subcategory, estado: t.status, lat: t.lat, lon: t.lon, municipio: t.municipalityCode,
});

const condicion = (t: typeof places | typeof osmPlaces, f: Filtro) => and(
  or(
    and(eq(t.status, "recomendable"), inArray(t.subcategory, f.subcategorias)),
    and(eq(t.status, "contextual"), inArray(t.subcategory, f.contextuales ?? [])),
  ),
  isNotNull(t.lat),
  f.municipio ? eq(t.municipalityCode, f.municipio) : undefined,
  f.caja ? and(between(t.lat, f.caja.sur, f.caja.norte), between(t.lon, f.caja.oeste, f.caja.este)) : undefined,
);

/** `clave`: id del lugar en el catálogo principal (reúne todos sus registros) o record_id en OSM. */
type Fila = Omit<Lugar, "horarios" | "precios" | "catalogo"> & { clave: string };

async function horarios(db: DbLectura, catalogo: Catalogo, claves: string[]) {
  const columnasHorario = {
    id: openingHours.id, fuente: openingHours.sourceId, consultado: openingHours.checkedOn,
    weekday: openingHourDays.weekday, is_closed: openingHourDays.isClosed,
    opens_at: openingHourSlots.opensAt, closes_at: openingHourSlots.closesAt, closes_next_day: openingHourSlots.closesNextDay,
  };
  const franja = and(eq(openingHourSlots.openingHourId, openingHourDays.openingHourId), eq(openingHourSlots.weekday, openingHourDays.weekday));
  const filas = catalogo === "principal"
    ? await db.select({ clave: placeSources.placeId, ...columnasHorario }).from(openingHours)
      .innerJoin(placeSources, eq(openingHours.placeRecordId, placeSources.recordId))
      .innerJoin(openingHourDays, eq(openingHourDays.openingHourId, openingHours.id))
      .leftJoin(openingHourSlots, franja)
      .where(inArray(placeSources.placeId, claves))
      .orderBy(openingHours.sourceId, openingHours.sourceRef)
    : await db.select({ clave: openingHours.osmRecordId, ...columnasHorario }).from(openingHours)
      .innerJoin(openingHourDays, eq(openingHourDays.openingHourId, openingHours.id))
      .leftJoin(openingHourSlots, franja)
      .where(inArray(openingHours.osmRecordId, claves))
      .orderBy(openingHours.sourceId, openingHours.sourceRef);

  type Observacion = { clave: string; fuente: string; consultado: string; dias: Map<number, boolean>; franjas: FilaFranja[] };
  const observaciones = new Map<number, Observacion>();
  for (const f of filas) {
    let o = observaciones.get(f.id);
    if (!o) observaciones.set(f.id, o = { clave: f.clave!, fuente: f.fuente, consultado: f.consultado, dias: new Map(), franjas: [] });
    o.dias.set(f.weekday, f.is_closed);
    if (f.opens_at !== null) o.franjas.push({ weekday: f.weekday, opens_at: f.opens_at, closes_at: f.closes_at!, closes_next_day: f.closes_next_day! });
  }
  return Map.groupBy([...observaciones.values()].map((o) => ({
    clave: o.clave,
    horario: { fuente: o.fuente, consultado: o.consultado, semana: filasASemana([...o.dias].map(([weekday, is_closed]) => ({ weekday, is_closed })), o.franjas) } satisfies HorarioObservado,
  })), (o) => o.clave);
}

async function precios(db: DbLectura, catalogo: Catalogo, claves: string[]) {
  const columnasPrecio = {
    fuente: prices.sourceId, consultado: prices.checkedOn, tipo: prices.kind, minCentavos: prices.minCents, maxCentavos: prices.maxCents,
    moneda: prices.currency, unidad: prices.unit, condicion: prices.condition,
  };
  const filas = catalogo === "principal"
    ? await db.select({ clave: placeSources.placeId, ...columnasPrecio }).from(prices)
      .innerJoin(placeSources, eq(prices.placeRecordId, placeSources.recordId))
      .where(inArray(placeSources.placeId, claves)).orderBy(prices.id)
    : await db.select({ clave: prices.osmRecordId, ...columnasPrecio }).from(prices)
      .where(inArray(prices.osmRecordId, claves)).orderBy(prices.id);
  return Map.groupBy(filas, (f) => f.clave!);
}

/** Añade horarios y precios por lotes; devuelve un lugar por clave, en el orden de las filas. */
async function completar(db: DbLectura, catalogo: Catalogo, filas: Fila[]): Promise<Map<string, Lugar>> {
  const unicas = new Map(filas.map((f) => [f.clave, f]));
  if (!unicas.size) return new Map();
  const claves = [...unicas.keys()];
  const h = await horarios(db, catalogo, claves);
  const p = await precios(db, catalogo, claves);
  return new Map([...unicas].map(([clave, { clave: _, ...datos }]) => [clave, {
    ...datos,
    catalogo,
    horarios: (h.get(clave) ?? []).map((x) => x.horario),
    precios: (p.get(clave) ?? []).map(({ clave: _, ...precio }): PrecioObservado => precio),
  }]));
}

const columnasPunto = (t: typeof places | typeof osmPlaces) => ({
  nombre: t.name, subcategoria: t.subcategory, municipio: t.municipalityCode, lat: t.lat, lon: t.lon, direccion: t.addressText,
});
const sirveDePunto = (t: typeof places | typeof osmPlaces, subcategorias: string[]) =>
  and(inArray(t.status, [...ESTADOS_DE_REFERENCIA]), inArray(t.subcategory, subcategorias), isNotNull(t.lat));

export class CatalogoRepositorio {
  constructor(
    private readonly db: DbLectura,
    private readonly catalogos: readonly Catalogo[] = CATALOGOS_HABILITADOS,
  ) {}

  async cargarCandidatos(filtro: Filtro): Promise<Lugar[]> {
    const { db } = this;
    const lugares: Lugar[] = [];
    if (this.catalogos.includes("principal")) {
      const filas = await db.select({ clave: places.id, ref: placeSources.recordId, etiqueta: placeSources.activityEvidence, ...columnas(places) }).from(places)
        .innerJoin(placeSources, and(eq(placeSources.placeId, places.id), placeSources.isAnchor))
        .where(condicion(places, filtro)).orderBy(placeSources.recordId);
      lugares.push(...(await completar(db, "principal", filas)).values());
    }
    if (this.catalogos.includes("osm")) {
      const filas = await db.select({ clave: osmPlaces.recordId, ref: osmPlaces.recordId, etiqueta: osmPlaces.activityEvidence, ...columnas(osmPlaces) }).from(osmPlaces)
        .where(condicion(osmPlaces, filtro)).orderBy(osmPlaces.recordId);
      lugares.push(...(await completar(db, "osm", filas)).values());
    }
    return lugares;
  }

  /** Proveedores de los datos con su licencia y atribución, para «Acerca de los datos». */
  async cargarProveedores() {
    return await this.db.select({
      id: dataSources.id, nombre: dataSources.name, edicion: dataSources.edition, consultado: dataSources.retrievedOn,
      licencia: dataSources.license, enlace: dataSources.licenseUrl, atribucion: dataSources.attribution,
    }).from(dataSources).orderBy(dataSources.name);
  }

  /** Intereses que cubre cada subcategoría, según el vocabulario del catálogo. */
  async cargarIntereses(): Promise<Map<string, string[]>> {
    const filas = await this.db.select({ subcategoria: categoryInterests.subcategory, interes: categoryInterests.interest })
      .from(categoryInterests);
    return new Map([...Map.groupBy(filas, (f) => f.subcategoria)].map(([s, suyas]) => [s, suyas.map((f) => f.interes)]));
  }

  /** Actividades que se pueden hacer en cada subcategoría, según el vocabulario del catálogo. */
  async cargarActividades(): Promise<Map<string, string[]>> {
    const filas = await this.db.select({ subcategoria: categoryActivities.subcategory, actividad: categoryActivities.activity })
      .from(categoryActivities);
    return new Map([...Map.groupBy(filas, (f) => f.subcategoria)].map(([s, suyas]) => [s, suyas.map((f) => f.actividad)]));
  }

  /** Lugares de esas subcategorías que pueden orientar (recomendables o contextuales), una consulta por catálogo. */
  async cargarPuntos(subcategorias: string[]): Promise<PuntoReferencia[]> {
    const { db } = this;
    const puntos: PuntoReferencia[] = [];
    // Un lugar habilitado siempre tiene nombre, categoría y municipio (restricciones del esquema); las coordenadas se filtran.
    const agregar = (catalogo: Catalogo, filas: { ref: string; nombre: string | null; subcategoria: string | null; municipio: string | null; lat: number | null; lon: number | null; direccion: string | null }[]) =>
      puntos.push(...filas.map((f) => ({ ...f, catalogo }) as PuntoReferencia));
    if (this.catalogos.includes("principal")) {
      agregar("principal", await db.select({ ref: placeSources.recordId, ...columnasPunto(places) }).from(places)
        .innerJoin(placeSources, and(eq(placeSources.placeId, places.id), placeSources.isAnchor))
        .where(sirveDePunto(places, subcategorias)));
    }
    if (this.catalogos.includes("osm")) {
      agregar("osm", await db.select({ ref: osmPlaces.recordId, ...columnasPunto(osmPlaces) }).from(osmPlaces)
        .where(sirveDePunto(osmPlaces, subcategorias)));
    }
    return puntos;
  }

  /**
   * Dirección, contactos y fuentes de los lugares que se van a devolver (por su ref, la del ancla): una consulta por
   * catálogo. No forma parte de los candidatos, que son muchos más.
   */
  async cargarFichas(lugares: Pick<Lugar, "ref" | "catalogo">[]): Promise<Map<string, FichaCruda>> {
    const { db } = this;
    const refsDe = (catalogo: Catalogo) =>
      this.catalogos.includes(catalogo) ? lugares.filter((l) => l.catalogo === catalogo).map((l) => l.ref) : [];
    const fichas = new Map<string, FichaCruda>();
    const agregar = (filas: (Omit<FichaCruda, "fuentes"> & { ref: string; fuente: string; consultado: Fuente["consultado"] })[]) => {
      for (const { ref, fuente, consultado, ...datos } of filas) {
        const ficha = fichas.get(ref) ?? { ...datos, fuentes: [] };
        fichas.set(ref, ficha);
        if (!ficha.fuentes.some((f) => f.id === fuente)) ficha.fuentes.push({ id: fuente, consultado });
      }
    };
    const principal = refsDe("principal");
    if (principal.length) {
      const ancla = alias(placeSources, "ancla");
      agregar(await db.select({ ref: ancla.recordId, direccion: places.addressText, contactos: places.contacts, fuente: placeSources.sourceId, consultado: dataSources.retrievedOn }).from(ancla)
        .innerJoin(places, eq(places.id, ancla.placeId))
        .innerJoin(placeSources, eq(placeSources.placeId, places.id))
        .innerJoin(dataSources, eq(dataSources.id, placeSources.sourceId))
        .where(inArray(ancla.recordId, principal))
        .orderBy(placeSources.sourceId));
    }
    const osm = refsDe("osm");
    if (osm.length) {
      agregar(await db.select({ ref: osmPlaces.recordId, direccion: osmPlaces.addressText, contactos: osmPlaces.contacts, fuente: dataSources.id, consultado: dataSources.retrievedOn }).from(osmPlaces)
        .innerJoin(dataSources, eq(dataSources.id, "osm"))
        .where(inArray(osmPlaces.recordId, osm)));
    }
    return fichas;
  }

  /**
   * Resuelve cualquier record_id de un lugar a su identidad vigente. La clave del resultado es la referencia pedida; las que
   * no existen (o son de un catálogo deshabilitado) no aparecen. Devuelve cualquier estado: quien llama decide qué usar.
   */
  async cargarPorRef(refs: string[]): Promise<Map<string, Lugar>> {
    const { db } = this;
    const resultado = new Map<string, Lugar>();
    const deOsm = refs.filter((r) => r.startsWith("osm:"));
    const delPrincipal = refs.filter((r) => !r.startsWith("osm:"));
    if (delPrincipal.length && this.catalogos.includes("principal")) {
      const ancla = alias(placeSources, "ancla");
      const filas = await db.select({ pedida: placeSources.recordId, clave: places.id, ref: ancla.recordId, etiqueta: ancla.activityEvidence, ...columnas(places) }).from(placeSources)
        .innerJoin(places, eq(places.id, placeSources.placeId))
        .innerJoin(ancla, and(eq(ancla.placeId, places.id), ancla.isAnchor))
        .where(inArray(placeSources.recordId, delPrincipal));
      const lugares = await completar(db, "principal", filas.map(({ pedida: _, ...f }) => f));
      for (const f of filas) resultado.set(f.pedida, lugares.get(f.clave)!);
    }
    if (deOsm.length && this.catalogos.includes("osm")) {
      const filas = await db.select({ clave: osmPlaces.recordId, ref: osmPlaces.recordId, etiqueta: osmPlaces.activityEvidence, ...columnas(osmPlaces) }).from(osmPlaces)
        .where(inArray(osmPlaces.recordId, deOsm));
      for (const [clave, lugar] of await completar(db, "osm", filas)) resultado.set(clave, lugar);
    }
    return resultado;
  }
}
