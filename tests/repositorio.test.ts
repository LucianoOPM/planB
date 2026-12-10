// Repositorio del catálogo (src/features/plan/repositorio.ts) y su cliente de solo lectura, sobre la base de pruebas con
// filas sintéticas. Se omite sin TEST_DATABASE_URL.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import { PLANTILLAS } from "@config/plantillas";
import { categories, categoryActivities, dataSources, openingHourDays, openingHours, openingHourSlots, osmPlaces, places, placeSources, prices } from "@db/schema";
import { crearDbLectura } from "@db/lectura";
import { semanaAFilas, type Semana } from "@db/semana";
import { ESTADOS_USO } from "@db/vocabularios";
import { esPuntoDeReferencia, SUBCATEGORIAS_DE_REFERENCIA } from "@plan/dominio/referencias";
import { CatalogoRepositorio, type Filtro } from "@plan/repositorio";
import { CatalogoServicio, PlanServicio } from "@plan/servicio";
import { guardaBasePruebas, vaciar } from "./fixtures-catalogo";

const url = process.env.TEST_DATABASE_URL;
const SEMANA: Semana = [[[540, 1080]], [], null, null, null, [[1200, 1560]], null];

describe.skipIf(!url)("PostgreSQL: lectura del catálogo (base de pruebas)", () => {
  if (url) guardaBasePruebas(url, process.env.DATABASE_URL);
  const escritura = drizzle({ connection: { url: url! } });
  const ejecutadas: string[] = [];
  const db = crearDbLectura({ url: url!, logger: { logQuery: (q) => void ejecutadas.push(q) } });
  const repositorio = new CatalogoRepositorio(db);
  const soloPrincipal = new CatalogoRepositorio(db, ["principal"]);
  const soloOsm = new CatalogoRepositorio(db, ["osm"]);
  const contar = async (f: () => Promise<unknown>) => { ejecutadas.length = 0; await f(); return ejecutadas.length; };

  const lugar = (id: string, o: Partial<typeof places.$inferInsert> = {}) => ({
    id, name: id, genericName: false, category: "cafe_postres", subcategory: "cafeteria_neveria", status: "recomendable" as const,
    statusReasons: ["subcategoria" as const], lat: 22.25, lon: -97.86, municipalityCode: "038", municipalityMethod: "poligono" as const, ...o,
  });
  const registro = (recordId: string, placeId: string, isAnchor = true) => {
    const [sourceId, externalId] = recordId.split(":") as [string, string];
    return { recordId, placeId, sourceId, externalId, isAnchor, recordStatus: "recomendable" as const, recordStatusReasons: [] };
  };
  const procedencia = (ref: string) => ({ sourceId: "sic", sourceRef: ref, sourceUrl: "https://ejemplo.invalid", checkedOn: "2026-12-05" });
  const match = { metodo: "identificador" as const } as never;
  const horario = async (ref: string, destino: { placeRecordId?: string; osmRecordId?: string }) => {
    const [fila] = await escritura.insert(openingHours).values({ ...destino, ...procedencia(ref), originalText: "texto", match }).returning({ id: openingHours.id });
    const { dias, franjas } = semanaAFilas(SEMANA);
    await escritura.insert(openingHourDays).values(dias.map((d) => ({ openingHourId: fila!.id, weekday: d.weekday, isClosed: d.is_closed })));
    await escritura.insert(openingHourSlots).values(franjas.map((f) => ({ openingHourId: fila!.id, weekday: f.weekday, opensAt: f.opens_at, closesAt: f.closes_at, closesNextDay: f.closes_next_day })));
  };

  beforeAll(async () => {
    await migrate(escritura, { migrationsFolder: "drizzle" });
    await vaciar(escritura);
    await escritura.insert(places).values([
      lugar("t-cafe", { addressText: "CALLE NINGUNO SN, ZONA CENTRO", contacts: { phone: [{ value: "8330000001", source_records: ["denue:t1"] }] } }),
      lugar("t-lejos", { lat: 22.4, lon: -97.94, municipalityCode: "003" }),
      lugar("t-museo", { category: "cultura", subcategory: "museo", addressText: "…." }),
      lugar("t-arcade", { category: "entretenimiento", subcategory: "arcade", status: "contextual" }),
      lugar("t-pend", { status: "pendiente" }),
      lugar("t-sin-coords", { lat: null, lon: null }),
    ]);
    await escritura.insert(placeSources).values([
      { ...registro("denue:t1", "t-cafe"), activityEvidence: "del ancla" },
      { ...registro("overture:t1b", "t-cafe", false), activityEvidence: "de otro registro" }, registro("denue:t2", "t-lejos"),
      registro("sic:t3", "t-museo"), registro("denue:t4", "t-arcade"), registro("denue:t5", "t-pend"), registro("denue:t6", "t-sin-coords"),
    ]);
    await escritura.insert(osmPlaces).values({ ...lugar("osm-t1", { category: "aire_libre", subcategory: "parque", addressText: "Av. del Parque 1" }), recordId: "osm:node/1", activityEvidence: "OSM leisure=park" });
    await escritura.update(dataSources).set({ retrievedOn: "2026-12-01" }).where(eq(dataSources.id, "denue"));
    // El horario cuelga del registro que NO es ancla; el precio, del ancla.
    await horario("h-cafe", { placeRecordId: "overture:t1b" });
    await horario("h-parque", { osmRecordId: "osm:node/1" });
    await escritura.insert(prices).values({ placeRecordId: "denue:t1", kind: "publicado", minCents: 5000, maxCents: 8000, unit: "persona", originalText: "$50 a $80", match, ...procedencia("p-cafe") });
  });
  afterAll(async () => {
    await vaciar(escritura);
    await escritura.$client.close();
    await db.$client.close();
  });

  const filtro: Filtro = { subcategorias: ["cafeteria_neveria", "arcade", "parque"] };
  const refs = async (f: Filtro, repo = repositorio) => (await repo.cargarCandidatos(f)).map((l) => l.ref);

  test("solo recomendables con coordenadas de las subcategorías pedidas, cada catálogo con su identidad", async () => {
    const lugares = await repositorio.cargarCandidatos(filtro);
    expect(lugares.map((l) => [l.ref, l.catalogo])).toEqual([["denue:t1", "principal"], ["denue:t2", "principal"], ["osm:node/1", "osm"]]);
    expect(lugares[0]).toMatchObject({ nombre: "t-cafe", categoria: "cafe_postres", subcategoria: "cafeteria_neveria", estado: "recomendable", lat: 22.25, lon: -97.86, municipio: "038" });
  });
  test("la etiqueta que justifica la actividad es la del ancla, o la del lugar OSM", async () => {
    expect((await repositorio.cargarCandidatos(filtro)).map((l) => l.etiqueta)).toEqual(["del ancla", null, "OSM leisure=park"]);
    const porRef = await repositorio.cargarPorRef(["overture:t1b", "osm:node/1"]);
    expect([porRef.get("overture:t1b")!.etiqueta, porRef.get("osm:node/1")!.etiqueta]).toEqual(["del ancla", "OSM leisure=park"]);
  });
  test("los contextuales solo entran en las subcategorías que los autorizan", async () => {
    expect(await refs({ ...filtro, contextuales: ["arcade"] }, soloPrincipal)).toEqual(["denue:t1", "denue:t2", "denue:t4"]);
  });
  test("municipio y caja acotan", async () => {
    expect(await refs({ ...filtro, municipio: "003" })).toEqual(["denue:t2"]);
    expect(await refs({ ...filtro, caja: { sur: 22.2, norte: 22.3, oeste: -97.9, este: -97.8 } }, soloPrincipal)).toEqual(["denue:t1"]);
  });
  test("un catálogo deshabilitado no se consulta", async () => {
    expect(await refs(filtro, soloOsm)).toEqual(["osm:node/1"]);
    expect(await contar(() => new CatalogoRepositorio(db, []).cargarCandidatos(filtro))).toBe(0);
  });
  test("horarios y precios de cualquier registro del lugar; sin datos quedan vacíos, nunca cerrado ni gratuito", async () => {
    const porNombre = new Map((await repositorio.cargarCandidatos(filtro)).map((l) => [l.nombre, l]));
    expect(porNombre.get("t-cafe")!.horarios).toEqual([{ fuente: "sic", consultado: "2026-12-05", semana: SEMANA }]);
    expect(porNombre.get("t-cafe")!.precios).toEqual([{ fuente: "sic", consultado: "2026-12-05", tipo: "publicado", minCentavos: 5000, maxCentavos: 8000, moneda: "MXN", unidad: "persona", condicion: null }]);
    expect(porNombre.get("osm-t1")!.horarios).toHaveLength(1);
    expect(porNombre.get("t-lejos")).toMatchObject({ horarios: [], precios: [] });
  });
  test("el número de consultas no depende de cuántos lugares haya (sin N+1)", async () => {
    const uno = await contar(() => soloPrincipal.cargarCandidatos({ subcategorias: ["museo"] }));
    const varios = await contar(() => soloPrincipal.cargarCandidatos({ subcategorias: ["museo", "cafeteria_neveria"] }));
    expect([uno, varios]).toEqual([3, 3]);
    expect(await contar(() => repositorio.cargarCandidatos(filtro))).toBe(6);
    expect(await contar(() => repositorio.cargarPorRef(["denue:t1", "sic:t3", "denue:t2", "osm:node/1"]))).toBe(6);
  });
  test("ninguna consulta cruza el catálogo principal con OSM", async () => {
    ejecutadas.length = 0;
    await repositorio.cargarCandidatos(filtro);
    await repositorio.cargarPorRef(["denue:t1", "osm:node/1"]);
    await repositorio.cargarPuntos(SUBCATEGORIAS_DE_REFERENCIA);
    await repositorio.cargarFichas([{ ref: "denue:t1", catalogo: "principal" }, { ref: "osm:node/1", catalogo: "osm" }]);
    // En SQL, las tablas van entre comillas; osm_record_id es una columna de las tablas de enriquecimiento.
    expect(ejecutadas.filter((q) => /"osm_places"/.test(q) && /"places"|"place_sources"/.test(q))).toEqual([]);
    expect(ejecutadas.length).toBeGreaterThan(0);
  });
  const principal = (ref: string) => ({ ref, catalogo: "principal" as const });
  const parque = { ref: "osm:node/1", catalogo: "osm" as const };
  test("la ficha reúne dirección, contactos y las fuentes distintas del lugar, con la fecha de consulta de cada fuente", async () => {
    const fichas = await repositorio.cargarFichas([principal("denue:t1"), principal("denue:t2"), parque]);
    expect(Object.fromEntries(fichas)).toEqual({
      "denue:t1": {
        direccion: "CALLE NINGUNO SN, ZONA CENTRO", contactos: { phone: [{ value: "8330000001", source_records: ["denue:t1"] }] },
        fuentes: [{ id: "denue", consultado: "2026-12-01" }, { id: "overture", consultado: null }],
      },
      "denue:t2": { direccion: null, contactos: {}, fuentes: [{ id: "denue", consultado: "2026-12-01" }] },
      "osm:node/1": { direccion: "Av. del Parque 1", contactos: {}, fuentes: [{ id: "osm", consultado: null }] },
    });
  });
  test("las fichas se piden con una consulta por catálogo, y ninguna sin lugares", async () => {
    expect(await contar(() => repositorio.cargarFichas([]))).toBe(0);
    expect(await contar(() => repositorio.cargarFichas([principal("denue:t1")]))).toBe(1);
    expect(await contar(() => repositorio.cargarFichas([...["denue:t1", "denue:t2", "sic:t3"].map(principal), parque]))).toBe(2);
  });
  test("los proveedores salen de data_sources, con su licencia, atribución y fecha de consulta", async () => {
    const proveedores = await repositorio.cargarProveedores();
    expect(proveedores.map((p) => p.id).sort()).toEqual(["alltheplaces", "denue", "osm", "overture", "sic"]);
    expect(proveedores.find((p) => p.id === "denue")).toMatchObject({
      consultado: "2026-12-01", licencia: "Términos de Libre Uso de la Información del INEGI", enlace: "https://www.inegi.org.mx/inegi/terminos.html",
    });
    expect(proveedores.find((p) => p.id === "osm")!.atribucion).toContain("OpenStreetMap contributors");
  });
  test("la lista de puntos de referencia usa subcategorías que existen en el vocabulario", async () => {
    const vocabulario = new Set((await escritura.select().from(categories)).map((c) => c.subcategory));
    expect(SUBCATEGORIAS_DE_REFERENCIA.filter((s) => !vocabulario.has(s))).toEqual([]);
  });
  test("dos referencias del mismo establecimiento resuelven al mismo lugar, con el ancla como identidad", async () => {
    const m = await repositorio.cargarPorRef(["overture:t1b", "denue:t1", "denue:t5", "osm:node/1", "denue:no-existe", "osm:node/999"]);
    expect([...m.keys()].sort()).toEqual(["denue:t1", "denue:t5", "osm:node/1", "overture:t1b"]);
    expect(m.get("overture:t1b")).toBe(m.get("denue:t1")!);
    expect(m.get("overture:t1b")!.ref).toBe("denue:t1");
    expect(m.get("overture:t1b")!.horarios).toHaveLength(1);
    expect(m.get("denue:t5")!.estado).toBe("pendiente"); // quien llama decide qué puede mostrar
    expect((await soloPrincipal.cargarPorRef(["denue:t1", "osm:node/1"])).has("osm:node/1")).toBe(false);
  });
  test("un punto de referencia no es lo mismo que un candidato a recomendar", async () => {
    await escritura.insert(places).values([
      lugar("t-biblioteca", { category: "cultura", subcategory: "biblioteca", status: "contextual" }),
      lugar("t-parque-pend", { category: "aire_libre", subcategory: "parque", status: "pendiente" }),
    ]);
    await escritura.insert(placeSources).values([registro("sic:t7", "t-biblioteca"), registro("denue:t8", "t-parque-pend")]);
    // La biblioteca contextual y el museo sirven de referencia; cafés, arcades y pendientes, no.
    const puntos = (repo: CatalogoRepositorio) => new CatalogoServicio(repo).puntosReferencia();
    expect((await puntos(repositorio)).map((p) => [p.ref, p.catalogo])).toEqual([["osm:node/1", "osm"], ["sic:t7", "principal"], ["sic:t3", "principal"]]);
    expect(await refs({ subcategorias: ["biblioteca"] })).toEqual([]);
    expect((await puntos(repositorio)).map((p) => [p.lat, p.lon, p.direccion])).toEqual([
      [22.25, -97.86, "Av. del Parque 1"], [22.25, -97.86, null], [22.25, -97.86, null],
    ]);
    expect((await puntos(soloOsm)).map((p) => p.ref)).toEqual(["osm:node/1"]);
  });
  test("el servicio arma una tanda con el repositorio real", async () => {
    // Domingo 2026-12-06: 09:00 en Monterrey, salida a las 12:00.
    const respuesta = await new PlanServicio(repositorio).generar({
      presupuesto: { pesos: 1000, modalidad: "total" }, personas: 2, menores: null,
      cuando: { modo: "indicada", fecha: "2026-12-06", minuto: 720 },
      origen: { tipo: "municipio", codigo: "038" }, maxMinutos: null, caminando: false, intereses: ["arte_cultura", "comer"], semilla: "s",
    }, new Date("2026-12-06T15:00:00Z"));
    if (respuesta.tipo !== "tanda") throw new Error(respuesta.tipo);
    expect(respuesta.planes).toHaveLength(3);
    const devueltos = new Set(respuesta.planes.flatMap((p) => p.actividades.map((a) => a.lugar.ref)));
    expect([...respuesta.fichas.keys()].sort()).toEqual([...devueltos].sort());
    expect(respuesta.fichas.get("denue:t1")).toMatchObject({ direccion: "ZONA CENTRO", contactos: [{ tipo: "phone", valor: "8330000001" }] });
    const [primero] = respuesta.planes;
    expect(primero!.actividades.map((a) => [a.ranura, a.lugar.ref])).toEqual([["exposicion", "sic:t3"], ["cafe", "denue:t1"]]);
    // El museo no tiene precio: el plan es válido, pero no se afirma que quepa.
    expect(primero!.evaluacion).toMatchObject({ valida: true, total: { economia: "incierto" } });
    for (const plan of respuesta.planes) expect(new Set(plan.actividades.map((a) => a.lugar.catalogo)).size).toBe(1);
  });
  // Al final: añade museos que cambiarían las pruebas anteriores.
  test("estado por estado, la consulta y el dominio admiten los mismos puntos", async () => {
    const museo = { category: "cultura", subcategory: "museo" };
    await escritura.insert(places).values(ESTADOS_USO.map((status) => lugar(`t-${status}`, { ...museo, status })));
    const pedidas = ESTADOS_USO.map((status) => `denue:${status}`);
    await escritura.insert(placeSources).values(ESTADOS_USO.map((status) => registro(`denue:${status}`, `t-${status}`)));
    const listados = new Set((await soloPrincipal.cargarPuntos(SUBCATEGORIAS_DE_REFERENCIA)).map((p) => p.ref));
    const porRef = await soloPrincipal.cargarPorRef(pedidas);
    expect(pedidas.filter((r) => listados.has(r))).toEqual(pedidas.filter((r) => esPuntoDeReferencia(porRef.get(r)!)));
  });
  test("las plantillas usan subcategorías y actividades del vocabulario del catálogo", async () => {
    const estados = new Map((await escritura.select().from(categories)).map((c) => [c.subcategory, c.defaultStatus]));
    const actividadesDe = Map.groupBy(await escritura.select().from(categoryActivities), (a) => a.subcategory);
    for (const ranura of PLANTILLAS.flatMap((p) => p.ranuras)) {
      const admitidas = [...ranura.subcategorias, ...(ranura.contextuales ?? [])];
      // Los templos son «pendiente» por defecto y solo entran los que tienen respaldo (ARQUITECTURA §3.1).
      expect(ranura.subcategorias.filter((s) => !["recomendable", "pendiente"].includes(estados.get(s)!))).toEqual([]);
      expect((ranura.contextuales ?? []).filter((s) => estados.get(s) !== "contextual")).toEqual([]);
      expect([...new Set(admitidas.flatMap((s) => (actividadesDe.get(s) ?? []).map((a) => a.activity)))].sort())
        .toEqual([...ranura.actividades].sort());
    }
  });
  test("las actividades de cada subcategoría salen del catálogo", async () => {
    const actividades = await repositorio.cargarActividades();
    expect([actividades.get("bar"), actividades.get("antro")]).toEqual([["tomar_algo"], ["bailar"]]);
  });
  test("los intereses de cada subcategoría salen del catálogo", async () => {
    expect((await repositorio.cargarIntereses()).get("museo")!.sort()).toEqual(["arte_cultura", "conocer_ciudad"]);
  });
  test("la conexión de la aplicación no puede escribir", async () => {
    const error = await db.delete(prices).then(() => null, (e) => e);
    expect(String(error?.cause?.message ?? error?.message)).toMatch(/read-only transaction/);
    expect(await escritura.$count(prices)).toBe(1);
  });
  test("cada consulta tiene un tiempo máximo", async () => {
    const corta = crearDbLectura({ url: url!, statementTimeoutMs: 200 });
    const error = await corta.execute(sql`select pg_sleep(2)`).then(() => null, (e) => e);
    expect(String(error?.cause?.message ?? error?.message)).toMatch(/statement timeout/);
    await corta.$client.close();
  });
});
