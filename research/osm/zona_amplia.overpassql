// Extracción cruda amplia de POI para inspección (paso 2 de la fase 0). No sustituye a zona.overpassql.
// Incluye gastronomía y entretenimiento además de espacios públicos: ojo con ODbL al cruzar con DENUE (VIABILIDAD.md §3.1).
// Municipios por clave INEGI: 28003 Altamira, 28009 Ciudad Madero, 28038 Tampico.
// Cada bloque de salida empieza con el elemento `area` del municipio seguido de sus elementos (un elemento en el límite puede repetirse).
[out:json][timeout:300];
rel["boundary"="administrative"]["admin_level"="6"]["INEGI:MUNID"~"^(28003|28009|28038)$"];
map_to_area->.municipios;
foreach.municipios->.mun(
  .mun out tags;
  (
    nwr["amenity"~"^(restaurant|fast_food|cafe|ice_cream|food_court|bar|pub|biergarten|nightclub|cinema|theatre|arts_centre|community_centre|events_venue|conference_centre|exhibition_centre|planetarium|library|casino|karaoke_box)$"](area.mun);
    nwr["shop"~"^(mall|pastry|confectionery|books)$"](area.mun);
    nwr["leisure"~"^(park|garden|playground|nature_reserve|stadium|sports_centre|pitch|track|marina|water_park|beach_resort|dog_park|bowling_alley|amusement_arcade|adult_gaming_centre|escape_game|miniature_golf|trampoline_park|dance|fishing|bandstand)$"](area.mun);
    nwr["sport"="billiards"](area.mun);
    nwr["natural"~"^(beach|wetland|wood|water)$"]["name"](area.mun);
    nwr["boundary"="protected_area"](area.mun);
    nwr["tourism"~"^(attraction|viewpoint|zoo|aquarium|theme_park|picnic_site|museum|gallery|artwork|information)$"](area.mun);
    nwr["place"="square"](area.mun);
    nwr["historic"](area.mun);
  );
  out meta center;
);
