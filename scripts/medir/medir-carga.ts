// Solicitudes simultáneas a las Actions, por HTTP, contra el servidor compilado (o su contenedor) y el catálogo real. Mide; no comprueba nada
// ni forma parte de las pruebas.
//
// Requisitos: `bun run build` y PostgreSQL con el catálogo importado (DATABASE_URL o PG*, como la aplicación; Bun lee .env).
// Solo lectura: la aplicación y este script abren sesiones con default_transaction_read_only.
// Uso, desde la raíz: bun scripts/medir/medir-carga.ts [--docker] [una|rafagas|sondas|presion|puntos]. Sin escenarios, todo (unos 4 min).
// Con --docker el servidor es el servicio app de Compose: requiere `docker compose build app` (y no `bun run build`), la
// recrea por escenario con compose.medicion.yaml, usa el puerto 4321 y la deja retirada al terminar.
//
// Escenarios (cada uno con un servidor nuevo; los cupos y el plazo son los de src/config/carga.ts):
//   una      cada operación diez veces en serie
//   rafagas  N solicitudes de golpe: generar habitual, generar peor, alternativas pesadas y las tres Actions mezcladas
//   sondas   puntosReferencia y alternativas cada 100 ms mientras hay K solicitudes del peor generar
//   presion  16 clientes repitiendo el peor generar durante 15 s (los rechazados vuelven a los 500 ms), con sondas
//   puntos   puntosReferencia sola y mezclada con generar y alternativas
// Por escenario: atendidas y rechazadas con mediana, p95 y máximo; bloqueos del event loop; conexiones; memoria máxima y la
// respuesta después de retirar la carga. Las cifras dependen del equipo; el generador de carga corre en la misma máquina.
import { SQL } from "bun";
import { parse } from "devalue";
import { CARGA } from "@config/carga";
import { INTERESES } from "@config/entrada";
import { exigirConexion } from "@config/entorno";

const ESCENARIOS = ["una", "rafagas", "sondas", "presion", "puntos"] as const;
const DOCKER = process.argv.includes("--docker");
const pedidos = process.argv.slice(2).filter((p) => p !== "--docker");
const desconocido = pedidos.find((p) => !ESCENARIOS.includes(p as (typeof ESCENARIOS)[number]));
if (desconocido) throw new Error(`Escenario desconocido: ${desconocido}. Opciones: ${ESCENARIOS.join(", ")}`);
const elegido = (e: (typeof ESCENARIOS)[number]) => !pedidos.length || pedidos.includes(e);

exigirConexion(process.env);
if (!DOCKER && !(await Bun.file("dist/server/entry.mjs").exists())) throw new Error("Falta dist/: ejecuta antes `bun run build`.");

const monitor = new SQL({ url: process.env.DATABASE_URL || undefined, max: 1, connection: { default_transaction_read_only: "on" } });
const [{ base, soloLectura }] = await monitor`select current_database() as base, current_setting('transaction_read_only') as "soloLectura"`;
if (soloLectura !== "on") throw new Error("La sesión del script no es de solo lectura.");
const conexiones = async () =>
  (await monitor`select count(*)::int as total, count(*) filter (where state = 'active')::int as activas
    from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and backend_type = 'client backend'`)[0] as { total: number; activas: number };

type Nombre = "habitual" | "peor" | "alternativas" | "altPeor" | "puntos";
type Fila = { nombre: Nombre; ms: number; estado: "atendida" | "rechazada" | (string & {}) };
const operaciones = {} as Record<Nombre, [accion: string, entrada: unknown]>;
let url = "";

async function enviar(accion: string, entrada: unknown) {
  const t = performance.now();
  const r = await fetch(`${url}/_actions/${accion}`, {
    method: "POST", headers: { "content-type": "application/json", origin: url, connection: "close" }, body: JSON.stringify(entrada),
  });
  const texto = await r.text();
  return { ms: performance.now() - t, status: r.status, datos: r.ok ? parse(texto) : null };
}
async function pedir(nombre: Nombre): Promise<Fila> {
  const t = performance.now();
  try {
    const { ms, status, datos } = await enviar(...operaciones[nombre]);
    const completa = datos && (datos.puntos || datos.tipo === "tanda" || datos.tipo === "alternativas");
    return { nombre, ms, estado: completa ? "atendida" : status === 503 ? "rechazada" : (datos?.tipo ?? `HTTP ${status}`) };
  } catch (e) {
    return { nombre, ms: performance.now() - t, estado: (e as Error & { code?: string }).code ?? (e as Error).name };
  }
}

function resumen(titulo: string, filas: Fila[]) {
  const partes = [...Map.groupBy(filas, (f) => f.estado)].map(([estado, suyas]) => {
    const ms = suyas.map((f) => f.ms).sort((a, b) => a - b);
    const p = (q: number) => ms[Math.ceil(ms.length * q) - 1]!.toFixed(0);
    return `${estado} ${ms.length} (p50 ${p(0.5)}, p95 ${p(0.95)}, máx ${p(1)} ms)`;
  });
  console.log(`${titulo}: ${partes.join(" · ") || "sin solicitudes"}`);
}
const veces = (n: number, nombre: Nombre) => Array.from({ length: n }, () => nombre);
const aLaVez = async (titulo: string, nombres: Nombre[]) => {
  const filas = await Promise.all(nombres.map(pedir));
  resumen(titulo, filas);
  return filas;
};

/** Servidor en marcha: su reloj (para ubicar los latidos) y, al cerrarlo, lo que escribió y su memoria máxima. */
type Servidor = { ahora: () => Promise<number>; cerrar: () => Promise<{ salida: string; errores: string; memoria: string }> };
const mib = (bytes: number) => `${(bytes / 1048576).toFixed(0)} MiB`;

async function enEquipo(): Promise<Servidor> {
  const libre = Bun.serve({ port: 0, fetch: () => new Response() });
  const { port } = libre;
  await libre.stop(true);
  url = `http://127.0.0.1:${port}`;
  const proceso = Bun.spawn([process.execPath, "--no-install", "--preload", "./scripts/medir/latido.ts", "./dist/server/entry.mjs"], {
    env: { ...process.env, NODE_ENV: "production", HOST: "127.0.0.1", PORT: String(port) }, stdout: "pipe", stderr: "pipe",
  });
  const salida = new Response(proceso.stdout).text();
  const errores = new Response(proceso.stderr).text();
  return {
    ahora: async () => Date.now(),
    cerrar: async () => {
      proceso.kill();
      await proceso.exited;
      return { salida: await salida, errores: await errores, memoria: mib(proceso.resourceUsage()?.maxRSS ?? 0) };
    },
  };
}

const COMPOSE = ["docker", "compose", "-f", "compose.yaml", "-f", "scripts/medir/compose.medicion.yaml"];
async function orden(args: string[]) {
  const p = Bun.spawn(args, { stdout: "pipe", stderr: "pipe" });
  const [salida, errores, codigo] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  if (codigo) throw new Error(`${args.join(" ")}: ${errores}`);
  return { salida, errores };
}
const retirarApp = () => orden([...COMPOSE, "rm", "-sf", "app"]);
const enContenedor = async (sh: string) => (await orden([...COMPOSE, "exec", "-T", "app", "sh", "-c", sh])).salida;

async function enDocker(): Promise<Servidor> {
  url = "http://127.0.0.1:4321";
  await orden([...COMPOSE, "up", "-d", "--wait", "app"]);
  return {
    ahora: async () => Number(await enContenedor("date +%s%3N")),
    cerrar: async () => {
      // VmHWM del proceso de Bun (comparable al máximo de Windows) y pico de todo el contenedor, si el núcleo lo informa.
      const medida = await enContenedor("grep -h VmHWM $(grep -lx bun /proc/[0-9]*/comm | sed 's/comm$/status/'); cat /sys/fs/cgroup/memory.peak; true");
      const id = (await orden([...COMPOSE, "ps", "-q", "app"])).salida.trim();
      const registro = await orden(["docker", "logs", id]);
      await retirarApp();
      const proceso = Number(medida.match(/VmHWM:\s+(\d+)/)?.[1]) * 1024;
      const contenedor = Number(medida.match(/^\d+$/m)?.[0]);
      return { ...registro, memoria: `${mib(proceso)}${contenedor ? ` (contenedor ${mib(contenedor)})` : ""}` };
    },
  };
}

/** Servidor nuevo, calentado; mide durante `escenario` y comprueba la respuesta al retirar la carga. */
async function conServidor(escenario: () => Promise<unknown>, { preparar = true } = {}) {
  const ajenas = (await conexiones()).total;
  const servidor = await (DOCKER ? enDocker() : enEquipo());
  const pool = { total: 0, activas: 0 };
  let seguir = true, desde = 0, hasta = 0, vigilar: Promise<void> | undefined;
  let fin: Awaited<ReturnType<Servidor["cerrar"]>>;
  try {
    for (let i = 0; i < 200 && !(await fetch(url).then((r) => r.ok, () => false)); i++) await Bun.sleep(50);
    if (preparar) for (const n of Object.keys(operaciones) as Nombre[]) await pedir(n); // calentamiento
    vigilar = (async () => {
      while (seguir) {
        const ahora = await conexiones();
        pool.total = Math.max(pool.total, ahora.total - ajenas);
        pool.activas = Math.max(pool.activas, ahora.activas);
        await Bun.sleep(20);
      }
    })();
    desde = await servidor.ahora();
    await escenario();
    hasta = await servidor.ahora();
    if (preparar) {
      await Bun.sleep(1000);
      const despues = [];
      for (const n of ["habitual", "alternativas", "puntos"] as const) despues.push(await pedir(n));
      console.log(`   al retirar la carga: ${despues.map((f) => `${f.nombre} ${f.estado} ${f.ms.toFixed(0)} ms`).join(", ")}`);
    }
  } finally {
    seguir = false;
    await vigilar;
    fin = await servidor.cerrar();
  }
  if (!preparar) return;
  const bloqueos = fin.salida.split("\n").filter((l) => l.startsWith("latido ")).map((l) => l.split(" ").map(Number))
    .filter(([, cuando]) => cuando! >= desde && cuando! <= hasta + 100).map(([, , ms]) => ms!);
  const motivos = [...Map.groupBy(fin.errores.split("\n").filter(Boolean), (l) => l)].map(([l, x]) => `${l} ×${x.length}`);
  console.log(`   event loop: ${bloqueos.length ? `máx ${Math.max(...bloqueos)} ms, ${bloqueos.filter((b) => b >= 500).length} bloqueos ≥ 500 ms` : "sin bloqueos ≥ 40 ms"} · conexiones máx ${pool.total} (activas a la vez ${pool.activas}) · memoria máx ${fin.memoria}`);
  if (motivos.length) console.log(`   registro del servidor: ${motivos.join(" · ")}`);
}

/** Las solicitudes de cada operación se obtienen del propio servidor; la fecha es el primer sábado a dos días o más. */
async function prepararOperaciones() {
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Monterrey" });
  let fecha = "";
  for (let d = 2; !fecha; d++) {
    const iso = dia.format(new Date(Date.now() + d * 864e5));
    if (new Date(`${iso}T12:00:00Z`).getUTCDay() === 6) fecha = iso;
  }
  const memoria = { semilla: "medicion", generacion: 0, experiencias: [], anclas: [] };
  const cuando = (minuto: number) => ({ modo: "indicada", fecha, minuto });
  const habitual = {
    presupuesto: { pesos: 1000, modalidad: "total" }, personas: 2, origen: { tipo: "municipio", codigo: "038" }, cuando: cuando(720),
  };
  const pesado = {
    presupuesto: { pesos: 100_000, modalidad: "persona" }, personas: 20, menores: 20, intereses: [...INTERESES], maxMinutos: 720,
    origen: { tipo: "gps", lat: 22.25, lon: -97.86, radioKm: 50 }, cuando: cuando(180),
  };
  const comoPlan = (p: any) => ({ plantilla: p.plantilla, actividades: p.actividades.map((a: any) => ({ ranura: a.ranura, ref: a.lugar.ref })) });
  const generar = async (entrada: unknown) => {
    const r = await enviar("generar", entrada);
    if (r.datos?.tipo !== "tanda") throw new Error(`generar respondió ${r.datos?.tipo ?? r.status}`);
    return r;
  };

  const { datos: tanda } = await generar({ ...habitual, memoria });
  const [plan] = tanda.planes;
  const alternativas = { ...habitual, semilla: memoria.semilla, plan: comoPlan(plan), inicio: plan.inicio, ranura: plan.actividades[0].ranura };

  // Peor generar: la tanda más lenta al encadenar la memoria.
  let peor = { ms: 0, entrada: {} as unknown }, recordada: unknown = memoria;
  for (let i = 0; i < 21; i++) {
    const entrada = { ...pesado, memoria: recordada };
    const { ms, datos } = await generar(entrada);
    if (ms > peor.ms) peor = { ms, entrada };
    recordada = datos.memoria;
    if (!datos.planes.length) break;
  }

  // Alternativas más lentas: cada parada de un plan de cada forma, con las condiciones pesadas.
  const formas = new Map<string, ReturnType<typeof comoPlan>>();
  for (const minuto of [720, 1200]) {
    let previa: unknown = memoria;
    for (let i = 0; i < 20; i++) {
      const { datos } = await generar({ ...habitual, presupuesto: { pesos: 100_000, modalidad: "total" }, cuando: cuando(minuto), memoria: previa });
      for (const p of datos.planes) formas.set(`${p.plantilla}:${p.actividades.length}`, comoPlan(p));
      previa = datos.memoria;
      if (!datos.planes.length) break;
    }
  }
  let altPeor = { ms: 0, entrada: {} as unknown };
  for (const forma of formas.values()) {
    for (const { ranura } of forma.actividades) {
      const entrada = { ...pesado, semilla: memoria.semilla, plan: forma, inicio: { fecha, minuto: 180 }, ranura };
      const { ms } = await enviar("alternativas", entrada);
      if (ms > altPeor.ms) altPeor = { ms, entrada };
    }
  }

  Object.assign(operaciones, {
    habitual: ["generar", { ...habitual, memoria }], peor: ["generar", peor.entrada], alternativas: ["alternativas", alternativas],
    altPeor: ["alternativas", altPeor.entrada], puntos: ["puntosReferencia", {}],
  });
  console.log(`${DOCKER ? "Docker" : "equipo"} · base: ${base} (solo lectura) · cupos generar ${CARGA.simultaneas.generar}, alternativas ${CARGA.simultaneas.alternativas} · plazo ${CARGA.plazoCargaMs / 1000} s · fecha de las solicitudes ${fecha}`);
}

/** Clientes que repiten una operación durante `ms`; un rechazado vuelve a los 500 ms. */
async function sostener(ms: number, clientes: Partial<Record<Nombre, number>>, pausa = 0) {
  const fin = performance.now() + ms, filas: Fila[] = [];
  await Promise.all(Object.entries(clientes).flatMap(([nombre, n]) => Array.from({ length: n }, async () => {
    while (performance.now() < fin) {
      const fila = await pedir(nombre as Nombre);
      filas.push(fila);
      await Bun.sleep(fila.estado === "rechazada" ? 500 : pausa);
    }
  })));
  return filas;
}
const porOperacion = (filas: Fila[]) => {
  for (const [nombre, suyas] of Map.groupBy(filas, (f) => f.nombre)) resumen(`   ${nombre}`, suyas);
};

if (DOCKER) await retirarApp(); // para contar solo las conexiones ajenas
await conServidor(prepararOperaciones, { preparar: false });

if (elegido("una")) {
  console.log("== una a una");
  await conServidor(async () => {
    for (const nombre of Object.keys(operaciones) as Nombre[]) {
      const filas: Fila[] = [];
      for (let i = 0; i < 10; i++) filas.push(await pedir(nombre));
      resumen(`${nombre} ×10 en serie`, filas);
    }
  });
}
if (elegido("rafagas")) {
  console.log("== ráfagas");
  const rafagas: [Nombre, number[]][] = [["habitual", [5, 10, 20, 50]], ["peor", [2, 4, 8, 16, 32]], ["altPeor", [8, 32]]];
  for (const [nombre, tamanos] of rafagas) for (const n of tamanos) await conServidor(() => aLaVez(`${nombre} ×${n}`, veces(n, nombre)));
  await conServidor(async () => {
    console.log("10 generar habitual + 10 alternativas + 10 puntos:");
    porOperacion(await Promise.all([...veces(10, "habitual"), ...veces(10, "alternativas"), ...veces(10, "puntos")].map(pedir)));
  });
}
if (elegido("sondas")) {
  console.log("== sondas mientras hay K del peor generar");
  for (const k of [1, 4, 8]) {
    await conServidor(async () => {
      let ocupado = true;
      const pesadas = Promise.all(veces(k, "peor").map(pedir)).finally(() => (ocupado = false));
      const sondas: Promise<Fila>[] = [];
      while (ocupado) {
        sondas.push(pedir("puntos"), pedir("alternativas"));
        await Bun.sleep(100);
      }
      console.log(`K=${k}:`);
      porOperacion([...(await pesadas), ...(await Promise.all(sondas))]);
    });
  }
}
if (elegido("presion")) {
  console.log("== presión sostenida (15 s)");
  await conServidor(async () => {
    const [pesadas, ligeras] = await Promise.all([sostener(15_000, { peor: 16 }), sostener(15_000, { puntos: 1, alternativas: 1 }, 200)]);
    porOperacion([...pesadas, ...ligeras]);
  });
}
if (elegido("puntos")) {
  console.log("== puntosReferencia sola");
  for (const n of [10, 50, 200]) await conServidor(() => aLaVez(`puntos ×${n}`, veces(n, "puntos")));
  console.log("== 3 clientes de generar habitual y 3 de alternativas, 8 s, con N clientes de puntos");
  for (const n of [0, 5, 20, 50]) {
    await conServidor(async () => {
      console.log(`puntos ${n}:`);
      porOperacion(await sostener(8000, { habitual: 3, alternativas: 3, puntos: n }));
    });
  }
  console.log("== puntos mientras 4 clientes repiten el peor generar, 8 s");
  for (const n of [1, 20]) {
    await conServidor(async () => {
      console.log(`puntos ${n}:`);
      porOperacion(await sostener(8000, { peor: 4, puntos: n }));
    });
  }
}
await monitor.close();
