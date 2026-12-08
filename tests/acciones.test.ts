// Flujo real de las Actions: compila la aplicación, arranca el servidor y le habla por HTTP. Un servidor lee la base
// de pruebas con filas sintéticas; el otro apunta a una base inalcanzable, así que todo lo que consultara fallaría.
// Se omite sin TEST_DATABASE_URL. Reescribe dist/.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { parse } from "devalue"; // dependencia de Astro: el formato en que responden sus Actions
import { eq, ne } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import { INTERESES } from "@config/entrada";
import { dataSources, interests, osmPlaces, places, placeSources } from "@db/schema";
import type { RespuestaAlternativas } from "@contratos/alternativas";
import type { RespuestaGenerar } from "@contratos/generar";
import type { RespuestaPuntosReferencia } from "@contratos/puntos-referencia";
import { guardaBasePruebas, vaciar } from "./fixtures-catalogo";
import { solicitudMayor } from "./fixtures-generar";

const url = process.env.TEST_DATABASE_URL;
const INALCANZABLE = "postgres://nadie:nada@127.0.0.1:1/sin_base_test";

type Servidor = { base: string; proceso: Bun.Subprocess<"ignore", "pipe", "pipe">; salida: Promise<string> };
const abiertos: Servidor[] = [];

async function arrancar(baseDeDatos: string): Promise<Servidor> {
  const libre = Bun.serve({ port: 0, fetch: () => new Response() });
  const { port } = libre;
  await libre.stop(true);
  const { PGDATABASE: _, ...heredado } = process.env;
  const proceso = Bun.spawn([process.execPath, "--no-install", "./dist/server/entry.mjs"], {
    env: { ...heredado, DATABASE_URL: baseDeDatos, NODE_ENV: "production", HOST: "127.0.0.1", PORT: String(port) },
    stdout: "pipe",
    stderr: "pipe",
  });
  const salida = Promise.all([new Response(proceso.stdout).text(), new Response(proceso.stderr).text()]).then((x) => x.join(""));
  const servidor = { base: `http://127.0.0.1:${port}`, proceso, salida };
  abiertos.push(servidor);
  for (let intento = 0; intento < 100; intento++) {
    if (await fetch(servidor.base).then((r) => r.ok, () => false)) return servidor;
    await Bun.sleep(100);
  }
  throw new Error("el servidor compilado no arrancó");
}

type Fallo = { code?: string; type?: string; message?: string; issues?: { path: (string | number)[]; params?: { motivo: string } }[] };

async function llamar<T = RespuestaGenerar>({ base }: Servidor, entrada: unknown, accion = "generar") {
  const respuesta = await fetch(`${base}/_actions/${accion}`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", origin: base },
    body: JSON.stringify(entrada),
  });
  const texto = await respuesta.text();
  return respuesta.ok
    ? { estado: respuesta.status, datos: parse(texto) as T, texto }
    : { estado: respuesta.status, fallo: JSON.parse(texto) as Fallo, texto };
}

async function tanda(servidor: Servidor, entrada: unknown) {
  const r = await llamar(servidor, entrada);
  if (r.datos?.tipo !== "tanda") throw new Error(r.texto);
  return r.datos;
}

const CAMPOS_LUGAR = ["categoria", "contactos", "direccion", "fuentes", "horarios", "lat", "lon", "municipio", "nombre", "ref", "subcategoria"];
const diaEnMonterrey = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Monterrey" });
const HOY = diaEnMonterrey.format(new Date());
const AYER = diaEnMonterrey.format(new Date(Date.now() - 864e5));
const FUTURA = diaEnMonterrey.format(new Date(Date.now() + 2 * 864e5));
const peticion = (o: object = {}) => ({
  presupuesto: { pesos: 1000, modalidad: "total" }, personas: 2, origen: { tipo: "municipio", codigo: "038" },
  cuando: { modo: "propuesta", fecha: FUTURA }, ...o,
});

describe.skipIf(!url)("Actions sobre el servidor compilado", () => {
  if (url) guardaBasePruebas(url, process.env.DATABASE_URL);
  const escritura = drizzle({ connection: { url: url! } });
  let conBase: Servidor;
  let sinBase: Servidor;

  const lugar = (id: string, category: string, subcategory: string, o: Partial<typeof places.$inferInsert> = {}) => ({
    id, name: id, genericName: false, category, subcategory, status: "recomendable" as const, statusReasons: ["subcategoria" as const],
    lat: 22.25, lon: -97.86, municipalityCode: "038", municipalityMethod: "poligono" as const, ...o,
  });
  const registro = (recordId: string, placeId: string, isAnchor = true) => {
    const [sourceId, externalId] = recordId.split(":") as [string, string];
    return { recordId, placeId, sourceId, externalId, isAnchor, recordStatus: "recomendable" as const, recordStatusReasons: [] };
  };

  beforeAll(async () => {
    await migrate(escritura, { migrationsFolder: "drizzle" });
    await vaciar(escritura);
    const catalogo = [
      lugar("a-museo1", "cultura", "museo", { addressText: "CALLE NINGUNO SN, ZONA CENTRO", contacts: { phone: [{ value: "8330000001", source_records: ["denue:a0"] }] } }),
      lugar("a-museo2", "cultura", "museo"),
      lugar("a-cafe1", "cafe_postres", "cafeteria_neveria"), lugar("a-cafe2", "cafe_postres", "cafeteria_neveria"),
      lugar("a-comida1", "comida", "restaurante"), lugar("a-comida2", "comida", "restaurante"),
      lugar("a-bar1", "vida_nocturna", "bar"), lugar("a-parque1", "aire_libre", "parque"),
      lugar("a-pendiente", "aire_libre", "parque", { status: "pendiente" }),
    ];
    await escritura.insert(places).values(catalogo);
    await escritura.insert(placeSources).values([
      ...catalogo.map((l, i) => registro(`denue:a${i}`, l.id)),
      registro("overture:a7b", "a-parque1", false),
    ]);
    await escritura.update(dataSources).set({ retrievedOn: "2026-12-01" }).where(eq(dataSources.id, "denue"));
    await escritura.insert(osmPlaces).values({
      ...lugar("a-osm", "aire_libre", "parque"), recordId: "osm:node/901", activityEvidence: "OSM leisure=park",
    });

    const compilacion = Bun.spawnSync([process.execPath, "run", "build"], {
      env: { ...process.env, NODE_ENV: "production", ASTRO_TELEMETRY_DISABLED: "1" },
    });
    if (compilacion.exitCode !== 0) throw new Error(compilacion.stderr.toString());
    conBase = await arrancar(url!);
    sinBase = await arrancar(INALCANZABLE);
  }, 180_000);

  afterAll(async () => {
    for (const { proceso } of abiertos) proceso.kill();
    await vaciar(escritura);
    await escritura.$client.close();
  });

  const PARQUE = "denue:a7";
  const conjuntos = (planes: { actividades: { lugar: { ref: string } }[] }[]) =>
    planes.map((p) => p.actividades.map((a) => a.lugar.ref).sort().join());

  test("generación inicial y «Generar más» reenviando la memoria devuelta", async () => {
    const primera = await tanda(conBase, peticion());
    expect(primera.planes).toHaveLength(3);
    expect(primera.motivo).toBeNull();
    expect(primera.memoria).toMatchObject({ generacion: 1 });
    expect(primera.memoria.experiencias).toHaveLength(3);

    const segunda = await tanda(conBase, peticion({ memoria: primera.memoria }));
    expect(segunda.planes.length).toBeGreaterThan(0);
    expect(conjuntos(segunda.planes).filter((c) => conjuntos(primera.planes).includes(c))).toEqual([]);
    expect(segunda.memoria).toMatchObject({ semilla: primera.memoria.semilla, generacion: 2 });
    expect(segunda.memoria.experiencias.slice(0, 3)).toEqual(primera.memoria.experiencias);
    expect(segunda.memoria.experiencias).toHaveLength(3 + segunda.planes.length);
  });

  test("el DTO lleva solo lo público", async () => {
    const r = await tanda(conBase, peticion());
    expect(Object.keys(r).sort()).toEqual(["memoria", "motivo", "planes", "pocaVariedad", "tipo"]);
    const [plan] = r.planes;
    expect(Object.keys(plan!).sort()).toEqual(["actividades", "hallazgos", "inicio", "plantilla", "total"]);
    const [actividad] = plan!.actividades;
    expect(Object.keys(actividad!).sort()).toEqual(["costo", "distanciaM", "lugar", "ranura", "tiempo"]);
    expect(Object.keys(actividad!.lugar).sort()).toEqual(CAMPOS_LUGAR);
    // Tal como llega tras serializarse: la ficha sale del catálogo y no hay referencias económicas activas.
    for (const { lugar: l, costo } of r.planes.flatMap((p) => p.actividades)) {
      // El parque denue:a7 reúne además un registro de Overture, sin fecha de consulta.
      const denue = { id: "denue", consultado: "2026-12-01" };
      expect(l.fuentes).toEqual(l.ref.startsWith("osm:") ? [{ id: "osm", consultado: null }]
        : l.ref === PARQUE ? [denue, { id: "overture", consultado: null }] : [denue]);
      expect([l.direccion, l.contactos]).toEqual(l.ref === "denue:a0" ? ["ZONA CENTRO", [{ tipo: "phone", valor: "8330000001" }]] : [null, []]);
      expect(costo.referencia).toBeNull();
    }
  });

  test("«hoy, desde ahora» empieza hoy según el reloj del servidor", async () => {
    const r = await llamar(conBase, peticion({ cuando: { modo: "hoy_ahora" } }));
    expect(r.estado).toBe(200);
    // De madrugada puede no haber ningún plan: sigue siendo una tanda, y lo que salga empieza hoy.
    expect(r.datos).toMatchObject({ tipo: "tanda" });
    for (const plan of (r.datos as { planes: { inicio: { fecha: string } }[] }).planes) expect(plan.inicio.fecha).toBe(HOY);
  });

  test.each([PARQUE, "overture:a7b"])("punto de referencia %s: las coordenadas las pone el servidor", async (ref) => {
    const r = await tanda(conBase, peticion({ origen: { tipo: "punto", ref } }));
    expect(r.planes.length).toBeGreaterThan(0);
    for (const plan of r.planes) expect(plan.actividades[0]!.distanciaM).toBe(0);
  });

  test.each([
    ["un lugar pendiente", "denue:a8"],
    ["un restaurante, que no sirve de referencia", "denue:a4"],
    ["una referencia que no existe", "denue:nada"],
  ])("punto de referencia con %s: punto_no_disponible", async (_, ref) => {
    expect((await llamar(conBase, peticion({ origen: { tipo: "punto", ref } }))).datos).toEqual({ tipo: "punto_no_disponible" });
  });

  test("$0 solo con gratuidad: el parque de OSM, «Sin costo previsto»", async () => {
    const r = await tanda(conBase, peticion({ presupuesto: { pesos: 0, modalidad: "total" } }));
    expect(conjuntos(r.planes)).toEqual(["osm:node/901"]);
    expect(r.planes[0]!.actividades[0]!.costo.estado).toBe("sin_costo_previsto");
    expect(r.motivo).toBe("agotado");
  });

  test("tanda vacía, límite de memoria y fuera de cobertura son respuestas distintas, no errores", async () => {
    const vacia = await tanda(conBase, peticion({ origen: { tipo: "municipio", codigo: "003" } }));
    expect(vacia).toMatchObject({ planes: [], motivo: "agotado" });

    const memoria = { semilla: "s", generacion: 20, experiencias: [], anclas: [] };
    expect(await tanda(conBase, peticion({ memoria }))).toMatchObject({ planes: [], motivo: "limite_de_memoria", memoria });

    const lejos = await llamar(conBase, peticion({ origen: { tipo: "gps", lat: 19.43, lon: -99.13 } }));
    expect(lejos).toMatchObject({ estado: 200, datos: { tipo: "fuera_de_cobertura" } });
  });

  test("los intereses del contrato son los del vocabulario del catálogo, salvo los dos ocultos", async () => {
    const claves = (await escritura.select().from(interests)).map((x) => x.key).filter((k) => k !== "deporte" && k !== "eventos");
    expect(claves.sort()).toEqual([...INTERESES].sort());
  });

  test.each([
    ["una hora indicada de ayer", { modo: "indicada", fecha: AYER, minuto: 720 }],
    ["una fecha sin hora de ayer", { modo: "propuesta", fecha: AYER }],
    ["una fecha sin hora de hoy", { modo: "propuesta", fecha: HOY }],
  ])("%s: hora_expirada con estado 200, sin consultar la base", async (_, cuando) => {
    const r = await llamar(sinBase, peticion({ cuando }));
    expect(r.estado).toBe(200);
    expect(r.datos).toEqual({ tipo: "hora_expirada" });
  });

  test("una memoria inventada no relaja las restricciones ni añade candidatos", async () => {
    const experiencias = [{ plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: "denue:a8" }] }];
    const memoria = { semilla: "s", generacion: 1, experiencias, anclas: ["denue:a8"] };
    const r = await tanda(conBase, peticion({ presupuesto: { pesos: 0, modalidad: "total" }, memoria }));
    expect(conjuntos(r.planes)).toEqual(["osm:node/901"]);
  });

  test.each([[60, 0], [59, 1]])(
    "la solicitud válida más grande (%i experiencias) llega al servicio: no la corta el límite de cuerpo",
    async (experiencias, planes) => {
      const r = await tanda(conBase, peticion(solicitudMayor(experiencias)));
      expect(r.motivo).toBe("limite_de_memoria");
      expect(r.planes).toHaveLength(planes);
    },
  );

  test("los errores de validación no devuelven los valores enviados ni detalles del servidor", async () => {
    const fuera = await llamar(sinBase, peticion({ origen: { tipo: "gps", lat: 922.2512345, lon: -97.8612345 } }));
    const roto = await fetch(`${sinBase.base}/_actions/generar`, {
      method: "POST", headers: { "content-type": "application/json", origin: sinBase.base }, body: '{"lat":22.2512345,"lon":',
    });
    expect([fuera.estado, roto.status]).toEqual([400, 400]);
    expect(fuera.texto + (await roto.text())).not.toMatch(/22\.2|97\.8|stack|node_modules|dist\//);
  });

  test.each([
    ["sin personas", { personas: undefined }, "personas"],
    ["presupuesto negativo", { presupuesto: { pesos: -1, modalidad: "total" } }, "presupuesto.pesos"],
    ["un día que no existe", { cuando: { modo: "propuesta", fecha: "2026-12-32" } }, "cuando.fecha"],
    ["memoria desmedida", { memoria: { semilla: "s", generacion: 21, experiencias: [], anclas: [] } }, "memoria.generacion"],
    ["datos de un punto enviados por el cliente", { origen: { tipo: "punto", ref: PARQUE, lat: 1, lon: 1 } }, "origen"],
    ["un total enviado por el cliente", { total: 0 }, ""],
    ["una referencia con un byte nulo", { origen: { tipo: "punto", ref: "denue:\u0000" } }, "origen.ref"],
  ])("%s: solicitud inválida, rechazada antes de consultar la base", async (_, o, ruta) => {
    const r = await llamar(sinBase, peticion(o));
    expect(r.estado).toBe(400);
    expect(r.fallo!.type).toBe("AstroActionInputError");
    expect(r.fallo!.issues![0]!.path.join(".")).toBe(ruta);
  });

  test("el motivo de una regla propia llega al cliente", async () => {
    const r = await llamar(sinBase, peticion({ menores: 3 }));
    expect(r.fallo!.issues![0]).toMatchObject({ path: ["menores"], params: { motivo: "supera_personas" } });
  });

  // La isla se renderiza en el servidor: si un hook tocara `window` al renderizar, la página no saldría.
  test("`/` es el planificador, renderizado en el servidor; las superficies técnicas no existen en producción", async () => {
    const r = await fetch(sinBase.base);
    const html = await r.text();
    expect(r.status).toBe(200);
    expect(html).toContain("<title>Plan B</title>");
    // Sin saber aún la ubicación: la cabecera la ofrece y no hay formulario.
    expect(html).toContain("Sin ubicación");
    expect(html).toContain("¿Desde dónde?");
    expect(html).not.toContain("Condiciones de la búsqueda (JSON)");
    for (const ruta of ["comprobacion", "muestra"]) expect((await fetch(`${sinBase.base}/${ruta}`)).status).toBe(404);
  });

  test("«Acerca de los datos» se renderiza en el servidor desde data_sources", async () => {
    const r = await fetch(`${conBase.base}/acerca-de-los-datos`);
    const html = await r.text();
    expect(r.status).toBe(200);
    expect(html).toContain("Fuente: INEGI, Directorio Estadístico Nacional");
    expect(html).toContain('href="https://www.openstreetmap.org/copyright"');
    expect(html).toContain('href="https://opendatacommons.org/licenses/odbl/1-0/"');
    expect(html).toContain("Pendiente de confirmar");
  });

  test("sin base, «Acerca de los datos» lo dice sin detalles del servidor", async () => {
    const r = await fetch(`${sinBase.base}/acerca-de-los-datos`);
    const html = await r.text();
    expect(r.status).toBe(503);
    expect(html).toContain("No pudimos cargar las fuentes");
    expect(html).not.toMatch(/127\.0\.0\.1|sin_base_test|select |node_modules/);
  });

  test("la página aplica el tema antes de los estilos y precarga la fuente local; la muestra de componentes no existe", async () => {
    const html = await (await fetch(sinBase.base)).text();
    const guion = html.indexOf('localStorage.getItem("tema")');
    expect(guion).toBeGreaterThan(-1);
    expect(guion).toBeLessThan(html.search(/<style|<link rel="stylesheet"/));
    expect(html).toContain('aria-label="Apariencia"');
    const precarga = /<link rel="preload" href="(\/_astro\/fonts\/[^"]+\.woff2)"/.exec(html)?.[1];
    const fuente = await fetch(sinBase.base + precarga);
    expect([fuente.status, (await fuente.arrayBuffer()).byteLength]).toEqual([200, 60612]);
    expect(html).not.toContain("fonts.googleapis.com");
    expect((await fetch(`${sinBase.base}/muestra`)).status).toBe(404);
  });

  test("los estilos compilados cambian de tema sin light-dark(), con el sistema y con la elección manual", async () => {
    const html = await (await fetch(sinBase.base)).text();
    const css = await (await fetch(sinBase.base + /<link rel="stylesheet" href="([^"]+\.css)"/.exec(html)?.[1])).text();
    expect(css).not.toContain("light-dark(");
    // El fondo oscuro de DESIGN §13, bajo la elección manual y bajo el sistema sin elección.
    expect(css).toMatch(/data-tema=oscuro\]\)\{[^}]*--color-fondo:oklch\(21\.38%/);
    expect(css).toMatch(/@media \(prefers-color-scheme:dark\)\{[^{]*:not\(\[data-tema\]\)\)\{[^}]*--color-fondo:oklch\(21\.38%/);
  });

  const PLAN = { plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: "denue:a0" }, { ranura: "cafe", ref: "denue:a2" }] };
  const consulta = (o: object = {}) => ({ ...peticion(), semilla: "s", plan: PLAN, inicio: { fecha: FUTURA, minuto: 660 }, ranura: "cafe", ...o });
  const pedirAlternativas = (servidor: Servidor, entrada: unknown) => llamar<RespuestaAlternativas>(servidor, entrada, "alternativas");

  test("alternativas: planes completos con la parada cambiada, igual al repetir la consulta", async () => {
    const r = await pedirAlternativas(conBase, consulta());
    if (r.datos?.tipo !== "alternativas") throw new Error(r.texto);
    expect(Object.keys(r.datos).sort()).toEqual(["alternativas", "motivo", "tipo"]);
    expect(r.datos.motivo).toBe("agotado");
    expect(conjuntos(r.datos.alternativas)).toEqual(["denue:a0,denue:a3"]);
    const [plan] = r.datos.alternativas;
    expect(Object.keys(plan!).sort()).toEqual(["actividades", "hallazgos", "inicio", "mismaActividad", "plantilla", "total"]);
    expect(Object.keys(plan!.actividades[0]!.lugar).sort()).toEqual(CAMPOS_LUGAR);
    expect(plan!.actividades[0]!.lugar).toMatchObject({ ref: "denue:a0", direccion: "ZONA CENTRO", fuentes: [{ id: "denue", consultado: "2026-12-01" }] });
    expect(plan!.mismaActividad).toBe(true);
    expect((await pedirAlternativas(conBase, consulta())).texto).toBe(r.texto);
  });

  test("de un plan recién generado, con su semilla e inicio, sin efectos sobre «Generar más»", async () => {
    const { memoria, planes } = await tanda(conBase, peticion());
    const antes = await tanda(conBase, peticion({ memoria }));
    for (const { plantilla, inicio, actividades } of planes) {
      const plan = { plantilla, actividades: actividades.map((a) => ({ ranura: a.ranura, ref: a.lugar.ref })) };
      const r = await pedirAlternativas(conBase, consulta({ semilla: memoria.semilla, plan, inicio, ranura: plan.actividades[0]!.ranura }));
      expect(r.datos).toMatchObject({ tipo: "alternativas" });
    }
    expect(await tanda(conBase, peticion({ memoria }))).toEqual(antes);
  });

  test.each([
    ["fuera_de_cobertura", { origen: { tipo: "gps", lat: 19.43, lon: -99.13 } }],
    ["punto_no_disponible", { origen: { tipo: "punto", ref: "denue:a8" } }],
    ["plan_no_disponible", { plan: { ...PLAN, actividades: [{ ranura: "exposicion", ref: "denue:nada" }, PLAN.actividades[1]] } }],
  ])("alternativas responde %s con estado 200", async (tipo, o) => {
    const r = await pedirAlternativas(conBase, consulta(o));
    expect(r.estado).toBe(200);
    expect(r.datos).toEqual({ tipo } as never);
  });

  test.each([
    ["de hora indicada", { modo: "indicada", fecha: AYER, minuto: 0 }],
    ["de «hoy, desde ahora»", { modo: "hoy_ahora" }],
  ])("un plan %s de hace más de 12 horas: hora_expirada, sin consultar la base", async (_, cuando) => {
    const r = await pedirAlternativas(sinBase, consulta({ cuando, inicio: { fecha: AYER, minuto: 0 } }));
    expect(r.estado).toBe(200);
    expect(r.datos).toEqual({ tipo: "hora_expirada" });
  });

  test.each([
    ["la memoria", { memoria: { semilla: "s", generacion: 0, experiencias: [], anclas: [] } }, ""],
    ["sin semilla", { semilla: undefined }, "semilla"],
    ["un inicio que no concuerda", { inicio: { fecha: FUTURA, minuto: 720 } }, "inicio"],
    ["un inicio futuro de «hoy, desde ahora»", { cuando: { modo: "hoy_ahora" } }, "inicio"],
    ["una ranura que el plan no tiene", { ranura: "comida" }, "ranura"],
  ])("alternativas con %s: solicitud inválida, rechazada antes de consultar la base", async (_, o, ruta) => {
    const r = await pedirAlternativas(sinBase, consulta(o));
    expect(r.estado).toBe(400);
    expect(r.fallo!.type).toBe("AstroActionInputError");
    expect(r.fallo!.issues![0]!.path.join(".")).toBe(ruta);
  });

  const pedirPuntos = (servidor: Servidor, entrada: unknown = {}) => llamar<RespuestaPuntosReferencia>(servidor, entrada, "puntosReferencia");
  const listados = async () => {
    const r = await pedirPuntos(conBase);
    if (!r.datos) throw new Error(r.texto);
    return r.datos.puntos;
  };
  const origenAceptado = async (ref: string) => (await llamar(conBase, peticion({ origen: { tipo: "punto", ref } }))).datos?.tipo;

  test("puntosReferencia: la lista completa, ordenada y solo con lo público", async () => {
    const r = await pedirPuntos(conBase);
    expect(r.estado).toBe(200);
    expect(Object.keys(r.datos!)).toEqual(["puntos"]);
    // Sin el parque pendiente ni cafés, restaurantes o bares; ordenados por nombre.
    expect(r.datos!.puntos.map((p) => p.ref)).toEqual(["denue:a0", "denue:a1", "osm:node/901", "denue:a7"]);
    expect(r.datos!.puntos[0]).toStrictEqual({
      ref: "denue:a0", nombre: "a-museo1", subcategoria: "museo", municipio: "038", lat: 22.25, lon: -97.86, direccion: "ZONA CENTRO",
    });
    for (const p of r.datos!.puntos) expect(Object.keys(p).sort()).toEqual(["direccion", "lat", "lon", "municipio", "nombre", "ref", "subcategoria"]);
    expect((await pedirPuntos(conBase)).texto).toBe(r.texto);
  });

  test("todo punto listado es un origen que `generar` acepta; el que está fuera de cobertura no se lista", async () => {
    await escritura.insert(places).values(lugar("a-lejos", "cultura", "biblioteca", { status: "contextual", lat: 19.43, lon: -99.13 }));
    try {
      await escritura.insert(placeSources).values(registro("sic:lejos", "a-lejos"));
      const puntos = await listados();
      expect(puntos.map((p) => p.ref)).not.toContain("sic:lejos");
      expect(puntos.length).toBeGreaterThan(0);
      for (const { ref } of puntos) expect([ref, await origenAceptado(ref)]).toEqual([ref, "tanda"]);
    } finally {
      await escritura.delete(places).where(eq(places.id, "a-lejos"));
    }
  });

  test("un punto que deja de ser elegible tras cargar la lista: `generar` lo rechaza y ya no se lista", async () => {
    expect((await listados()).map((p) => p.ref)).toContain("denue:a1");
    try {
      await escritura.update(places).set({ status: "pendiente" }).where(eq(places.id, "a-museo2"));
      expect(await origenAceptado("denue:a1")).toBe("punto_no_disponible");
      expect((await listados()).map((p) => p.ref)).not.toContain("denue:a1");
    } finally {
      await escritura.update(places).set({ status: "recomendable" }).where(eq(places.id, "a-museo2"));
    }
  });

  test("sin ningún punto elegible, la lista sale vacía con estado 200", async () => {
    try {
      await escritura.update(places).set({ status: "pendiente" });
      await escritura.update(osmPlaces).set({ status: "pendiente" });
      expect(await pedirPuntos(conBase)).toMatchObject({ estado: 200, datos: { puntos: [] } });
    } finally {
      await escritura.update(places).set({ status: "recomendable" }).where(ne(places.id, "a-pendiente"));
      await escritura.update(osmPlaces).set({ status: "recomendable" });
    }
  });

  test.each([
    ["una clave de más", { texto: "parque" }],
    ["nulo", null],
    ["un arreglo", []],
    ["sin cuerpo", undefined],
  ])("puntosReferencia con %s: solicitud inválida, rechazada antes de consultar la base", async (_, entrada) => {
    const r = await llamar(sinBase, entrada, "puntosReferencia");
    expect(r.estado).toBe(400);
    expect(r.fallo!.type).toBe("AstroActionInputError");
  });

  test("un fallo del repositorio es un error genérico, sin la consulta ni las coordenadas, tampoco en el registro", async () => {
    const r = await llamar(sinBase, peticion({ origen: { tipo: "gps", lat: 22.2512345, lon: -97.8612345 } }));
    expect(r.estado).toBe(500);
    expect(r.fallo).toMatchObject({ code: "INTERNAL_SERVER_ERROR", message: "No pudimos generar planes." });
    expect(r.texto).not.toMatch(/select|22\.2|97\.8|127\.0\.0\.1|nadie/i);
    const otra = await pedirAlternativas(sinBase, consulta({ origen: { tipo: "gps", lat: 22.2512345, lon: -97.8612345 } }));
    expect(otra.estado).toBe(500);
    expect(otra.fallo).toMatchObject({ code: "INTERNAL_SERVER_ERROR", message: "No pudimos consultar alternativas." });
    expect(otra.texto).not.toMatch(/select|22\.2|97\.8|127\.0\.0\.1|nadie/i);
    const puntos = await pedirPuntos(sinBase);
    expect(puntos.estado).toBe(500);
    expect(puntos.fallo).toMatchObject({ code: "INTERNAL_SERVER_ERROR", message: "No pudimos cargar los puntos de referencia." });
    expect(puntos.texto).not.toMatch(/select|places|127\.0\.0\.1|nadie|sin_base|node_modules|dist\//i);
    sinBase.proceso.kill();
    const registro = await sinBase.salida;
    expect(registro).toContain("generar:");
    expect(registro).toContain("alternativas:");
    expect(registro).toContain("puntosReferencia:");
    expect(registro).not.toMatch(/select|22\.2|97\.8|nadie/i);
  }, 30_000);

  const SATURADO = "Hay muchas solicitudes en este momento. Intenta de nuevo en unos segundos.";

  /**
   * Bloquea en la base de pruebas la tabla de intereses: una solicitud que los pida queda a medio cargar, con su cupo
   * ocupado. Devuelve cómo soltarla; PostgreSQL la suelta solo si la prueba se cuelga.
   */
  async function bloquearIntereses() {
    const reservada = await escritura.$client.reserve();
    let suelta = false;
    const soltar = async () => {
      if (suelta) return;
      suelta = true;
      try {
        await reservada.unsafe("rollback");
      } finally {
        reservada.release();
      }
    };
    try {
      await reservada.unsafe("begin");
      await reservada.unsafe("set local idle_in_transaction_session_timeout = '15s'");
      await reservada.unsafe("lock table category_interests in access exclusive mode");
    } catch (e) {
      await soltar();
      throw e;
    }
    return soltar;
  }
  async function esperandoBloqueo(cuantas: number) {
    for (let intento = 0; intento < 150; intento++) {
      const [fila] = await escritura.$client.unsafe("select count(*)::int as n from pg_locks where relation = 'category_interests'::regclass and not granted");
      if (fila.n === cuantas) return;
      await Bun.sleep(20);
    }
    throw new Error("las solicitudes no llegaron a esperar el bloqueo: " + cuantas);
  }
  const cuatro = <T>(pedir: () => Promise<T>) => Array.from({ length: 4 }, pedir);

  test("saturación por Action: 4 de generar y 8 de alternativas, independientes, y el servicio se recupera", async () => {
    const propio = await arrancar(url!);
    const conInteres = () => llamar(propio, peticion({ intereses: ["comer"] }));
    const alternativaConInteres = () => pedirAlternativas(propio, consulta({ intereses: ["comer"] }));
    let soltar = await bloquearIntereses();
    try {
      const enVuelo = cuatro(conInteres);
      await esperandoBloqueo(4);
      const quinta = await conInteres();
      expect(quinta.estado).toBe(503);
      expect(quinta.fallo).toMatchObject({ code: "SERVICE_UNAVAILABLE", message: SATURADO });
      expect(quinta.texto).not.toMatch(/planes|memoria|semilla|select|category/i); // ni resultado parcial ni detalles
      expect((await pedirAlternativas(propio, consulta())).estado).toBe(200);
      expect((await pedirPuntos(propio)).estado).toBe(200);
      await soltar();
      for (const r of await Promise.all(enVuelo)) expect(r.datos).toMatchObject({ tipo: "tanda" });
      expect((await conInteres()).datos).toMatchObject({ tipo: "tanda" });

      // Dos rondas: si la primera no liberara sus ocho cupos, la segunda no entraría.
      for (let ronda = 0; ronda < 2; ronda++) {
        soltar = await bloquearIntereses();
        const otras = Array.from({ length: 8 }, alternativaConInteres);
        // El pool es de 5: cinco esperan el bloqueo y las otras tres, ya admitidas, una conexión.
        await esperandoBloqueo(5);
        await Bun.sleep(200);
        const novena = await alternativaConInteres();
        expect(novena.estado).toBe(503);
        expect(novena.fallo).toMatchObject({ code: "SERVICE_UNAVAILABLE", message: SATURADO });
        // Con alternativas llena, generar entra: espera conexión en vez de rechazarse.
        const generacion = llamar(propio, peticion());
        await Bun.sleep(100);
        await soltar();
        expect((await generacion).estado).toBe(200);
        for (const r of await Promise.all(otras)) expect(r.datos).toMatchObject({ tipo: "alternativas" });
      }
    } finally {
      await soltar();
    }
    propio.proceso.kill();
    const registro = await propio.salida;
    expect(registro).toContain("generar: saturado");
    expect(registro).toContain("alternativas: saturado");
    expect(registro).not.toMatch(/select|comer|038/i);
  }, 30_000);

  test("un cliente que se va conserva su cupo mientras su consulta sigue, y lo libera al terminar", async () => {
    const propio = await arrancar(url!);
    const conInteres = () => llamar(propio, peticion({ intereses: ["comer"] }));
    let soltar = await bloquearIntereses();
    try {
      const control = new AbortController();
      const abandonada = fetch(propio.base + "/_actions/generar", {
        method: "POST", signal: control.signal, headers: { "content-type": "application/json", origin: propio.base },
        body: JSON.stringify(peticion({ intereses: ["comer"] })),
      }).then((r) => String(r.status), (e: Error) => e.name);
      await esperandoBloqueo(1);
      control.abort();
      expect(await abandonada).toBe("AbortError");
      await Bun.sleep(200);
      const otras = Array.from({ length: 3 }, conInteres);
      await esperandoBloqueo(4);
      expect((await conInteres()).estado).toBe(503);
      await soltar();
      for (const r of await Promise.all(otras)) expect(r.estado).toBe(200);

      soltar = await bloquearIntereses();
      const despues = cuatro(conInteres);
      await esperandoBloqueo(4); // las cuatro entran: la abandonada ya liberó el suyo
      await soltar();
      for (const r of await Promise.all(despues)) expect(r.estado).toBe(200);
    } finally {
      await soltar();
    }
    propio.proceso.kill();
    expect(await propio.salida).toContain("generar: desconectado");
  }, 30_000);

  test("un cuerpo de más de 64 KB se rechaza sin llegar al contrato", async () => {
    const r = await llamar(conBase, peticion({ relleno: "x".repeat(70_000) }));
    expect(r.estado).toBe(413);
  });
});
