// Ubicación en el cliente (PRODUCTO §2.1): permiso, cobertura, búsqueda de puntos y enlace a un mapa externo.
import { describe, expect, test } from "bun:test";
import { enlaceMapa } from "@lib/mapas";
import { crearUbicador, filtrarPuntos, obtenerUbicacion,permisoDeUbicacion, rotuloDe, type Punto } from "@lib/ubicacion";

const TAMPICO = { latitude: 22.2166, longitude: -97.8579 };
/** Geolocalización simulada; las opciones con que se pide quedan en `pedidas`. */
const pedidas: unknown[] = [];
const geo = (resultado: { coords: typeof TAMPICO } | { code: number }): Pick<Geolocation, "getCurrentPosition"> => ({
  getCurrentPosition(bien, mal, opciones) {
    pedidas.push(opciones);
    if ("coords" in resultado) bien(resultado as GeolocationPosition);
    else mal!(resultado as GeolocationPositionError);
  },
});

describe("geolocalización", () => {
  test("dentro de la zona devuelve la posición y su municipio, con precisión normal y plazo", async () => {
    expect(await obtenerUbicacion(geo({ coords: TAMPICO }))).toEqual({
      ubicacion: { tipo: "gps", lat: 22.2166, lon: -97.8579, municipio: "038" },
    });
    expect(pedidas.at(-1)).toEqual({ timeout: 10_000 });
  });

  test("fuera de cobertura no se sustituye por otro lugar", async () => {
    expect(await obtenerUbicacion(geo({ coords: { latitude: 19.43, longitude: -99.13 } }))).toEqual({ fallo: "fuera" });
  });

  test("distingue el permiso denegado de no haber podido obtenerla", async () => {
    expect(await obtenerUbicacion(geo({ code: 1 }))).toEqual({ fallo: "denegado" });
    expect(await obtenerUbicacion(geo({ code: 2 }))).toEqual({ fallo: "no_disponible" });
    expect(await obtenerUbicacion(geo({ code: 3 }))).toEqual({ fallo: "no_disponible" });
    expect(await obtenerUbicacion(undefined)).toEqual({ fallo: "no_disponible" });
  });

  test("el permiso se consulta sin pedirlo; si el navegador no sabe responder, está por preguntar", async () => {
    expect(await permisoDeUbicacion({ query: async () => ({ state: "granted" }) as PermissionStatus })).toBe("granted");
    expect(await permisoDeUbicacion({ query: async () => ({ state: "denied" }) as PermissionStatus })).toBe("denied");
    expect(await permisoDeUbicacion({ query: async () => { throw new TypeError(); } })).toBe("prompt");
    expect(await permisoDeUbicacion(undefined)).toBe("prompt");
  });
});

describe("ubicador", () => {
  const PUNTO = { tipo: "punto", ref: "denue:a", nombre: "Plaza de Armas" } as const;
  /** Geolocalización que responde cuando la prueba quiera. */
  function pendiente() {
    const llamadas: PositionCallback[] = [];
    return { llamadas, getCurrentPosition: (bien: PositionCallback) => void llamadas.push(bien) };
  }
  const crear = (permiso: PermissionState, g: Parameters<typeof obtenerUbicacion>[0]) =>
    crearUbicador({ permisos: () => ({ query: async () => ({ state: permiso }) as PermissionStatus }), geo: () => g, alCambiar: () => {} });

  test("con el permiso por preguntar no pide nada; denegado lo dice", async () => {
    const g = pendiente();
    const porPreguntar = crear("prompt", g);
    await porPreguntar.iniciar();
    expect(porPreguntar.estado()).toEqual({ ubicacion: null, intento: "pedir" });
    const denegado = crear("denied", g);
    await denegado.iniciar();
    expect(denegado.estado()).toEqual({ ubicacion: null, intento: "denegado" });
    expect(g.llamadas).toHaveLength(0);
  });

  test("con el permiso concedido la obtiene sin preguntar", async () => {
    const u = crear("granted", geo({ coords: TAMPICO }));
    await u.iniciar();
    expect(u.estado()).toMatchObject({ ubicacion: { tipo: "gps", municipio: "038" }, intento: null });
  });

  test("una respuesta de GPS que llega tarde no pisa el lugar elegido a mano", async () => {
    const g = pendiente();
    const u = crear("prompt", g);
    const espera = u.usarGps();
    u.elegir(PUNTO);
    g.llamadas[0]!({ coords: TAMPICO } as GeolocationPosition);
    expect(await espera).toBe(false);
    expect(u.estado()).toEqual({ ubicacion: PUNTO, intento: null });
  });

  test("si reintentar el GPS falla, el lugar elegido se conserva", async () => {
    const u = crear("prompt", geo({ code: 2 }));
    u.elegir(PUNTO);
    expect(await u.usarGps()).toBe(false);
    expect(u.estado()).toEqual({ ubicacion: PUNTO, intento: "no_disponible" });
  });
});

test("la cabecera dice cómo se eligió el lugar", () => {
  expect(rotuloDe(null)).toEqual({ rotulo: "Sin ubicación", nombre: "Elegir", icono: "pin" });
  expect(rotuloDe({ tipo: "gps", lat: 22.2, lon: -97.8, municipio: "038" })).toEqual({ rotulo: "Tu ubicación", nombre: "Tampico", icono: "mira" });
  expect(rotuloDe({ tipo: "punto", ref: "denue:a", nombre: "Plaza de Armas" })).toEqual({ rotulo: "Cerca de", nombre: "Plaza de Armas", icono: "pin" });
  expect(rotuloDe({ tipo: "municipio", codigo: "009" })).toEqual({ rotulo: "En todo el municipio", nombre: "Ciudad Madero", icono: "municipio" });
});

describe("búsqueda de puntos", () => {
  const punto = (nombre: string, subcategoria = "parque", municipio = "038"): Punto => ({
    ref: `denue:${nombre}`, nombre, subcategoria, municipio, lat: 22.2, lon: -97.8, direccion: null,
  });
  const puntos = [punto("\"Jardín\" del Árbol"), punto("Malecón del Árbol", "malecon", "009"), punto("Museo Árbol de la Vida", "museo", "003"), punto("-Árbol Grande", "plaza")];
  const nombres = (texto: string) => filtrarPuntos(puntos, texto).map((p) => p.nombre);

  test("no distingue acentos, mayúsculas ni signos, y primero va lo que empieza así", () => {
    expect(nombres("arbol")).toEqual(["-Árbol Grande", "\"Jardín\" del Árbol", "Malecón del Árbol", "Museo Árbol de la Vida"]);
    expect(nombres("JARDIN DEL")).toEqual(["\"Jardín\" del Árbol"]);
  });

  test("acepta añadir el tipo o el municipio", () => {
    expect(nombres("arbol madero")).toEqual(["Malecón del Árbol"]);
    expect(nombres("museo altamira")).toEqual(["Museo Árbol de la Vida"]);
    expect(nombres("arbol plaza")).toEqual(["-Árbol Grande"]);
  });

  test("sin texto no lista nada", () => {
    expect(nombres("  ")).toEqual([]);
    expect(nombres("\"")).toEqual([]);
  });
});

describe("enlace a un mapa externo", () => {
  test("usa las coordenadas del lugar", () => {
    expect(enlaceMapa(22.2166, -97.8579)).toBe("https://www.google.com/maps/search/?api=1&query=22.2166%2C-97.8579");
  });

  test("sin coordenadas válidas no hay enlace", () => {
    expect([enlaceMapa(91, 0), enlaceMapa(0, 181), enlaceMapa(NaN, 0), enlaceMapa(0, Infinity)]).toEqual([null, null, null, null]);
  });
});
