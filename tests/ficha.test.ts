// Datos públicos de un establecimiento (dominio/ficha.ts): dirección sin marcadores inútiles y contactos sin vacíos,
// repetidos ni enlaces inseguros. Los textos de dirección imitan los casos reales de DENUE y Overture.
import { describe, expect, test } from "bun:test";
import { contactosPublicos, direccionPublica, enlaceDe, fichaPublica } from "@plan/dominio/ficha";

describe("dirección", () => {
  test.each([
    ["CALLE NINGUNO SN, COLONIA UNIVERSIDAD PONIENTE, CP 89336", "COLONIA UNIVERSIDAD PONIENTE, CP 89336"],
    ["OTRO(ESPECIFIQUE) NINGUNO SN, COLONIA ISLETA PEREZ, CP 89090", "COLONIA ISLETA PEREZ, CP 89090"],
    ["CALLE NINGUNO 10, ZONA COMERCIAL, CP 89605", "Número 10, ZONA COMERCIAL, CP 89605"],
    ["CALLE NINGUNO 635 C, COLONIA HERIBERTO KEHOE", "Número 635 C, COLONIA HERIBERTO KEHOE"],
    // El tipo de vialidad distinto de «calle» sí orienta: se conserva.
    ["PRIVADA NINGUNO 404 INT, COLONIA GUADALUPE", "PRIVADA, número 404 INT, COLONIA GUADALUPE"],
    ["ANDADOR NINGUNO SN, FRACCIONAMIENTO LA FLORIDA", "FRACCIONAMIENTO LA FLORIDA"],
    ["CALLE ALTAMIRA 803, COLONIA NINGUNO, CP 89000", "CALLE ALTAMIRA 803, CP 89000"],
    ["Fray Andrés de Olmos 311 Edificio EDIFICIO SIN NOMBRE", "Fray Andrés de Olmos 311"],
    ["Sin nombre No. 272 SN-S HOTEL LOS DELFINES", "No. 272 SN-S HOTEL LOS DELFINES"],
    ["SN-C,, Av Jalisco SN-C", "SN-C, Av Jalisco SN-C"],
    ["AV HIDALGO 3317 GUADALUPE,", "AV HIDALGO 3317 GUADALUPE"],
  ])("limpia %s", (original, publica) => {
    expect(direccionPublica(original)).toBe(publica);
  });

  test.each([
    "Ropa sin Nombre, Calle Vicente Guerrero 205",
    "CALLE VICENTE INGUANZO 402, CP 89150",
    "CALLE ALTAMIRA SN, ZONA CENTRO",
    "Avenida Ejército Mexicano Nacional 704",
    "CP 89510",
  ])("no toca %s", (direccion) => {
    expect(direccionPublica(direccion)).toBe(direccion);
  });

  test.each([null, "", "   ", ".", "….", "-", "S/N", "CALLE NINGUNO SN"])("sin nada útil (%p) es null", (direccion) => {
    expect(direccionPublica(direccion)).toBeNull();
  });
});

describe("enlaces de contacto", () => {
  test.each([
    ["+528333107056", "tel:+528333107056"],
    ["8333389403", "tel:+528333389403"],
    ["(833) 305 28 60", "tel:+528333052860"],
    ["834 306 01 60 ext. 368008", "tel:+528343060160;ext=368008"],
    ["+18332080166", "tel:+18332080166"],
  ])("teléfono %s", (valor, enlace) => {
    expect(enlaceDe("phone", valor)).toBe(enlace);
  });

  test.each(["+523620239", "+5058333060235", "12345", "llámanos", "833 229 16 54 / 833 111 22 33", ""])("no enlaza el teléfono %p", (valor) => {
    expect(enlaceDe("phone", valor)).toBeNull();
  });

  test.each([
    ["website", "http://www.mcdonalds.com.mx/", "http://www.mcdonalds.com.mx/"],
    ["website", "HTTPS://WWW.MARDEDULCES.COM", "https://www.mardedulces.com/"],
    ["website", "WWW.CLUBDEINDUSTRIALES.COM", "https://www.clubdeindustriales.com/"],
    ["facebook", "https://www.facebook.com/103199095767850", "https://www.facebook.com/103199095767850"],
    ["twitter", "http://twitter.com/@Gabry_Bar", "http://twitter.com/@Gabry_Bar"],
  ] as const)("%s %s", (tipo, valor, enlace) => {
    expect(enlaceDe(tipo, valor)).toBe(enlace);
  });

  test.each([
    "javascript:alert(1)", "data:text/html,x", "ftp://archivos.mx", "SCulturaTampico", "correo@ejemplo.com",
    "https://usuario:clave@ejemplo.com", "https://ejemplo.com/menu   Menu", "https://localhost", "",
  ])("no enlaza la web %p", (valor) => {
    expect(enlaceDe("website", valor)).toBeNull();
  });
});

describe("contactos públicos", () => {
  const c = (value: string, primary?: true) => ({ value, source_records: ["denue:1"], ...(primary && { primary }) });

  test("sin contactos, lista vacía", () => {
    expect(contactosPublicos({})).toEqual([]);
  });

  test("el sitio principal primero, sin «other» ni procedencia interna", () => {
    expect(contactosPublicos({
      phone: [c("8333389403")], facebook: [c("https://www.facebook.com/1")], other: [c("SCulturaTampico")],
      website: [c("https://dos.mx"), c("https://uno.mx", true)],
    })).toEqual([
      { tipo: "website", valor: "https://uno.mx" }, { tipo: "website", valor: "https://dos.mx" },
      { tipo: "phone", valor: "8333389403" }, { tipo: "facebook", valor: "https://www.facebook.com/1" },
    ]);
  });

  test("el mismo destino escrito de otra forma cuenta una sola vez", () => {
    expect(contactosPublicos({
      phone: [c("+528332291654"), c("833 229 16 54"), c("(833) 229-1654")],
      website: [c("https://www.ejemplo.mx/"), c("EJEMPLO.MX")],
      facebook: [c("https://facebook.com/x"), c("https://www.facebook.com/x/")],
    })).toEqual([
      { tipo: "website", valor: "https://www.ejemplo.mx/" }, { tipo: "phone", valor: "+528332291654" },
      { tipo: "facebook", valor: "https://facebook.com/x" },
    ]);
  });

  test("lo vacío se descarta; lo que no se puede enlazar se conserva como texto, una vez", () => {
    expect(contactosPublicos({ phone: [c("   "), c(" 12345 "), c("12345")] })).toEqual([{ tipo: "phone", valor: "12345" }]);
  });
});

test("la ficha pública limpia dirección y contactos y conserva las fuentes", () => {
  const fuentes = [{ id: "denue", consultado: "2026-12-05" }, { id: "overture", consultado: null }];
  expect(fichaPublica({ direccion: "S/N", contactos: {}, fuentes })).toEqual({ direccion: null, contactos: [], fuentes });
});
