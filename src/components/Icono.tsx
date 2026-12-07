// Iconos propios de trazo simple. Siempre decorativos: el texto o el aria-label dan el significado.
const TRAZOS = {
  asterisco: "M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4",
  lapiz: "M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1ZM14.5 6.5l3 3",
  pin: "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21ZM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  mira: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v3M12 19v3M2 12h3M19 12h3",
  abajo: "m6 9 6 6 6-6",
  volver: "M19 12H5m6-6-6 6 6 6",
  check: "m5 12.5 4.5 4.5L19 7.5",
  mas: "M12 5v14M5 12h14",
  menos: "M5 12h14",
  mapa: "M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4Zm0 0v13.5M15 6.5V20",
  externo: "M14 4h6v6M20 4l-8 8M18 14v5H5V6h5",
  aviso: "M12 4 2.5 20h19L12 4Zm0 6v4m0 3v.01",
  apariencia: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4a5 5 0 0 1 0 10V7Z",
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export default function Icono({ nombre, className = "size-5" }: { nombre: NombreIcono; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
