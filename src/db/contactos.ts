// Contrato de `places.contacts` y `osm_places.contacts` (JSONB). PostgreSQL solo comprueba la forma externa (objeto cuyos
// valores son listas de objetos con `value` de texto no vacío, y a lo sumo un sitio web principal); este validador comprueba
// el resto y lo ejecuta el importador.
//
//   {}                                         → sin contactos (nunca null)
//   { "phone": [{ "value": "+528330000001", "source_records": ["denue:1"] }],
//     "website": [{ "value": "https://a.mx", "source_records": ["overture:x"], "primary": true }] }
//
// - La clave es el tipo (TIPOS_CONTACTO); cada tipo trae una lista no vacía y sin valores repetidos.
// - El valor se guarda como lo declaró la fuente (sin normalizar). La detección de duplicados normalizados (teléfono, URL)
//   la hace el importador al construir la lista; aquí solo se rechaza el valor idéntico repetido.
// - Catálogo principal: `source_records` es obligatorio y lista los registros del propio lugar que aportan el valor.
//   OSM: la clave no existe (el único registro es el propio lugar).
// - `primary: true` marca, solo en `website`, el sitio seleccionado por la consolidación (a lo sumo uno por lugar). Los demás
//   sitios se conservan sin marca. Debe coincidir con la fila `sitio_web` de place_field_sources (lo comprueba el importador).
import { TIPOS_CONTACTO, type TipoContacto } from "./vocabularios";

export type Contacto = { value: string; source_records?: string[]; primary?: true };
export type Contactos = Partial<Record<TipoContacto, Contacto[]>>;

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/**
 * Devuelve los contactos si cumplen el contrato; si no, lanza un error que dice dónde.
 * `registros`: registros que pertenecen al lugar (catálogo principal); `null` para OSM, donde `source_records` no existe.
 */
export function validarContactos(x: unknown, registros: ReadonlySet<string> | null): Contactos {
  if (!esObjeto(x)) throw new Error("contacts debe ser un objeto ({} si no hay contactos)");
  let principales = 0;
  for (const [tipo, lista] of Object.entries(x)) {
    if (!(TIPOS_CONTACTO as readonly string[]).includes(tipo)) throw new Error(`contacts.${tipo}: tipo de contacto no admitido`);
    if (!Array.isArray(lista) || !lista.length) throw new Error(`contacts.${tipo}: debe ser una lista no vacía (omitir la clave si no hay valores)`);
    const vistos = new Set<string>();
    for (const c of lista) {
      if (!esObjeto(c)) throw new Error(`contacts.${tipo}: cada elemento debe ser un objeto`);
      for (const k of Object.keys(c)) if (!["value", "source_records", "primary"].includes(k)) throw new Error(`contacts.${tipo}: propiedad «${k}» no admitida`);
      if (typeof c.value !== "string" || !c.value.trim()) throw new Error(`contacts.${tipo}: «value» debe ser un texto no vacío`);
      if (vistos.has(c.value)) throw new Error(`contacts.${tipo}: valor repetido «${c.value}»`);
      vistos.add(c.value);
      if (registros === null) {
        if ("source_records" in c) throw new Error(`contacts.${tipo}: OSM no lleva «source_records»`);
      } else {
        const r = c.source_records;
        if (!Array.isArray(r) || !r.length || !r.every((s) => typeof s === "string")) throw new Error(`contacts.${tipo} «${c.value}»: «source_records» debe ser una lista no vacía de registros`);
        if (new Set(r).size !== r.length) throw new Error(`contacts.${tipo} «${c.value}»: «source_records» repite registros`);
        for (const s of r as string[]) if (!registros.has(s)) throw new Error(`contacts.${tipo} «${c.value}»: el registro ${s} no pertenece al lugar`);
      }
      if ("primary" in c) {
        if (tipo !== "website") throw new Error(`contacts.${tipo}: «primary» solo existe en website`);
        if (c.primary !== true) throw new Error("contacts.website: «primary» solo puede ser true (se omite en los demás)");
        principales++;
      }
    }
  }
  if (principales > 1) throw new Error("contacts.website: a lo sumo un sitio web puede ser «primary»");
  return x as Contactos;
}

/** Sitio web seleccionado (`primary`) o null. */
export const sitioPrincipal = (c: Contactos): Contacto | null => c.website?.find((w) => w.primary) ?? null;
