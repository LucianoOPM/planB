// Reglas puras de consolidación. Se prueban en tests/consolidar.test.ts.
// Solo se fusionan coincidencias altas sin contradicciones; nada se promedia ni se inventa.
import { createHash } from "node:crypto";
import { clasificar, decidirEstado, SUBCATEGORIAS, type Estado } from "../normalizar/catalogo";
import { distanciaM, normalizarTelefono, normalizarTexto, normalizarUrl, relacionCategoria, type Rec } from "../deduplicar/comparar";

export type Registro = Rec & {
  categoria_original: { codigo: string | null; etiqueta: string | null };
  intereses: string[];
  actividades: { clave: string; tipo: string; evidencia: string }[];
  motivos_estado: string[];
  municipio_metodo: string | null;
  direccion: Rec["direccion"] & { colonia: string | null };
  horario_fuente: string | null;
  licencia: string;
  atribucion: string;
};

export type Par = {
  id: string; ambito: string; id_a: string; id_b: string; fuente_a: string; fuente_b: string; nivel: string; distancia_m: number | null;
  evidencias: { nombre: { similitud: number }; categoria: string; [k: string]: unknown }; motivos: string[];
};

/** Prioridad de fuente por campo (menor = preferida). */
const PRIORIDAD = {
  ancla: ["denue", "sic", "overture"],
  nombre: ["sic", "overture", "denue"],
  categoria: ["sic", "denue", "overture"],
  coordenadas: ["denue", "sic", "overture"],
  direccion: ["denue", "sic", "overture"],
  sitio_web: ["sic", "overture", "denue"],
};
const rango = (orden: string[], r: Registro) => orden.indexOf(r.fuente);
const confianza = (r: Registro) => (typeof r.extra?.confidence === "number" ? r.extra.confidence : 0);
/** Ordena por prioridad de fuente; dentro de Overture, mayor confianza; desempate por id (determinista). */
const ordenar = (orden: string[], rs: Registro[]) =>
  [...rs].sort((a, b) => rango(orden, a) - rango(orden, b) || confianza(b) - confianza(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

// ---------- Licencias ----------

const LICENCIAS_OVERTURE = new Set(["CDLA-Permissive-2.0", "Apache-2.0", "CC0-1.0"]);

/** Licencias por registro. Overture: las de cada dataset de `extra.sources`. */
export const licenciasRegistro = (r: Registro): string[] =>
  r.fuente === "overture" ? [...new Set<string>((r.extra?.sources ?? []).map((s: { license: string }) => s.license))].sort() : [r.licencia];

/** Solo DENUE (términos INEGI), SIC (uso libre citando) y Overture con licencias permisivas sin datos OSM pueden fusionarse. */
export function licenciaCompatible(r: Registro): boolean {
  if (r.fuente === "denue") return r.licencia.startsWith("Términos de Libre Uso de la Información del INEGI");
  // El texto vigente es el de data_sources y LICENCIAS.md; «Datos abiertos del SIC» es el de los archivos normalizados antes del 2026-12-06.
  if (r.fuente === "sic") return /^(Uso de los datos del SIC|Datos abiertos del SIC)/.test(r.licencia);
  if (r.fuente !== "overture") return false; // OSM (ODbL) nunca se fusiona
  const fuentes: { dataset: string; license: string }[] = r.extra?.sources ?? [];
  return fuentes.length > 0 && fuentes.every((s) => LICENCIAS_OVERTURE.has(s.license) && !/openstreetmap|osm/i.test(s.dataset));
}

// ---------- Aristas ----------

/** Palabras que distinguen una dependencia o unidad dentro del mismo sitio (oficina, bodega, sala VIP, turno). */
const DEPENDENCIA = new Set(["oficina", "oficinas", "bodega", "almacen", "entrenamiento", "vip", "turno", "matutino", "vespertino", "nocturno"]);
const dependencias = (nombre: string | null) => new Set(normalizarTexto(nombre).split(" ").filter((t) => DEPENDENCIA.has(t)));

/**
 * Motivo por el que un par alto no se usa para fusionar, o null si es consolidable.
 * Internos de una misma fuente: se exige nombre equivalente (similitud 1) y categoría no solo «compatible»,
 * porque la fuente ya los registró como unidades distintas.
 */
export function motivoNoConsolidable(p: Par, a: Registro, b: Registro): string | null {
  if (p.nivel !== "alta") return `nivel_${p.nivel}`;
  if (a.estado_uso === "excluido" || b.estado_uso === "excluido") return "registro_excluido";
  if (!licenciaCompatible(a) || !licenciaCompatible(b)) return "licencia_incompatible";
  const da = dependencias(a.nombre), db = dependencias(b.nombre);
  if ([...da].some((t) => !db.has(t)) || [...db].some((t) => !da.has(t))) return "dependencia_distinta";
  if (a.fuente === b.fuente && (p.evidencias.nombre.similitud < 1 || p.evidencias.categoria === "compatible")) return "interno_insuficiente";
  return null;
}

// ---------- Grupos ----------

/** Contradicciones de un grupo conectado por aristas consolidables. Vacío = se puede fusionar. */
export function contradiccionesGrupo(miembros: Registro[], enlazados: (a: string, b: string) => boolean): string[] {
  const c = new Set<string>();
  for (let i = 0; i < miembros.length; i++) for (let j = i + 1; j < miembros.length; j++) {
    const a = miembros[i], b = miembros[j];
    if (a.fuente === b.fuente && !enlazados(a.id, b.id)) c.add(`misma_fuente_sin_enlace_${a.fuente}`);
    if (a.categoria && b.categoria && relacionCategoria(a, b) === "incompatible") c.add("categorias_incompatibles");
    if (a.municipio_cve && b.municipio_cve && a.municipio_cve !== b.municipio_cve) c.add("municipios_distintos");
  }
  return [...c].sort();
}

/** ID estable: depende solo del registro ancla (prioridad de fuente y luego id), no del orden de lectura. */
export function idLugar(miembros: Registro[], prefijo = "lugar"): { id: string; ancla: string } {
  const ancla = ordenar(PRIORIDAD.ancla, miembros)[0].id;
  return { id: `${prefijo}-${createHash("sha256").update(ancla).digest("hex").slice(0, 16)}`, ancla };
}

// ---------- Selección de campos ----------

const MOTIVOS_CATEGORIA = new Set(["categoria_ruidosa_overture", "clasificacion_dudosa_overture", "categoria_ambigua",
  "sin_actividad_publica", "templo_sin_respaldo_patrimonial"]);
const MOTIVOS_UBICACION = new Set(["sin_coordenadas", "fuera_de_zona"]);
const categoriaFiable = (r: Registro) => r.categoria !== null && !r.motivos_estado.some((m) => MOTIVOS_CATEGORIA.has(m));

type Procedencia = { registro: string; fuente: string };
const de = (r: Registro): Procedencia => ({ registro: r.id, fuente: r.fuente });

export type Conflicto = { campo: string; detalle: string; valores: { registro: string; valor: unknown }[] };

export function seleccionar(miembros: Registro[]) {
  const conflictos: Conflicto[] = [];
  const procedencia: Record<string, Procedencia | Procedencia[] | null> = {};

  // Nombre: el de mayor prioridad que no sea genérico; si todos lo son, el de mayor prioridad.
  const porNombre = ordenar(PRIORIDAD.nombre, miembros.filter((r) => r.nombre));
  const rNombre = porNombre.find((r) => !r.nombre_generico) ?? porNombre[0] ?? null;
  procedencia.nombre = rNombre && de(rNombre);

  // Categoría: la de mayor prioridad sin motivos de categoría; si no hay, la de mayor prioridad con categoría.
  const porCat = ordenar(PRIORIDAD.categoria, miembros.filter((r) => r.categoria));
  const rCat = porCat.find(categoriaFiable) ?? porCat[0] ?? null;
  procedencia.categoria = rCat && de(rCat);
  const cats = new Set(porCat.map((r) => r.categoria)), subs = new Set(porCat.map((r) => `${r.categoria}/${r.subcategoria}`));
  if (subs.size > 1) conflictos.push({ campo: cats.size > 1 ? "categoria" : "subcategoria", detalle: "las fuentes clasifican distinto; se usa la seleccionada",
    valores: porCat.map((r) => ({ registro: r.id, valor: `${r.categoria}/${r.subcategoria}` })) });

  // Coordenadas: de un solo registro dentro del polígono municipal, por prioridad de fuente; nunca se promedian.
  const conPunto = miembros.filter((r) => r.lat !== null && r.lon !== null);
  const rCoord = ordenar(PRIORIDAD.coordenadas, conPunto.filter((r) => r.municipio_metodo === "poligono"))[0]
    ?? ordenar(PRIORIDAD.coordenadas, conPunto.filter((r) => r.municipio_cve))[0]
    ?? ordenar(PRIORIDAD.coordenadas, conPunto)[0] ?? null; // fuera de zona: se conserva el punto, el motivo sigue pendiente
  procedencia.coordenadas = rCoord && de(rCoord);
  if (rCoord) {
    const lejos = conPunto.filter((r) => distanciaM(rCoord as { lat: number; lon: number }, r as { lat: number; lon: number }) > 100);
    if (lejos.length) conflictos.push({ campo: "coordenadas", detalle: "puntos a más de 100 m del seleccionado",
      valores: conPunto.map((r) => ({ registro: r.id, valor: [r.lat, r.lon] })) });
  }

  // Dirección estructurada: DENUE primero.
  const rDir = ordenar(PRIORIDAD.direccion, miembros.filter((r) => r.direccion.texto))[0] ?? null;
  procedencia.direccion = rDir && de(rDir);

  // Sitio web: SIC, Overture, DENUE; conflicto si hay dominios distintos.
  const conWeb = ordenar(PRIORIDAD.sitio_web, miembros.filter((r) => r.sitio_web));
  procedencia.sitio_web = conWeb[0] ? de(conWeb[0]) : null;
  const dominios = new Set(conWeb.map((r) => normalizarUrl(r.sitio_web)?.clave ?? r.sitio_web));
  if (dominios.size > 1) conflictos.push({ campo: "sitio_web", detalle: "sitios distintos; se conservan todos en los registros de origen",
    valores: conWeb.map((r) => ({ registro: r.id, valor: r.sitio_web })) });

  // Teléfonos y redes: unión sin duplicados, cada valor con los registros que lo aportan.
  const unir = (lista: (r: Registro) => string[], clave: (v: string) => string | null) => {
    const m = new Map<string, { valor: string; registros: string[] }>();
    for (const r of ordenar(PRIORIDAD.nombre, miembros)) for (const v of lista(r)) {
      const k = clave(v) ?? v;
      const e = m.get(k) ?? m.set(k, { valor: v, registros: [] }).get(k)!;
      if (!e.registros.includes(r.id)) e.registros.push(r.id);
    }
    return [...m.values()];
  };
  const telefonos = unir((r) => r.telefonos, normalizarTelefono);
  const redes = unir((r) => r.redes, (v) => normalizarUrl(v)?.clave ?? null);

  // Actividades: unión por clave conservando tipo y evidencia de cada registro.
  const actividades = miembros.flatMap((r) => r.actividades.map((a) => ({ ...a, registro: r.id })))
    .sort((a, b) => a.clave.localeCompare(b.clave) || a.registro.localeCompare(b.registro));

  return {
    nombre: rNombre?.nombre ?? null,
    nombre_generico: rNombre?.nombre_generico ?? true,
    categoria: rCat?.categoria ?? null,
    subcategoria: rCat?.subcategoria ?? null,
    intereses: rCat ? [...rCat.intereses] : [],
    actividades,
    lat: rCoord?.lat ?? null,
    lon: rCoord?.lon ?? null,
    municipio_cve: rCoord?.municipio_cve ?? null,
    municipio_metodo: rCoord?.municipio_metodo ?? null,
    direccion: rDir ? rDir.direccion : null,
    telefonos,
    sitio_web: conWeb[0]?.sitio_web ?? null,
    redes,
    procedencia,
    conflictos,
    rCat,
    rCoord,
  };
}

// ---------- Excepciones de calidad versionadas (excepciones.ts) ----------

export type Excepcion = { registro: string; nombre: string; evidencia: string } & (
  | { accion: "excluir" | "pendiente"; motivo: string }
  | { accion: "reclasificar"; destino: string }
  | { accion: "quitar_sitio_web"; sitio_web: string }
);
export type Fusion = { registros: string[]; evidencia: string };

const MOTIVOS_SUBCATEGORIA = new Set(Object.values(SUBCATEGORIAS).map((s) => s.motivoPendiente).filter(Boolean));

/** Aplica una excepción a su registro. Falla si el registro cambió en la fuente (nombre o sitio web distintos). */
export function aplicarExcepcion(r: Registro, e: Excepcion): Registro {
  if (r.id !== e.registro) throw new Error(`Excepción de ${e.registro} aplicada a ${r.id}`);
  if (r.nombre !== e.nombre) throw new Error(`${r.id}: el nombre cambió («${r.nombre}» ≠ «${e.nombre}»); revisar la excepción`);
  if (r.estado_uso === "excluido") throw new Error(`${r.id}: ya está excluido por la normalización; la excepción sobra`);
  switch (e.accion) {
    case "excluir": return { ...r, estado_uso: "excluido", motivos_estado: [e.motivo] };
    case "pendiente": return { ...r, estado_uso: "pendiente", motivos_estado: [e.motivo, ...(r.estado_uso === "pendiente" ? r.motivos_estado : [])] };
    case "quitar_sitio_web":
      if (r.sitio_web !== e.sitio_web) throw new Error(`${r.id}: el sitio web cambió («${r.sitio_web}»); revisar la excepción`);
      return { ...r, sitio_web: null };
    case "reclasificar": {
      // Conserva los motivos ajenos a la categoría (ubicación, nombre, fuente); el estado se decide con la regla de la normalización.
      const ajenos = r.estado_uso === "pendiente"
        ? r.motivos_estado.filter((m) => m !== "subcategoria" && !MOTIVOS_CATEGORIA.has(m) && !MOTIVOS_SUBCATEGORIA.has(m)) : [];
      const mapeo = { destino: e.destino };
      const est = decidirEstado({ mapeo, ubicacion: "ok", motivoNombre: null, nombre: null, pendientesFuente: ajenos });
      return { ...r, ...clasificar(mapeo, `excepcion:${e.destino}`), estado_uso: est.estado, motivos_estado: est.motivos } as Registro;
    }
  }
}

/** Motivos por los que una fusión confirmada no se puede aplicar (vacío = válida). */
export function problemasFusion(miembros: Registro[], maxDistanciaM = 500): string[] {
  const p = new Set<string>();
  if (miembros.length < 2) p.add("menos_de_dos_registros");
  for (const r of miembros) {
    if (r.fuente === "osm") p.add("osm_independiente");
    if (r.estado_uso === "excluido") p.add("registro_excluido");
    if (!licenciaCompatible(r)) p.add("licencia_incompatible");
  }
  for (let i = 0; i < miembros.length; i++) for (let j = i + 1; j < miembros.length; j++) {
    const a = miembros[i], b = miembros[j];
    if (a.municipio_cve !== b.municipio_cve) p.add("municipios_distintos");
    if (relacionCategoria(a, b) === "incompatible") p.add("categorias_incompatibles");
    if (a.lat !== null && b.lat !== null && distanciaM(a as { lat: number; lon: number }, b as { lat: number; lon: number }) > maxDistanciaM) p.add("demasiado_lejos");
  }
  return [...p].sort();
}

// ---------- Estado de uso ----------

/**
 * Reevalúa los motivos de cada registro frente a los valores seleccionados. Un motivo solo se resuelve
 * si otro registro aporta la evidencia que faltaba; aparecer en varias fuentes no basta.
 */
export function estadoLugar(miembros: Registro[], sel: ReturnType<typeof seleccionar>): { estado: Estado; motivos: string[]; resueltos: string[] } {
  const pendientes = new Set<string>(), resueltos = new Set<string>();
  const oficial = miembros.some((r) => r.fuente === "denue" || r.fuente === "sic");
  for (const r of miembros) for (const m of r.motivos_estado) {
    if (r.estado_uso !== "pendiente") continue;
    let queda: boolean;
    if (MOTIVOS_UBICACION.has(m)) queda = !sel.rCoord?.municipio_cve;
    else if (m === "nombre_generico") queda = sel.nombre_generico;
    else if (m === "confianza_baja") queda = !oficial && miembros.every((x) => x.motivos_estado.includes("confianza_baja"));
    // Se resuelve solo si la categoría seleccionada viene de un registro sin motivos de categoría.
    else if (MOTIVOS_CATEGORIA.has(m)) queda = !(sel.rCat && categoriaFiable(sel.rCat));
    else queda = true; // posible_no_publico y cualquier otro: nunca se resuelven por fusión
    (queda ? pendientes : resueltos).add(m);
  }
  for (const m of pendientes) resueltos.delete(m);
  // Orden de aparición (miembros por id): un lugar de un solo registro conserva la precedencia de la normalización.
  if (pendientes.size) return { estado: "pendiente", motivos: [...pendientes], resueltos: [...resueltos].sort() };
  if (!sel.rCat) throw new Error(`Lugar sin categoría ni motivo pendiente: ${miembros.map((r) => r.id).join(", ")}`);
  const s = SUBCATEGORIAS[`${sel.rCat.categoria}/${sel.rCat.subcategoria}`];
  if (s.estado === "pendiente") {
    // Solo el respaldo patrimonial del SIC habilita un templo (misma regla que la normalización).
    if (sel.rCat.motivos_estado.includes("respaldo_patrimonial_sic")) return { estado: "recomendable", motivos: ["respaldo_patrimonial_sic"], resueltos: [...resueltos].sort() };
    return { estado: "pendiente", motivos: [s.motivoPendiente ?? "subcategoria"], resueltos: [...resueltos].sort() };
  }
  return { estado: s.estado, motivos: ["subcategoria"], resueltos: [...resueltos].sort() };
}
