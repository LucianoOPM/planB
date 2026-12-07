// Los tokens de global.css son los aprobados en DESIGN §13 y sus parejas cumplen el contraste, en ambos temas.
import { describe, expect, test } from "bun:test";

const css = await Bun.file("src/styles/global.css").text();

// [claro, oscuro]; con un solo valor, el mismo en los dos.
const APROBADOS: Record<string, [string, string?]> = {
  coral: ["#ff6948"],
  amarillo: ["#ffd447"],
  azul: ["#3975ef"],
  menta: ["#36c9a3"],
  crema: ["#fff8ee"],
  carbon: ["#212121"],
  fondo: ["#fff8ee", "#1a1917"],
  texto: ["#212121", "#f5efe4"],
  secundario: ["#5c5750", "#bdb5a8"],
  enlace: ["#2456c4", "#8fb4ff"],
  borde: ["#8a8378", "#7e776b"],
  linea: ["#e7decf", "#38352f"],
  seleccion: ["#e3f7f1", "#173a31"],
  error: ["#b3261e", "#ff8a80"],
  isla: ["#212121", "#34312b"],
  "isla-borde": ["#212121", "#57524a"],
  "isla-texto": ["#fff8ee", "#f5efe4"],
};

function hex(oklch: string): string {
  const [L, C, H] = /oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)/.exec(oklch)!.slice(1).map(Number) as [number, number, number];
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L / 100 + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L / 100 - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L / 100 - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const canal = (c: number) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));
  return `#${[4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((c) => canal(c).toString(16).padStart(2, "0")).join("")}`;
}

// Solo cuenta un oklch() directo: el claro en @theme y, para los semánticos, el oscuro en su bloque.
const leer = (bloque: RegExp) => new Map([...(bloque.exec(css)?.[1] ?? "").matchAll(/--color-([a-z-]+):\s*(oklch\([^)]*\));/g)].map(([, nombre, valor]) => [nombre!, hex(valor!)]));
const claros = leer(/@theme \{([\s\S]*?)\n\}/);
const oscuros = leer(/@variant oscuro \{([\s\S]*?)\}/);
const tokens = new Map([...claros].map(([nombre, claro]) => [nombre, [claro, oscuros.get(nombre) ?? claro] as [string, string]]));

function contraste(uno: string, otro: string): number {
  const luz = (color: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(color.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [clara, oscura] = [luz(uno), luz(otro)].sort((x, y) => y - x) as [number, number];
  return (clara + 0.05) / (oscura + 0.05);
}

// Texto: 4.5:1. Bordes de control y contorno de foco: 3:1.
const PAREJAS: [string, string, number][] = [
  ["texto", "fondo", 4.5],
  ["secundario", "fondo", 4.5],
  ["enlace", "fondo", 4.5],
  ["error", "fondo", 4.5],
  ["texto", "seleccion", 4.5],
  ["fondo", "texto", 4.5], // segmento elegido
  ["borde", "fondo", 3],
  ["carbon", "coral", 4.5],
  ["carbon", "amarillo", 4.5],
  ["carbon", "menta", 4.5],
  ["isla-texto", "isla", 4.5],
  ["amarillo", "isla", 3], // foco dentro de la isla
];

describe("tokens de color", () => {
  test("son los aprobados, escritos en OKLCH", () => {
    expect(Object.fromEntries(tokens)).toEqual(Object.fromEntries(Object.entries(APROBADOS).map(([n, [claro, oscuro]]) => [n, [claro, oscuro ?? claro]])));
    expect([...oscuros.keys()].filter((nombre) => !claros.has(nombre))).toEqual([]);
  });

  test.each(PAREJAS)("%s sobre %s alcanza %d:1 en claro y oscuro", (frente, fondo, minimo) => {
    for (const tema of [0, 1] as const) expect(contraste(tokens.get(frente)![tema], tokens.get(fondo)![tema])).toBeGreaterThanOrEqual(minimo);
  });
});
