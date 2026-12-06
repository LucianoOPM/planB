// Eventos transcritos a mano de la «Cartelera Diciembre METRO 2026» (PDF de imágenes, sin texto extraíble) publicada en el
// enlace oficial del Espacio Cultural Metropolitano (linktr.ee/metro_tampico → Google Drive «cartelera vigente.pdf»).
// Revisión visual del 2026-12-05 en el navegador. Sin OCR ni IA: lo que no se leyó con claridad queda en null.
// Uso: bun research/enriquecimiento/eventos_curados.ts
import { escribir, ndjson, HOY } from "./comun.ts";

const FUENTE = {
  fuente: "Espacio Cultural Metropolitano (METRO), cartelera mensual",
  url: "https://drive.google.com/file/d/1-IGY0ogXS2tAbznlvwbauWilu1pZoHUu/view",
  enlace_oficial: "https://linktr.ee/metro_tampico",
  fecha_obtencion: "2026-12-05",
  licencia: "Sin licencia declarada; difusión pública del recinto. Se conservan solo datos factuales con enlace a la fuente",
};
// Lugares del catálogo: el complejo tiene varios registros duplicados (ver calidad.ts); se enlaza el registro SIC.
const LUGAR = {
  teatro_metropolitano: "lugar-9f355ebefecb8d04", // Teatro Metropolitano (sic:teatro:303)
  complejo: "lugar-c6f66cfd28c6e8a5", // Espacio Cultural Metropolitano (sic:centro_cultural:1365)
  galeria: "lugar-48856efc47b60c3a", // Galería de Exposiciones Temporales (sic:galeria:1484)
  biblioteca: "lugar-cf48be1f9b1249b9", // Biblioteca Rafael Ramírez Heredia (sic:rnbp:81526)
};
type Precio = { tipo: "publicado" | "gratuito_publicado" | "desconocido"; centavos?: number; unidad?: string; texto: string };
const e = (fecha: string, horas: string[], titulo: string, recinto: string, lugar_id: string, precio: Precio, venta: string | null, pagina: number, extra: object = {}) =>
  ({ titulo, fecha_inicio: fecha, fecha_fin: fecha, horas_inicio: horas, recinto, lugar_id, municipio: "038", precio, venta_informes: venta, pagina_pdf: pagina, ...extra });
const DESCONOCIDO: Precio = { tipo: "desconocido", texto: "La cartelera no publica el precio" };
const LIBRE: Precio = { tipo: "gratuito_publicado", centavos: 0, unidad: "persona", texto: "Entrada libre" };

const eventos = [
  e("2026-12-02", ["19:00"], "Inauguración de la exposición colectiva «La Galería»", "Lobby del Teatro Experimental y Principal", LUGAR.complejo, DESCONOCIDO, null, 2,
    { tipo: "exposicion", fecha_fin: "2027-01-31", horario_exposicion: "Tu-Su 10:00-18:00" }),
  e("2026-12-03", ["19:00"], "Cuéntame un cuadro: ¿A dónde vamos? (presenta Anne Luengas)", "Biblioteca Rafael Ramírez Heredia", LUGAR.biblioteca, LIBRE, "Tel. publicado en la cartelera", 2),
  e("2026-12-03", ["19:30"], "Skedance Dance and Vocal Studio: «En las calles latinas»", "Teatro Experimental", LUGAR.complejo,
    { tipo: "publicado", centavos: 15000, unidad: "boleto", texto: "Costo del boleto: $150.00" }, "Teléfono publicado en la cartelera", 2),
  e("2026-12-06", ["13:00", "16:00"], "Una Navidad con Frozen", "Teatro Metropolitano", LUGAR.teatro_metropolitano, DESCONOCIDO, "Taquilla del Teatro Metropolitano", 2),
  e("2026-12-06", ["16:00", "18:30"], "Festival de danza «Toy Land»", "Teatro Experimental", LUGAR.complejo, DESCONOCIDO, "Academia Volare y teléfono publicado", 2),
  e("2026-12-08", ["18:00"], "Enciende nuestro pino", "Lobby del Teatro Metropolitano", LUGAR.teatro_metropolitano, LIBRE, null, 2),
  e("2026-12-10", ["18:00"], "Concierto navideño OSUAT", "Teatro Metropolitano", LUGAR.teatro_metropolitano,
    { tipo: "desconocido", texto: "Zonas de precio en el cartel, ilegibles en la revisión visual" }, "showbizticket.com.mx", 2),
  e("2026-12-13", ["19:00"], "El Cascanueces (Orquesta Filarmónica y Academia Volare)", "Teatro Metropolitano", LUGAR.teatro_metropolitano, DESCONOCIDO, "Teléfonos publicados en la cartelera", 2),
  e("2026-12-15", ["19:00"], "Retro Musical Z (cierre del taller de teatro musical)", "Teatro Experimental", LUGAR.complejo, LIBRE, null, 3),
  e("2026-12-16", ["18:00"], "Piano y canto (cierre de talleres)", "Salón de usos múltiples", LUGAR.complejo, LIBRE, null, 3),
  e("2026-12-17", ["20:30"], "Tempus Christmas Concert", "Teatro Metropolitano", LUGAR.teatro_metropolitano, DESCONOCIDO, "taquillared.com", 2),
  e("2026-12-18", ["16:00", "18:30"], "Festival de danza colectivo «Luces y danza de la Navidad»", "Teatro Experimental", LUGAR.complejo, DESCONOCIDO, "Academias participantes", 2),
  e("2026-12-19", ["10:00"], "Festival de las Artes (cierre de talleres)", "Teatro Experimental", LUGAR.complejo, LIBRE, null, 3),
  e("2026-12-19", ["13:30"], "Avéré: cierre de talleres de contemporáneo, violín, piano y guitarra", "Teatro Experimental", LUGAR.complejo, LIBRE, null, 3),
  e("2026-12-20", ["17:00", "19:30"], "Mamma Mia! La experiencia musical", "Teatro Metropolitano", LUGAR.teatro_metropolitano, DESCONOCIDO, "Academia Star Forge Escenarios (teléfono publicado)", 2),
  e("2026-12-05", [], "Exposición «Bodies» (últimas semanas)", "Galería de Exposiciones Temporales", LUGAR.galeria, DESCONOCIDO, null, 1,
    { tipo: "exposicion", fecha_inicio: null, fecha_fin: "2026-12-13", nota: "La cartelera solo indica «ahora hasta el 13 de diciembre»" }),
].map((x: any) => ({
  ...FUENTE, tipo: "funcion", ...x,
  estado: (x.fecha_fin ?? x.fecha_inicio) < HOY ? "finalizado" : "vigente",
  hora_conocida: x.horas_inicio.length > 0,
}));

escribir("eventos/eventos_metro_2026-12.ndjson", ndjson(eventos));
const vigentes = eventos.filter((x) => x.estado === "vigente");
console.log(JSON.stringify({
  total: eventos.length, vigentes: vigentes.length, finalizados: eventos.length - vigentes.length,
  con_hora: vigentes.filter((x) => x.hora_conocida).length,
  precio: { publicado: vigentes.filter((x) => x.precio.tipo === "publicado").length, gratuito_publicado: vigentes.filter((x) => x.precio.tipo === "gratuito_publicado").length, desconocido: vigentes.filter((x) => x.precio.tipo === "desconocido").length },
}, null, 2));
