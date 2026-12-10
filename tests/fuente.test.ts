// La fuente local cubre el español y la puntuación que usa el catálogo, y es variable en el rango que declara Astro.
import { describe, expect, test } from "bun:test";
import { brotliDecompressSync } from "node:zlib";

const RUTA = "src/assets/fonts/PlusJakartaSans-variable.woff2";
// Etiquetas conocidas del directorio de WOFF2, en el orden de la especificación (solo hasta las que puede traer esta fuente).
const ETIQUETAS = "cmap head hhea hmtx maxp name OS/2 post cvt· fpgm glyf loca prep CFF· VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG· sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar".split(" ");

/** Tablas de un WOFF2. Solo se usan cmap y fvar, que van sin transformar. */
function tablas(woff2: Buffer): Map<string, Buffer> {
  let i = 48;
  const base128 = () => {
    let valor = 0;
    let byte: number;
    do valor = valor * 128 + ((byte = woff2[i++]!) & 0x7f);
    while (byte & 0x80);
    return valor;
  };
  const indice = Array.from({ length: woff2.readUInt16BE(12) }, () => {
    const banderas = woff2[i++]!;
    let etiqueta = ETIQUETAS[banderas & 0x3f];
    if ((banderas & 0x3f) === 63) etiqueta = woff2.toString("latin1", i, (i += 4));
    const original = base128();
    const version = banderas >> 6;
    const transformada = etiqueta === "glyf" || etiqueta === "loca" ? version !== 3 : version !== 0;
    return { etiqueta: etiqueta!, largo: transformada ? base128() : original };
  });
  const datos = brotliDecompressSync(woff2.subarray(i, i + woff2.readUInt32BE(20)));
  let desde = 0;
  return new Map(indice.map(({ etiqueta, largo }) => [etiqueta, datos.subarray(desde, (desde += largo))]));
}

/** Puntos de código con glifo, de las subtablas de formato 4 y 12 del cmap. */
function cubiertos(cmap: Buffer): Set<number> {
  const salida = new Set<number>();
  for (let r = 0; r < cmap.readUInt16BE(2); r++) {
    const t = cmap.readUInt32BE(8 + r * 8);
    if (cmap.readUInt16BE(t) === 12) {
      for (let g = 0; g < cmap.readUInt32BE(t + 12); g++) {
        for (let c = cmap.readUInt32BE(t + 16 + g * 12); c <= cmap.readUInt32BE(t + 20 + g * 12); c++) salida.add(c);
      }
    } else if (cmap.readUInt16BE(t) === 4) {
      const n = cmap.readUInt16BE(t + 6) / 2;
      for (let s = 0; s < n; s++) {
        const fin = cmap.readUInt16BE(t + 14 + s * 2);
        const inicio = cmap.readUInt16BE(t + 16 + n * 2 + s * 2);
        const delta = cmap.readInt16BE(t + 16 + n * 4 + s * 2);
        const posicion = t + 16 + n * 6 + s * 2;
        const salto = cmap.readUInt16BE(posicion);
        for (let c = inicio; c <= fin && c !== 0xffff; c++) {
          const glifo = salto ? cmap.readUInt16BE(posicion + salto + (c - inicio) * 2) : (c + delta) & 0xffff;
          if (glifo) salida.add(c);
        }
      }
    }
  }
  return salida;
}

const fuente = tablas(Buffer.from(await Bun.file(RUTA).arrayBuffer()));

describe("Plus Jakarta Sans local", () => {
  test("cubre el español, los montos y la puntuación de los nombres del catálogo", () => {
    const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
    const exigidos = `${ascii}áéíóúüñÁÉÍÓÚÜÑ¿¡°ºª½–—‘’“”…·•´¨èòâäēōū×`;
    const glifos = cubiertos(fuente.get("cmap")!);
    expect([...exigidos].filter((c) => !glifos.has(c.codePointAt(0)!))).toEqual([]);
  });

  test("es variable de 200 a 800", () => {
    const fvar = fuente.get("fvar")!;
    const eje = fvar.readUInt16BE(4);
    expect([fvar.toString("latin1", eje, eje + 4), fvar.readInt32BE(eje + 4) / 65536, fvar.readInt32BE(eje + 12) / 65536]).toEqual(["wght", 200, 800]);
  });

  test("publica su licencia completa, también en la imagen", async () => {
    const licencia = await Bun.file("public/licencias/plus-jakarta-sans-OFL.txt").text();
    expect(licencia).toContain("Copyright 2020 The Plus Jakarta Sans Project Authors");
    expect(licencia).toContain("SIL OPEN FONT LICENSE Version 1.1");
    // .dockerignore es una lista de permitidos: sin esta línea, public/ no llega a la compilación de la imagen.
    expect(await Bun.file(".dockerignore").text()).toMatch(/^!public\r?$/m);
  });
});
