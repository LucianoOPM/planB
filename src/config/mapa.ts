// Configuración cartográfica (ARQUITECTURA §5.4). Un solo proveedor y un solo estilo, sin interfaz de proveedores:
// cambiar de proveedor es cambiar estas constantes. Sujeto a la revisión legal y de condiciones de servicio de F9.

/** OpenFreeMap, estilo Liberty en ambos temas (el estilo Dark se descartó por su legibilidad, F6.6.1). Sin clave. */
export const ESTILO_DEL_MAPA = "https://tiles.openfreemap.org/styles/liberty";

/** Encuadre automático: margen en píxeles y acercamiento máximo, para no mostrar un solo punto a pie de calle. */
export const ENCUADRE = { margen: 48, zoomMaximo: 16 } as const;
/** Más no sirve: las teselas del proveedor llegan al zoom 14 y la biblioteca las amplía. */
export const ZOOM_MAXIMO = 17;

/** Textos de la biblioteca (`locale` de MapLibre 6.21.0) y de los gestos cooperativos, en español. */
export const TEXTOS_DEL_MAPA = {
  "AttributionControl.ToggleAttribution": "Mostrar u ocultar la atribución",
  "AttributionControl.MapFeedback": "Comentarios sobre el mapa",
  "Map.Title": "Mapa",
  "Marker.Title": "Marcador del mapa",
  "NavigationControl.ResetBearing": "Orientar el mapa al norte",
  "NavigationControl.ZoomIn": "Acercar",
  "NavigationControl.ZoomOut": "Alejar",
  "CooperativeGesturesHandler.WindowsHelpText": "Usa Ctrl + rueda para acercar el mapa",
  "CooperativeGesturesHandler.MacHelpText": "Usa ⌘ + rueda para acercar el mapa",
  "CooperativeGesturesHandler.MobileHelpText": "Usa dos dedos para mover el mapa",
} as const;
