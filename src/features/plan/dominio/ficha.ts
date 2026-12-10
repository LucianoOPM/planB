// Datos públicos de un establecimiento: dirección sin marcadores inútiles y contactos listos para mostrarse. La base
// conserva el original y aquí no se inventa texto. `enlaceDe` también la usa el cliente: solo salen enlaces `tel:` y `http(s):`.
import type { Contactos } from "@db/contactos";
import type { TipoContacto } from "@db/vocabularios";

export type TipoPublico = Exclude<TipoContacto, "other">;
/** `consultado`: fecha en que se consultó la fuente (`data_sources.retrieved_on`), no una verificación del lugar. */
export type Fuente = { id: string; consultado: string | null };
export type FichaCruda = { direccion: string | null; contactos: Contactos; fuentes: Fuente[] };
export type Ficha = { direccion: string | null; contactos: { tipo: TipoPublico; valor: string }[]; fuentes: Fuente[] };

const SIN_VIALIDAD = /^(CALLE|PRIVADA|AVENIDA|ANDADOR|BOULEVARD|CALLEJON|OTRO\(ESPECIFIQUE\)) NINGUN[OA]( .*)?$/i;

function tramo(texto: string): string {
  const sinNombre = SIN_VIALIDAD.exec(texto);
  if (sinNombre) {
    const [, tipo = "", resto = ""] = sinNombre;
    const numero = resto.trim();
    if (!/^\d/.test(numero)) return /^(SN)?$/i.test(numero) ? "" : texto;
    return /^(CALLE|OTRO)/i.test(tipo) ? `Número ${numero}` : `${tipo.toUpperCase()}, número ${numero}`;
  }
  if (/^COLONIA NINGUN[OA]$/i.test(texto)) return "";
  return texto.replace(/ Edificio EDIFICIO SIN NOMBRE/i, "").replace(/^Sin nombre (?=No\. )/i, "");
}

export function direccionPublica(texto: string | null): string | null {
  const direccion = (texto ?? "").split(",").map((t) => tramo(t.trim())).filter((t) => /[\p{L}\p{N}]/u.test(t)).join(", ");
  return direccion && !/^S\/N$/i.test(direccion) ? direccion : null;
}

/** Diez dígitos son un número de México; con «+» solo se admiten +52 y +1 con su longitud completa. */
function telefono(valor: string): string | null {
  const [, numero = "", extension] = /^(.*?)(?:\s*(?:ext\.?|x)\s*(\d+))?$/i.exec(valor)!;
  if (!/^\+?[\d\s().-]+$/.test(numero)) return null;
  const d = numero.replace(/\D/g, "");
  const completo = numero.startsWith("+") ? (/^(52|1)\d{10}$/.test(d) ? d : null) : d.length === 10 ? `52${d}` : null;
  return completo && `tel:+${completo}${extension ? `;ext=${extension}` : ""}`;
}

/** Enlace seguro del contacto, o null si solo puede mostrarse como texto. */
export function enlaceDe(tipo: TipoPublico, valor: string): string | null {
  const v = valor.trim();
  if (tipo === "phone") return telefono(v);
  const conEsquema = /^[a-z][a-z\d+.-]*:/i.test(v);
  if (/\s/.test(v) || (!conEsquema && v.includes("@"))) return null;
  try {
    const url = new URL(conEsquema ? v : `https://${v}`);
    const esWeb = url.protocol === "http:" || url.protocol === "https:";
    return esWeb && url.hostname.includes(".") && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/** El mismo destino escrito de otra forma (www, barra final, formato del teléfono) es el mismo contacto. */
function destino(tipo: TipoPublico, valor: string): string {
  const enlace = enlaceDe(tipo, valor);
  if (!enlace) return valor.toLowerCase();
  if (tipo === "phone") return enlace;
  const { host, pathname, search } = new URL(enlace);
  return host.replace(/^www\./, "") + pathname.replace(/\/+$/, "") + search;
}

const ORDEN: TipoPublico[] = ["website", "phone", "facebook", "instagram", "twitter"];

export function contactosPublicos(contactos: Contactos): Ficha["contactos"] {
  const vistos = new Set<string>();
  return ORDEN.flatMap((tipo) =>
    [...(contactos[tipo] ?? [])].sort((a, b) => Number(!!b.primary) - Number(!!a.primary)).flatMap(({ value }) => {
      const valor = value.trim();
      if (!valor || vistos.has(destino(tipo, valor))) return [];
      vistos.add(destino(tipo, valor));
      return [{ tipo, valor }];
    }));
}

export const fichaPublica = ({ direccion, contactos, fuentes }: FichaCruda): Ficha =>
  ({ direccion: direccionPublica(direccion), contactos: contactosPublicos(contactos), fuentes });
