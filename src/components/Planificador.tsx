import { useEffect, useState } from "react";

// Isla provisional de F1: solo comprueba la hidratación y la interacción en el cliente. La F6 la sustituye.
export default function Planificador() {
  const [hidratada, setHidratada] = useState(false);
  const [pulsaciones, setPulsaciones] = useState(0);
  useEffect(() => setHidratada(true), []);

  return (
    <section className="mt-6 rounded-lg bg-superficie p-4 shadow-sm">
      <p role="status">{hidratada ? `Interfaz interactiva. Pulsaciones: ${pulsaciones}` : "Cargando la interfaz…"}</p>
      <button
        type="button"
        disabled={!hidratada}
        onClick={() => setPulsaciones((n) => n + 1)}
        className="mt-3 min-h-11 rounded-md bg-acento px-4 text-superficie disabled:opacity-50"
      >
        Probar interacción
      </button>
    </section>
  );
}
