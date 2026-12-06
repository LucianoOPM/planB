// Excepciones de calidad versionadas (revisión del 2026-12-05, VIABILIDAD.md §11.7; ARQUITECTURA.md §8).
// Se aplican en la consolidación por id de registro de origen (estable por fuente), no por id de lugar.
// `nombre` es el nombre actual del registro en la fuente: si cambia en una nueva edición, la consolidación falla
// para que la excepción se revise en lugar de aplicarse a ciegas. Los casos ambiguos NO van aquí (VIABILIDAD.md §12).
// Contiene IDs y nombres de registros de DENUE (INEGI), SIC, Overture (CDLA-Permissive-2.0) y OpenStreetMap (ODbL):
// atribución y licencias en docs/LICENCIAS.md («Datos de terceros en este repositorio»).
import type { Excepcion, Fusion } from "./reglas";

const ex = (motivo: string, evidencia: string, registros: [string, string][]): Excepcion[] =>
  registros.map(([registro, nombre]) => ({ registro, nombre, accion: "excluir", motivo, evidencia }));
const pend = (registro: string, nombre: string, evidencia: string): Excepcion =>
  ({ registro, nombre, accion: "pendiente", motivo: "clasificacion_incorrecta", evidencia });
const recl = (registro: string, nombre: string, destino: string, evidencia: string): Excepcion =>
  ({ registro, nombre, accion: "reclasificar", destino, evidencia });
const web = (registro: string, nombre: string, sitio_web: string, evidencia: string): Excepcion =>
  ({ registro, nombre, accion: "quitar_sitio_web", sitio_web, evidencia });

export const EXCEPCIONES: Excepcion[] = [
  // Apuestas (pronósticos y tragamonedas registrados como arcade): misma exclusión que SCIAN 713291 y Overture betting_center.
  ...ex("apuestas", "Pronósticos o máquinas tragamonedas, no un arcade", [
    ["denue:8059183", "MAQUINAS TRAGAMONEDAS"], ["denue:8059184", "MAQUINAS TRAGAMONEDAS"], ["denue:8059185", "MAQUINAS TRAGAMONEDAS"],
    ["denue:8059125", "MAQUINAS TRAGAMONEDAS"], ["denue:8059123", "MAQUINITAS TRAGA MONEDA"], ["denue:10618985", "MAQUINITAS DE JUEGO TRAGAMONEDAS"],
    ["denue:8071254", "MAQUINITAS TRAGAMONEDAS SIN NOMBRE"], ["denue:8359664", "PRONOSTICOS Y MAQUINITAS SIN NOMBRE"],
    ["denue:7946213", "PRONOSTICOS"], ["denue:9966633", "PRONOSTICOS"], ["denue:10859590", "PRONOSTICOS"], ["denue:11279424", "PRONOSTICOS"],
    ["denue:10393774", "PRONOSTICOS"], ["denue:11421569", "PRONOSTICOS PARAISO"], ["denue:9679389", "PRONOSTICOS YES"],
    ["overture:47d17f1a-2d23-480b-ab87-108776fe41f5", "Pronosticos La Bolita"],
  ]),
  // Comercios, servicios, industria u oficinas clasificados como atracción: no son lugares de Plan B.
  ...ex("giro_ajeno", "El nombre y el sitio identifican un comercio, servicio, industria u oficina, no una atracción", [
    ["overture:f2846bf3-dc74-4087-af3c-f8428effcf31", "Bolsas Plasticas de Tampico"], ["overture:2880c96a-6e16-4473-ad83-1f7af496225b", "Cemex Tampico"],
    ["overture:f6acb599-492f-4a2b-9f38-55a57d089060", "Centro Auditivo Bethesda"], ["overture:9f9d1526-e1c7-425c-8fa4-cdc3028a26eb", "Oxxo Valle Dorado"],
    ["overture:a5ca15e2-ac4c-401f-80b3-6ca4cbf648d0", "Plaza Cristal Estetica 2 Veintidos"], ["overture:273304ab-f316-4930-9af1-50cfa02f13e9", "Recargas y Cartuchos DELCA Suc.boulevard"],
    ["overture:e58b7c91-353d-43af-bdd9-e1f1d000a39c", "Congeladora Vazquez"], ["overture:c1c80edb-e3ef-42f2-9539-945ee68e5631", "Emmsa"],
    ["overture:ad7784ab-ee7f-4206-87f2-3272366bf131", "ISUZU TAMPICO"], ["overture:99bcf2d4-bdf0-490e-9769-a28c252fd25f", "Heb Madero Boulevard"],
    ["overture:b851252f-5991-498b-baf1-668e9e01f857", "Telcel"], ["overture:fec60851-874e-4b24-b506-2fa8ff4acc87", "Herrería en general altamira"],
    ["overture:0444ae03-6f8c-4995-8b3e-b1fd36c3aaa9", "Union de  vendedores de la laguna del carpintero Tampico"],
    ["denue:12330312", "MODACLEAN"], ["denue:10076677", "WITH POSCO BIKE STATIONS"],
  ]),
  ...ex("giro_ajeno", "Terminal o puerto industrial, no un muelle recreativo", [
    ["overture:60042f83-70f8-44c3-a982-1c4048b5c528", "Puerto de Altamira, Tams."], ["overture:bd1cbdc5-1743-4462-8c18-f62194684cf2", "Puerto de Altamira, Tams."],
    ["overture:647945c5-2956-40df-a957-0d621d61a2ad", "Protamsa"],
    ["osm:node/2298459414", "Protamsa"], ["osm:way/220754869", "Protamsa"], ["osm:node/2025930551", "Puerto Altamira"], ["osm:way/220775311", "Termimar / Peñoles"],
  ]),
  ...ex("no_publico", "Laboratorio universitario de producción, no una sala de cine abierta al público", [
    ["overture:efdff9ac-341b-4b85-af18-3ffeb94fcc94", "Laboratorio de producción y  gestión cinematográfica LCC Fadycs UAT Tampico"],
  ]),
  ...ex("ubicacion_erronea", "El nombre refiere un lugar de otro estado o país; el punto en la zona es un error de la fuente", [
    ["overture:6c1ddbc1-f78b-403d-8175-83e817dae014", "Laguna de Tamiahua, Boca de Tampachiche, Veracruz"],
    ["overture:51be39f5-5975-44d0-8100-5e449d619ae8", "Mirador El Meco El Naranjo SLP"],
    ["overture:c711ea5b-953a-4430-a05c-5fd98f183e54", "Media Luna, Rio Verde Slp"],
    ["overture:bc474feb-fb65-46d7-83c3-0db666133895", "Six Flags Mexico"],
  ]),
  ...ex("registro_erroneo", "Registro personal, no un monumento visitable", [
    ["overture:27c0078a-5a2e-485e-a4a6-f15e15a758bd", "Mis dos pequeñas lapidas monumentos"],
  ]),

  // Clasificación corregida: el nombre establece el giro sin ambigüedad.
  recl("overture:49a60716-698b-43df-955c-87954dec2645", "Rosa Dulce Postres", "cafe_postres/dulceria", "Pastelería clasificada como área natural"),
  recl("overture:22026e24-9fde-4530-8f36-de90ba7d0058", 'Tacos Y Tortas De Cecina "Peyton"', "comida/tacos_antojitos", "Taquería clasificada como recinto de espectáculos"),
  recl("overture:7c65fe61-3c0a-4b88-b274-f65f98707623", "Capilla san juan de los lagos", "patrimonio/templo", "Capilla clasificada como área natural"),
  recl("overture:786f7fee-a363-402d-84da-ca2909288fc9", "Umbrella Salon De Fiestas", "entretenimiento/salon_eventos", "Salón de fiestas clasificado como parque de diversiones"),
  recl("overture:985ed1ef-83f4-4bef-800d-4161af943c63", "Muebles Liverpool Altama", "compras/tienda_departamental", "Tienda departamental de muebles, no un centro comercial"),
  recl("overture:973b0c6a-b6af-4e82-b769-225817e1c669", "Archivo Historico de Tampico", "cultura/biblioteca", "Archivo histórico (consulta), no un museo; DENUE lo registra como biblioteca"),
  recl("overture:1743a03d-d76a-4e00-aea6-0acb0721d5e0", "Jaulas de Bateo Miramar Play Ball", "deporte/instalacion_deportiva", "Jaulas de bateo, no un parque"),
  recl("overture:01fad3fe-467a-4e15-a425-0afb4d40b48d", "Patines Aventureros school", "deporte/clases", "Escuela de patinaje, no un parque de diversiones"),

  // Clasificación claramente incorrecta pero sin giro seguro: sale de las recomendaciones hasta revisarse.
  pend("overture:ab49933a-b31d-4bb8-aec7-616e0f80cb6d", "Tamales Plaza", "Venta de tamales clasificada como museo"),
  pend("denue:10246526", "SECRETARIA DE TURISMO", "Oficina pública clasificada como museo"),
  pend("denue:4105006", "INSTITUTO GNOSTICO DE ANTROPOLOGIA", "Instituto clasificado como recinto de espectáculos"),
  pend("overture:a1984195-274a-467a-a60d-90d02abfead6", "Colonia Los Pescadores Infonavit", "Colonia clasificada como parque"),
  pend("overture:70b71470-4452-42ce-ad45-65f9bd277bb0", "Colonia Del Maestro Cd Madero", "Colonia clasificada como parque"),
  pend("overture:31f9d030-d9ff-48b7-b99f-5f7658097032", "Estación 103", "Nombre de estación o instalación clasificado como parque"),
  pend("overture:ff815712-621e-4b27-ad99-3d98789a3753", "INIPI Nueva Tierra", "Centro de temazcal o retiro clasificado como área natural"),
  pend("osm:way/960927168", "campo iglesiade jesucristo", "Campo de una iglesia clasificado como parque público"),

  // Sitios web que no son del lugar (prensa, dominio ajeno).
  web("sic:comp_cine:980", "Cine Olimpia Tamaulipas", "https://www.milenio.com/estados/cine-olimpia-sobrevive-gracias-a-sus-clientes", "Nota de prensa, no el sitio del cine"),
  web("overture:f7765b07-b282-45bb-a090-8d075df85612", "Faculty of Music and Arts", "http://insistent-u.shop/", "Dominio de comercio ajeno"),
  web("overture:92750a80-8403-4782-b7e8-b8c44c3cd436", "Parque de Las Tortugas", "diario.mx/Local/.../a-paso-lento-mejoras-en-parque-de-las-tortugas", "Nota de un diario de otra ciudad"),
];

// Duplicados confirmados (mismo lugar: nombre, giro, municipio y distancia ≤ 200 m verificados; licencias compatibles).
// Se unen al grupo que ya forme cada registro. Los casos con distancias mayores o giros dudosos quedan ambiguos.
export const FUSIONES: Fusion[] = [
  { registros: ["denue:10802009", "sic:museo:2134", "overture:67fb7b06-2f8a-415d-801f-dbb0a2a620eb"], evidencia: "Museo de la Ciudad de Tampico: mismo nombre, ≤77 m" },
  { registros: ["denue:6794516", "sic:comp_cine:718"], evidencia: "Cinépolis VIP Altama: mismo complejo en Altama, ≤253 m (DENUE geocodifica en el estacionamiento)" },
  { registros: ["denue:9043161", "sic:comp_cine:717"], evidencia: "Cinépolis Altama: mismo nombre, 81 m" },
  { registros: ["denue:6403633", "sic:comp_cine:388"], evidencia: "Cinemex Tampico (sucursal 277): única sala Cinemex en el punto, ≤86 m" },
  { registros: ["denue:6405058", "sic:comp_cine:389"], evidencia: "Cinépolis Tampico: mismo nombre, ≤158 m" },
  { registros: ["denue:6279797", "sic:comp_cine:979"], evidencia: "Cinebox Tampico (Aeropuerto): única sala Cinebox de la zona, ≤131 m" },
  { registros: ["denue:4092181", "sic:centro_cultural:1365", "overture:86923dac-d223-45fa-b22b-85e211efaa7b"], evidencia: "Espacio Cultural Metropolitano: mismo nombre, ≤216 m dentro del mismo complejo" },
  { registros: ["denue:8808448", "sic:centro_cultural:1965"], evidencia: "Centro Cultural Bicentenario (Ciudad Madero): mismo nombre, 129 m" },
  { registros: ["denue:6845731", "overture:4c701a9a-e22a-4937-8922-8f99c00da607"], evidencia: "Recórcholis Tampico: mismo nombre y sitio web, 197 m" },
  { registros: ["denue:7770552", "overture:2ed1b719-156f-47cd-aeab-6b53d574496b"], evidencia: "Auditorio Américo Villarreal Guerra: 7 m" },
  { registros: ["overture:89942f39-7821-4d36-9cf5-b3d2ad59336f", "overture:bf558d40-c54e-47f9-ba67-6e70616ae394"], evidencia: "Plaza Rondinella: 10 m" },
  { registros: ["denue:10800379", "overture:d0e3b722-f337-470c-9d4a-e42670bf94e7"], evidencia: "La Rueda de Tampico: mismo nombre, 97 m" },
  { registros: ["overture:a36ecead-fe16-470d-b281-375f53960ddb", "overture:7ce775e4-5a16-4321-8712-1b2376fdf576"], evidencia: "Parque del Charro: 80 m" },
  { registros: ["overture:5ce661a1-0fcd-4b7e-9698-e9df42dff80e", "overture:62018018-0573-4d40-927e-8ff287fbe54b", "overture:1b1dc448-91f7-4969-9b9c-8320d88d7627"], evidencia: "Parque Laguna del Carpintero: un solo parque lineal en la ribera, puntos a ≤433 m" },
  // overture:78a6b47d («Laguna Del Carpinteto En Tampico») queda fuera: está a 406–567 m de los demás (revisión pendiente).
  { registros: ["overture:b3aacd93-3de5-4d39-a030-5d7de3a537ae", "overture:2fd85bb1-dc43-4513-a058-14b814fe581d"], evidencia: "Parque de la colonia Serapio Venegas: mismo nombre, 52 m" },
  { registros: ["overture:25673689-4e5b-48a4-a538-15f5b7251771", "overture:a1065aa7-db59-4fe7-a6ee-efb9b6d68507"], evidencia: "Antigua Aduana de Tampico (museo): mismo edificio, 153 m" },
  { registros: ["denue:11163929", "overture:08ac1759-0914-4744-bcee-32f798f6c3a9"], evidencia: "Increíbowl (boliche): variantes del mismo nombre, 153 m" },
  { registros: ["denue:4094233", "overture:497eef47-51be-47b4-87d7-ffcc3733d0f2"], evidencia: "Billar Valentinos: 6 m" },
  { registros: ["sic:zona_arqueologica:104", "denue:12333764", "overture:b8d45b1c-e87c-4607-ab2f-5870f37b16ac"], evidencia: "Zona arqueológica Las Flores: ≤30 m" },
];
