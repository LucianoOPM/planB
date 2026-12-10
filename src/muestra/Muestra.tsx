// Muestra temporal de los componentes compartidos. Solo existe con `bun run dev` (astro.config.mjs);
// se conserva hasta F6.7. Textos y datos de ejemplo, sin funcionalidad.
import { useState } from "react";
import Boton from "@components/Boton";
import Cabecera from "@components/Cabecera";
import { Campo, Selector } from "@components/Campo";
import Cargando from "@components/Cargando";
import Chip from "@components/Chip";
import Icono from "@components/Icono";
import Isla from "@components/Isla";
import Segmentado from "@components/Segmentado";
import SelectorUbicacion from "@components/SelectorUbicacion";
import Escenario, { ESCENARIOS } from "./Escenarios";
import type { DatosMapa } from "./mapa";
import PruebaMapa from "./PruebaMapa";

const MAPA = "Mapa: evaluación F6.6.1 (MapLibre + OpenFreeMap)";

const ISLAS = [
  { valor: "formulario", texto: "Formulario" },
  { valor: "resultados", texto: "Resultados" },
  { valor: "detalle", texto: "Detalle" },
  { valor: "cargando", texto: "Cargando" },
] as const;

export default function Muestra({ datosMapa }: { datosMapa: DatosMapa | null }) {
  const [unidad, setUnidad] = useState<"total" | "persona">("total");
  const [isla, setIsla] = useState<(typeof ISLAS)[number]["valor"]>("formulario");
  const [escenario, setEscenario] = useState("");
  const selector = (
    <Selector etiqueta="Pantallas con datos ficticios" value={escenario} onChange={(e) => setEscenario(e.target.value)}>
      <option value="">Componentes compartidos</option>
      {[...Object.keys(ESCENARIOS), MAPA].map((nombre) => (
        <option key={nombre}>{nombre}</option>
      ))}
    </Selector>
  );
  if (escenario) {
    return (
      <>
        <Cabecera>
          <SelectorUbicacion nombre="Tampico">{null}</SelectorUbicacion>
        </Cabecera>
        <main className="contenedor flex flex-1 flex-col pb-4">
          <div className="max-w-sm py-2">{selector}</div>
          {escenario === MAPA ? (
            datosMapa ? <PruebaMapa datos={datosMapa} /> : <p role="status">No hay catálogo: levanta PostgreSQL (`bun run db:up`) y recarga.</p>
          ) : (
            <Escenario nombre={escenario} />
          )}
        </main>
      </>
    );
  }
  return (
    <>
      <Cabecera>
        <SelectorUbicacion nombre="Parroquia del Sagrario Catedral de ejemplo con nombre largo">
          <div className="grid grid-cols-1 gap-3">
            <Boton variante="contorno">
              <Icono nombre="mira" /> Usar mi ubicación
            </Boton>
            <Campo etiqueta="Buscar un punto" icono="pin" placeholder="Plaza, parque, museo…" />
            <p className="text-sm text-secundario">Selector de ejemplo: aquí no busca nada.</p>
          </div>
        </SelectorUbicacion>
      </Cabecera>

      <main className="contenedor grid grid-cols-1 gap-8 pb-8 md:grid-cols-2">
        <p className="rounded-xl border-2 border-borde p-3 text-sm md:col-span-2">
          <strong>Muestra temporal de componentes.</strong> Solo en desarrollo; no es una pantalla de Plan B.
        </p>
        <div className="md:col-span-2">{selector}</div>

        <section className="grid grid-cols-1 content-start gap-3">
          <h1 className="text-titular">¿Qué hacemos hoy?</h1>
          <p className="text-pantalla">Título de pantalla</p>
          <p className="text-plan">Título de plan</p>
          <p className="text-subtitulo">Subtítulo: ¿cuántos somos?</p>
          <p>Cuerpo. Áéíóú ü ñ ¿? ¡! “comillas” — Café “El Ángel” 0123456789</p>
          <p className="text-sm text-secundario">Información secundaria · Horario no confirmado</p>
          <p className="text-precio tabular-nums">$400 – $650</p>
        </section>

        <section className="grid grid-cols-1 content-start justify-items-start gap-3">
          <h2 className="text-subtitulo">Botones</h2>
          <Boton>
            <Icono nombre="asterisco" /> Encontrar un plan
          </Boton>
          <Boton variante="contorno">Intentar de nuevo</Boton>
          <Boton variante="contorno" disabled>
            No disponible
          </Boton>
          <Boton variante="enlace">Busco algo sin gastar</Boton>
        </section>

        <section className="grid grid-cols-1 content-start gap-4">
          <h2 className="text-subtitulo">Campos y selección</h2>
          <Campo etiqueta="Punto de partida" icono="pin" placeholder="Plaza, parque, museo…" />
          <Campo etiqueta="Presupuesto" inputMode="numeric" defaultValue="-5" error="Escribe un monto de cero o más." />
          <Selector etiqueta="Tiempo disponible">
            <option>Sin especificar</option>
            <option>2 horas</option>
          </Selector>
          <Segmentado leyenda="¿Cómo contamos?" opciones={[{ valor: "total", texto: "En total" }, { valor: "persona", texto: "Por persona" }]} valor={unidad} onCambio={setUnidad} />
          {/* min-w-0: un fieldset no encoge por debajo de su contenido si no se le pide. */}
          <fieldset className="flex min-w-0 flex-wrap gap-2">
            <legend className="mb-2 text-subtitulo">¿Qué se antoja?</legend>
            <Chip defaultChecked>Sorpréndeme</Chip>
            {["Comer", "Conocer la ciudad", "Divertirse", "Relajarse", "Arte y cultura", "Salir de noche", "Aire libre", "Compras"].map((interes) => (
              <Chip key={interes}>{interes}</Chip>
            ))}
          </fieldset>
        </section>

        <section className="grid grid-cols-1 content-start gap-4">
          <h2 className="text-subtitulo">Carga, iconos e isla</h2>
          <Cargando>Armando tu plan…</Cargando>
          <p className="flex flex-wrap gap-3">
            {(["asterisco", "lapiz", "pin", "mira", "abajo", "volver", "check", "mas", "menos", "mapa", "externo", "aviso", "monitor", "sol", "luna"] as const).map((nombre) => (
              <Icono key={nombre} nombre={nombre} className="size-6" />
            ))}
          </p>
          <Segmentado leyenda="Isla que se ve abajo" opciones={ISLAS} valor={isla} onCambio={setIsla} />
        </section>
      </main>

      <Isla barra={isla !== "formulario"}>
        {isla === "formulario" && (
          <Boton>
            <Icono nombre="asterisco" /> Encontrar un plan
          </Boton>
        )}
        {isla === "resultados" && (
          <>
            <Boton variante="isla">
              <Icono nombre="lapiz" /> Editar
            </Boton>
            <Boton>
              <Icono nombre="asterisco" /> Dame más ideas
            </Boton>
          </>
        )}
        {isla === "detalle" && (
          <>
            <Boton variante="isla">
              <Icono nombre="volver" /> Volver
            </Boton>
            <Boton>
              <Icono nombre="mapa" /> Ver mapa
            </Boton>
          </>
        )}
        {isla === "cargando" && <Cargando>Armando tu plan…</Cargando>}
      </Isla>
    </>
  );
}
