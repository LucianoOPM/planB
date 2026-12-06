// Cobertura real del enriquecimiento, leída de PostgreSQL (solo consultas de lectura). Distingue observaciones (filas)
// de establecimientos únicos: un lugar puede tener varias observaciones, de una o de varias fuentes.
// Uso: bun run enriquecer:cobertura   (imprime Markdown; usa la base de DATABASE_URL)
import { sql } from "drizzle-orm";
import { REFERENCIAS_ECONOMICAS, referenciasUsables } from "../../src/config/referencias-economicas";
import { db } from "../../src/db/client";

type Fila = Record<string, any>;
const consulta = async (q: ReturnType<typeof sql>): Promise<Fila[]> => [...(await db.execute(q))].map((x) => ({ ...x }));
const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(2)} %` : "—");
const tabla = (cab: string[], cuerpo: (string | number)[][]) => [`| ${cab.join(" | ")} |`, `|${cab.map((_, i) => (i ? "---:" : "---")).join("|")}|`, ...cuerpo.map((f) => `| ${f.join(" | ")} |`)].join("\n");

// Universo: catálogo principal y catálogo OSM (independiente). Cada observación se resuelve a su lugar por registro de origen.
const CTE = sql`
  with lugares as (
    select id, status, category, municipality_code, 'principal' as catalogo from places
    union all select id, status, category, municipality_code, 'osm' from osm_places),
  h as (select coalesce(s.place_id, o.id) as id, x.source_id, case when s.record_id is not null then 'principal' else 'osm' end as catalogo
    from opening_hours x left join place_sources s on s.record_id = x.place_record_id left join osm_places o on o.record_id = x.osm_record_id),
  p as (select coalesce(s.place_id, o.id) as id, x.source_id, case when s.record_id is not null then 'principal' else 'osm' end as catalogo
    from prices x left join place_sources s on s.record_id = x.place_record_id left join osm_places o on o.record_id = x.osm_record_id)`;

const catalogos = await consulta(sql`${CTE}
  select l.catalogo, count(*) as lugares, count(*) filter (where status = 'recomendable') as rec,
    count(*) filter (where id in (select id from h)) as con_horario, count(*) filter (where status = 'recomendable' and id in (select id from h)) as rec_con_horario,
    count(*) filter (where id in (select id from p)) as con_precio, count(*) filter (where status = 'recomendable' and id in (select id from p)) as rec_con_precio,
    (select count(*) from h where h.catalogo = l.catalogo) as obs_horarios, (select count(*) from p where p.catalogo = l.catalogo) as obs_precios
  from lugares l group by l.catalogo order by l.catalogo desc`);
const suma = (k: string) => catalogos.reduce((a, c) => a + Number(c[k]), 0);

const porFuente = await consulta(sql`
  select t.tipo, t.fuente, count(*) as observaciones, count(distinct t.id) as lugares, to_char(min(t.c), 'YYYY-MM-DD') as desde, to_char(max(t.c), 'YYYY-MM-DD') as hasta from (
    select 'horarios' as tipo, x.source_id as fuente, coalesce(s.place_id, o.id) as id, x.checked_on as c from opening_hours x
      left join place_sources s on s.record_id = x.place_record_id left join osm_places o on o.record_id = x.osm_record_id
    union all select 'precios', x.source_id, coalesce(s.place_id, o.id), x.checked_on from prices x
      left join place_sources s on s.record_id = x.place_record_id left join osm_places o on o.record_id = x.osm_record_id) t
  group by 1, 2 order by 1, 2`);

const porGrupo = (expr: ReturnType<typeof sql>) => consulta(sql`${CTE}
  select coalesce(${expr}, 'sin dato') as grupo, count(*) filter (where status = 'recomendable') as rec,
    count(*) filter (where status = 'recomendable' and l.id in (select id from h)) as con_horario,
    count(*) filter (where status = 'recomendable' and l.id in (select id from p)) as con_precio
  from lugares l left join municipalities m on m.code = l.municipality_code group by 1 having count(*) filter (where status = 'recomendable') > 0 order by 2 desc, 1`);
const [porMunicipio, porCategoria] = [await porGrupo(sql`m.name`), await porGrupo(sql`l.category`)];
const eventos = Number((await consulta(sql`select count(*) as n from events`))[0]!.n);

const fila = (g: Fila) => [g.grupo, g.rec, `${g.con_horario} (${pct(Number(g.con_horario), Number(g.rec))})`, `${g.con_precio} (${pct(Number(g.con_precio), Number(g.rec))})`];
const CAB = ["Grupo", "Recomendables", "Con horario", "Con precio específico"];
const cat = (c: Fila) => [c.catalogo === "principal" ? "Catálogo principal" : "Catálogo OSM", c.lugares, c.rec, c.obs_horarios, c.con_horario, c.rec_con_horario, pct(Number(c.rec_con_horario), Number(c.rec)), c.obs_precios, c.con_precio, c.rec_con_precio, pct(Number(c.rec_con_precio), Number(c.rec))];

console.log([
  "# Cobertura del enriquecimiento (PostgreSQL)", "",
  "Observaciones = filas; lugares únicos = establecimientos distintos (un lugar puede tener varias observaciones o de varias fuentes).", "",
  tabla(["Catálogo", "Lugares", "Recomendables", "Obs. horarios", "Lugares con horario", "Recomend. con horario", "% recomend.", "Obs. precios", "Lugares con precio", "Recomend. con precio", "% recomend. "],
    [...catalogos.map(cat), ["Total", suma("lugares"), suma("rec"), suma("obs_horarios"), suma("con_horario"), suma("rec_con_horario"), pct(suma("rec_con_horario"), suma("rec")), suma("obs_precios"), suma("con_precio"), suma("rec_con_precio"), pct(suma("rec_con_precio"), suma("rec"))]]), "",
  "## Por fuente", "",
  tabla(["Tipo", "Fuente", "Observaciones", "Lugares únicos", "Comprobada (checked_on)"], porFuente.map((f) => [f.tipo, f.fuente, f.observaciones, f.lugares, f.desde === f.hasta ? f.desde : `${f.desde} a ${f.hasta}`])), "",
  "## Recomendables por municipio (ambos catálogos)", "", tabla(CAB, porMunicipio.map(fila)), "",
  "## Recomendables por categoría (ambos catálogos)", "", tabla(CAB, porCategoria.map(fila)), "",
  "## Eventos y referencias económicas", "",
  `- Eventos disponibles: ${eventos}.`,
  `- Referencias económicas: ${REFERENCIAS_ECONOMICAS.entradas.length} en la configuración (${referenciasUsables("produccion").length} validadas y usables en producción).`,
].join("\n"));
await db.$client.close();
