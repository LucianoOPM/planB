// Página técnica de comprobación de F5: temporal, sin diseño; la F6 la retira (ROADMAP). Muestra en texto lo que hacen los
// hooks con las Actions reales. No escribe en la consola ni guarda nada en el navegador.
import { actions } from "astro:actions";
import { StrictMode, useEffect, useState } from "react";
import type { RespuestaPuntosReferencia } from "@contratos/puntos-referencia";
import { claveAlternativas, type Condiciones } from "@lib/busqueda";
import { useBusqueda } from "@hooks/useBusqueda";
import { useVista } from "@hooks/useVista";

const EJEMPLO: Condiciones = { presupuesto: { pesos: 1000, modalidad: "total" }, personas: 2, origen: { tipo: "municipio", codigo: "038" } };
const BOTON = "mr-2 mb-2 rounded border border-borde-campo px-3 py-1";
const texto = (valor: unknown) => JSON.stringify(valor, null, 1);

function Panel() {
  const { estado, buscar, generarMas, reintentar, consultar } = useBusqueda(actions);
  const { vista, editar, verResultados, abrirDetalle } = useVista(estado);
  const [entrada, setEntrada] = useState(() => texto(EJEMPLO));
  const [aviso, setAviso] = useState("");
  const [puntos, setPuntos] = useState<RespuestaPuntosReferencia["puntos"] | null>(null);
  // Solo en el navegador: la época cambia en cada carga y no debe renderizarse en el servidor.
  const [marca, setMarca] = useState<unknown>(undefined);
  useEffect(() => setMarca(window.history.state), [vista]);

  const { epoca, activa, tanda, pendiente, alternativas } = estado;

  function lanzar(nueva: boolean) {
    try {
      const resultado = buscar(JSON.parse(entrada), { nueva });
      setAviso(`buscar: ${resultado}`);
      if (resultado === "vigente") verResultados();
    } catch (e) {
      setAviso(`No se envió: ${(e as Error).message}`);
    }
  }

  async function cargarPuntos() {
    setAviso("puntos de referencia: cargando");
    try {
      const { data, error } = await actions.puntosReferencia({});
      setPuntos(data?.puntos ?? null);
      setAviso(error ? `puntos de referencia: ${error.code}` : `puntos de referencia: ${data.puntos.length}`);
    } catch {
      setAviso("puntos de referencia: sin red");
    }
  }

  function usarPunto(ref: string) {
    try {
      setEntrada(texto({ ...JSON.parse(entrada), origen: { tipo: "punto", ref } }));
    } catch (e) {
      setAviso(`No se cambió: ${(e as Error).message}`);
    }
  }

  const detalle = vista.vista === "detalle" ? { indice: vista.indice, plan: activa?.experiencias[vista.indice] } : null;

  return (
    <div className="mt-2 text-base">
      {vista.vista === "formulario" && (
        <section>
          <label className="block" htmlFor="condiciones">Condiciones de la búsqueda (JSON)</label>
          <textarea
            id="condiciones" rows={10} autoComplete="off" spellCheck={false} value={entrada}
            onChange={(e) => setEntrada(e.target.value)} className="mb-2 w-full border border-borde-campo font-mono text-sm"
          />
          <button type="button" className={BOTON} onClick={() => lanzar(false)}>Buscar</button>
          <button type="button" className={BOTON} onClick={() => lanzar(true)}>Búsqueda nueva</button>
          {activa && <button type="button" className={BOTON} onClick={verResultados}>Ver resultados</button>}
          <button type="button" className={BOTON} onClick={cargarPuntos}>Cargar puntos de referencia</button>
          <ul>
            {puntos?.slice(0, 15).map((p) => (
              <li key={p.ref}>
                <button type="button" className={BOTON} onClick={() => usarPunto(p.ref)}>Usar</button>
                {p.nombre} · {p.subcategoria} · {p.municipio} · {p.ref}
              </li>
            ))}
          </ul>
        </section>
      )}

      {vista.vista === "resultados" && activa && (
        <section>
          <h2>Resultados: {activa.experiencias.length}</h2>
          <ol start={0}>
            {activa.experiencias.map((plan, i) => (
              <li key={i}>
                <button type="button" className={BOTON} onClick={() => abrirDetalle(i)}>Detalle {i}</button>
                {plan.plantilla}: {plan.actividades.map((a) => a.lugar.nombre).join(" → ")}
              </li>
            ))}
          </ol>
          <button type="button" className={BOTON} onClick={generarMas}>Generar más</button>
          <button type="button" className={BOTON} onClick={editar}>Editar</button>
        </section>
      )}

      {detalle?.plan && (
        <section>
          <h2>Detalle {detalle.indice}: {detalle.plan.plantilla}</h2>
          <ol>
            {detalle.plan.actividades.map(({ ranura, lugar }) => {
              const consulta = alternativas[claveAlternativas(detalle.indice, ranura)];
              return (
                <li key={ranura}>
                  <button type="button" className={BOTON} onClick={() => consultar(detalle.indice, ranura)}>Alternativas de {ranura}</button>
                  {lugar.nombre} · {lugar.ref}
                  {consulta && (
                    <p>
                      {consulta.estado === "lista"
                        ? `Alternativas (${consulta.alternativas.length}, motivo ${consulta.motivo}): ${consulta.alternativas
                          .map((p) => p.actividades.find((a) => a.ranura === ranura)?.lugar.nombre).join(", ")}`
                        : texto(consulta)}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          <pre className="overflow-x-auto text-sm">{texto(detalle.plan)}</pre>
        </section>
      )}

      <p>{aviso}</p>
      <button type="button" className={BOTON} onClick={reintentar}>Reintentar</button>
      {marca !== undefined && (
        <pre id="estado" className="overflow-x-auto text-sm">
          {texto({
            vista, historyState: marca, epoca, tanda, pendiente, motivo: activa?.motivo, pocaVariedad: activa?.pocaVariedad,
            alternativas: Object.fromEntries(Object.entries(alternativas).map(([clave, c]) => [clave, c.estado])),
            memoria: activa?.memoria,
          })}
        </pre>
      )}
    </div>
  );
}

function Montaje() {
  const [montado, setMontado] = useState(true);
  return (
    <>
      <button type="button" className={BOTON} onClick={() => setMontado((m) => !m)}>{montado ? "Desmontar" : "Montar"}</button>
      {montado && <Panel />}
    </>
  );
}

/** `StrictMode` solo actúa en desarrollo: repite renders y efectos para destapar limpiezas incompletas. */
export default function Comprobacion() {
  return (
    <StrictMode>
      <Montaje />
    </StrictMode>
  );
}
