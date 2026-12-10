// Enlace universal de Google Maps a un lugar (ARQUITECTURA §8): sin clave, SDK ni rutas. Solo coordenadas de lugares del
// catálogo, nunca las del usuario.
export function enlaceMapa(lat: number, lon: number): string | null {
  // `<=` es falso con NaN e Infinity.
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return null;
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${lat},${lon}` })}`;
}
