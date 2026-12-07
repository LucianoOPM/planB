// Plantillas de experiencias (PRODUCTO §3.3): configuración versionada, con las ranuras en orden de itinerario. Las
// subcategorías son valores iniciales para validar con el catálogo (ROADMAP F4). Por ahora solo Visita cultural.
import type { Experiencia } from "@plan/dominio/experiencia";

export const VISITA_CULTURAL: Experiencia["plantilla"] = {
  id: "visita_cultural",
  ranuras: [
    { id: "exposicion", obligatoria: true, subcategorias: ["museo", "galeria", "centro_cultural"] },
    { id: "cafe", obligatoria: false, subcategorias: ["cafeteria_neveria", "heladeria"] },
  ],
};
