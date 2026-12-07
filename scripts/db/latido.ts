// medir-carga.ts lo carga con --preload en el servidor que arranca: escribe cada rato en que el event loop no atendió.
const CADA_MS = 10;
const DESDE_MS = 40; // por debajo se confunde con la resolución del temporizador del sistema

let antes = performance.now();
setInterval(() => {
  const ahora = performance.now();
  if (ahora - antes >= DESDE_MS) process.stdout.write(`latido ${Date.now()} ${(ahora - antes).toFixed(0)}\n`);
  antes = ahora;
}, CADA_MS);
