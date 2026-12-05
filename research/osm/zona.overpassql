// Espacios públicos, recreativos y turísticos de la zona metropolitana (capa horizontal OSM).
// Municipios por clave INEGI: 28003 Altamira, 28009 Ciudad Madero, 28038 Tampico.
// Cada bloque de salida empieza con el elemento `area` del municipio (tag INEGI:MUNID) seguido de sus elementos.
// Excluye a propósito restaurantes, bares, museos, teatros y cines: vienen de DENUE/SIC (ver VIABILIDAD.md §3.1, ODbL).
[out:json][timeout:180];
rel["boundary"="administrative"]["admin_level"="6"]["INEGI:MUNID"~"^(28003|28009|28038)$"];
map_to_area->.municipios;
foreach.municipios->.mun(
  .mun out tags;
  (
    nwr["leisure"~"^(park|garden|playground|nature_reserve|stadium|marina|water_park|beach_resort|dog_park)$"](area.mun);
    nwr["natural"="beach"](area.mun);
    nwr["tourism"~"^(attraction|viewpoint|zoo|aquarium|theme_park|picnic_site)$"](area.mun);
    nwr["place"="square"](area.mun);
    nwr["historic"~"^(monument|memorial|building|ruins|fort|archaeological_site)$"](area.mun);
  );
  out center tags;
);
