// Plantillas de experiencias (PRODUCTO §3.3): configuración versionada, con las ranuras en orden de itinerario. Familias,
// horas y subcategorías son valores iniciales por validar con el catálogo (ROADMAP F4). Las actividades declaradas deben
// coincidir con las que el vocabulario asigna a las subcategorías de la ranura (lo comprueba una prueba de integración).
import type { Ranura } from "@plan/dominio/experiencia";

export type Plantilla = {
  id: string;
  familia: string;
  /** Minuto del día que se propone cuando solo se indica una fecha. */
  hora: number;
  ranuras: (Ranura & { actividades: string[] })[];
};

type Proposito = Pick<Plantilla["ranuras"][number], "subcategorias" | "contextuales" | "actividades">;

const PASEAR: Proposito = { subcategorias: ["parque", "plaza", "malecon", "playa", "area_natural", "marina_muelle"], actividades: ["pasear"] };
const COMER: Proposito = { subcategorias: ["restaurante", "mariscos", "tacos_antojitos", "comida_rapida"], actividades: ["comer"] };
const CAFE: Proposito = { subcategorias: ["cafeteria_neveria", "heladeria"], actividades: ["tomar_cafe_o_postre"] };
const EXPOSICION: Proposito = { subcategorias: ["museo", "galeria", "centro_cultural"], actividades: ["visitar_exposicion"] };
const DIVERSION: Proposito = {
  subcategorias: ["cine", "billar", "boliche", "parque_diversiones", "zoologico"],
  contextuales: ["arcade"],
  actividades: ["ver_pelicula", "jugar", "visitar"],
};
const COMPRAS: Proposito = { subcategorias: ["centro_comercial", "mercado"], actividades: ["recorrer"] };
const COMER_O_CAFE: Proposito = {
  subcategorias: [...COMER.subcategorias, ...CAFE.subcategorias],
  actividades: [...COMER.actividades, ...CAFE.actividades],
};
const BAR: Proposito = { subcategorias: ["bar", "antro"], actividades: ["tomar_algo", "bailar"] };
const PATRIMONIO: Proposito = { subcategorias: ["monumento", "sitio_historico", "zona_arqueologica", "templo"], actividades: ["visitar"] };

const una = (id: string, proposito: Proposito) => ({ id, obligatoria: true, ...proposito });
const opcional = (id: string, proposito: Proposito) => ({ id, obligatoria: false, ...proposito });
const plantilla = (id: string, familia: string, horas: number, ...ranuras: Plantilla["ranuras"]): Plantilla =>
  ({ id, familia, hora: horas * 60, ranuras });

export const PLANTILLAS: Plantilla[] = [
  plantilla("paseo_aire_libre", "aire_libre", 17, una("paseo", PASEAR)),
  plantilla("salir_a_comer", "comida", 14, una("comida", COMER)),
  plantilla("cafe_y_dulce", "comida", 17, una("cafe", CAFE)),
  plantilla("visita_cultural", "cultura", 11, una("exposicion", EXPOSICION), opcional("cafe", CAFE)),
  plantilla("salida_diversion", "diversion", 17, una("diversion", DIVERSION), opcional("comida", COMER)),
  plantilla("salida_compras", "compras", 12, una("compras", COMPRAS), opcional("consumo", COMER_O_CAFE)),
  plantilla("noche_fuera", "noche", 20, opcional("comida", COMER), una("bar", BAR)),
  plantilla("paseo_y_comida", "aire_libre", 12.5, una("paseo", PASEAR), una("comida", COMER), opcional("cafe", CAFE)),
  plantilla("recorrido_ciudad", "cultura", 10, una("patrimonio", PATRIMONIO), opcional("paseo", PASEAR), opcional("comida", COMER)),
];
