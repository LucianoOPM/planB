// Iconos propios de trazo simple. Siempre decorativos: el texto o el aria-label dan el significado.
const TRAZOS = {
  asterisco: "M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4",
  lapiz: "M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1ZM14.5 6.5l3 3",
  pin: "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21ZM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  mira: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v3M12 19v3M2 12h3M19 12h3",
  municipio: "M4 8V5h4M12 5l3 2 4-2v3M19 11v3M19 17v2h-4M11 19l-3-2-4 2v-3M4 13v-2",
  reloj: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 8v4l3 2",
  abajo: "m6 9 6 6 6-6",
  volver: "M19 12H5m6-6-6 6 6 6",
  check: "m5 12.5 4.5 4.5L19 7.5",
  mas: "M12 5v14M5 12h14",
  menos: "M5 12h14",
  mapa: "M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4Zm0 0v13.5M15 6.5V20",
  externo: "M14 4h6v6M20 4l-8 8M18 14v5H5V6h5",
  aviso: "M12 4 2.5 20h19L12 4Zm0 6v4m0 3v.01",
  monitor: "M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 20h8M12 16v4",
  sol: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  luna: "M20.5 14.5a8.5 8.5 0 1 1-11-11 8.5 8.5 0 0 0 11 11Z",
  derecha: "m9 6 6 6-6 6",
  cafe: "M5 10h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-5ZM16 11h1.5a2.5 2.5 0 0 1 0 5H16M8.500 3v3M12.500 3v3",
  cubiertos: "M7 3v18M4.500 3v5a2.500 2.500 0 0 0 5 0V3M17 21V3c-2.500 1.500-3.500 4-3.500 7.500V14H17",
  museo: "M3 9 12 4l9 5H3ZM6 11v6M10 11v6M14 11v6M18 11v6M3 20h18",
  arbol: "M12 4a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11ZM12 12v9",
  boleto: "M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7ZM14 7v2M14 11v2M14 15v2",
  bolsa: "M6 8h12l1 12H5L6 8ZM9 10V7a3 3 0 0 1 6 0v3",
  ruta: "M6 16a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5ZM18 3a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5ZM8.500 18.500H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.500",
  duda: "M9 9a3 3 0 1 1 4.500 2.600c-1 .600-1.500 1.200-1.500 2.400M12 18v.010",
  etiqueta: "M4 4h8l8 8-8 8-8-8V4ZM8.500 8.500v.010",
  aprox: "M4 10c2.500-3 5-3 8 0s5.500 3 8 0M4 16c2.500-3 5-3 8 0s5.500 3 8 0",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v5M12 8v.010",
  cambiar: "M4 8h15m-3-3 3 3-3 3M20 16H5m3-3-3 3 3 3",
  telefono: "M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1Z",
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export default function Icono({ nombre, className = "size-5" }: { nombre: NombreIcono; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
