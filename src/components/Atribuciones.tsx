import type { Plan } from "@lib/busqueda";
import { FUENTES, fuentesDe } from "@lib/resultados";

// En pestaña aparte: salir de la página perdería los resultados, que solo viven en memoria.
const FUERA = { target: "_blank", rel: "noreferrer", className: "text-enlace underline" };

/** De dónde salió lo que se muestra, con el detalle en «Acerca de los datos». */
export default function Atribuciones({ planes }: { planes: Plan[] }) {
  const fuentes = fuentesDe(planes);
  if (!fuentes.length) return null;
  return (
    <footer className="flex flex-col items-start gap-1 border-t border-linea pt-3 text-xs text-secundario">
      <p>
        Datos:{" "}
        {fuentes.map((id, i) => (
          <span key={id}>
            {i > 0 && " · "}
            {id === "osm" ? (
              <a href="https://www.openstreetmap.org/copyright" {...FUERA}>
                {FUENTES[id]}
              </a>
            ) : (
              FUENTES[id]
            )}
          </span>
        ))}
      </p>
      <a href="/acerca-de-los-datos" {...FUERA}>
        Acerca de los datos
      </a>
    </footer>
  );
}
