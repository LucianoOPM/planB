// Lista cerrada y versionada de «Sin costo previsto» (gratuidad inferida), aprobada el 2026-12-06. Solo catálogo OSM, por la
// etiqueta que justifica su clasificación (`activity_evidence`). No se guardan precios de $0: es una inferencia, y solo se
// aplica a un lugar recomendable sin ninguna observación de precio ni referencia aplicable (PRODUCTO §3.5).

export const SIN_COSTO = {
  version: "2026-12-06.1",
  osm: {
    parque: ["OSM leisure=park", "OSM leisure=garden"],
    plaza: ["OSM place=square", "OSM leisure=bandstand"],
    playa: ["OSM natural=beach"],
    monumento: ["OSM historic=monument", "OSM historic=memorial", "OSM tourism=artwork"],
  } as Record<string, string[]>,
  /** Registros que cumplen la etiqueta pero cuya gratuidad no se puede suponer. */
  excluidos: [
    "osm:node/13821613714", // «mi casa»: vivienda particular
    "osm:node/9173588144", // Vivero «El Trébol»: parece un negocio
    "osm:way/556679542", // Borrego Salvaje del Tec: dentro de un campus privado
    "osm:node/2298459390", // «Casa de la Cultura»: parece un edificio, no una obra al aire libre
  ],
};
