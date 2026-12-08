import { actions } from "astro:actions";
import { useEffect, useRef, useState } from "react";
import Boton from "@components/Boton";
import Cabecera from "@components/Cabecera";
import ElegirUbicacion from "@components/ElegirUbicacion";
import EstadoEnvio from "@components/EstadoEnvio";
import Formulario from "@components/Formulario";
import Icono from "@components/Icono";
import PantallaUbicacion from "@components/PantallaUbicacion";
import SelectorUbicacion, { type ControlSelector } from "@components/SelectorUbicacion";
import { useBusqueda } from "@hooks/useBusqueda";
import { usePuntos } from "@hooks/usePuntos";
import { useUbicacion } from "@hooks/useUbicacion";
import { useVista } from "@hooks/useVista";
import { admiteReintento, mismasCondiciones } from "@lib/busqueda";
import { atenderAviso } from "@lib/foco";
import { type Borrador, BORRADOR_INICIAL, componer, type Errores, erroresDelServidor } from "@lib/formulario";
import { rotuloDe, type Ubicacion } from "@lib/ubicacion";

const pedirPuntos = () => actions.puntosReferencia({});

/** La isla principal (ARQUITECTURA §5.2): ubicación, formulario y, desde F6.4, resultados. Nada sale de la memoria. */
export default function Planificador() {
  const { ubicacion, intento, usarGps, elegir } = useUbicacion();
  const { puntos, cargar } = usePuntos(pedirPuntos);
  const { estado, buscar } = useBusqueda(actions);
  const { vista, editar, verResultados } = useVista(estado);
  const [borrador, setBorrador] = useState(BORRADOR_INICIAL);
  /** La última pulsación de la acción principal y los campos que quedaron avisados: se corrigen al escribir. */
  const [pulsacion, setPulsacion] = useState<{ n: number; campos: string[] }>({ n: 0, campos: [] });
  const selector = useRef<ControlSelector>(null);
  const principal = useRef<HTMLElement>(null);

  const actual = ubicacion ? componer(borrador, ubicacion) : null;
  // El fallo de una búsqueda se muestra mientras el formulario siga pidiendo lo mismo.
  const loPedido = !!estado.pendiente && !!actual?.condiciones && mismasCondiciones(estado.pendiente, actual.condiciones);
  // Solo lo avisado al pulsar: un campo que aparece después no sale ya en rojo.
  const errores: Errores = {
    ...(loPedido && estado.tanda.estado === "invalida" ? erroresDelServidor(estado.tanda.issues) : {}),
    ...Object.fromEntries(Object.entries(actual?.errores ?? {}).filter(([campo]) => pulsacion.campos.includes(campo))),
  };

  const enviar = (que = borrador) => {
    if (!ubicacion) return;
    const { condiciones, errores: avisos } = componer(que, ubicacion);
    setPulsacion(({ n }) => ({ n: n + 1, campos: Object.keys(avisos) }));
    // Sin cambios efectivos no se pide nada: se vuelve a lo que ya hay.
    if (condiciones && buscar(condiciones) === "vigente") verResultados();
  };

  // Al enviar con avisos, propios o del servidor, se atiende el primero; un fallo se ve aunque se envíe con Enter desde arriba.
  useEffect(() => atenderAviso(principal.current), [pulsacion, estado.tanda.estado]);

  // Al cambiar de vista, el foco va a su título; no al cargar la página.
  const vistaAnterior = useRef(vista.vista);
  useEffect(() => {
    if (vistaAnterior.current === vista.vista) return;
    vistaAnterior.current = vista.vista;
    principal.current?.querySelector<HTMLElement>("h1")?.focus();
  }, [vista.vista]);

  const elegirLugar = (u: Ubicacion) => {
    elegir(u);
    selector.current?.cerrar();
  };
  const gpsDesdeElPanel = async () => {
    if (await usarGps()) selector.current?.cerrar();
  };
  const cambiarHora = () => {
    const opciones = principal.current?.querySelector("details");
    opciones?.setAttribute("open", "");
    (opciones?.querySelector<HTMLElement>('input[type="time"]') ?? opciones?.querySelector<HTMLElement>('input[type="date"]'))?.focus();
  };

  const experiencias = estado.activa?.experiencias.length ?? 0;

  return (
    <>
      <Cabecera>
        <SelectorUbicacion ref={selector} {...rotuloDe(ubicacion)}>
          <ElegirUbicacion intento={intento} usarGps={gpsDesdeElPanel} puntos={puntos} cargar={cargar} elegir={elegirLugar} />
        </SelectorUbicacion>
      </Cabecera>
      <main ref={principal} className="contenedor flex flex-1 flex-col pb-4">
        {!ubicacion ? (
          <PantallaUbicacion intento={intento} usarGps={usarGps} puntos={puntos} cargar={cargar} elegir={elegir} abrirSelector={() => selector.current?.abrir()} />
        ) : vista.vista === "formulario" ? (
          <Formulario borrador={borrador} cambiar={(cambio) => setBorrador((b) => ({ ...b, ...cambio }))} errores={errores} ubicacion={ubicacion} onEnviar={() => enviar()} reintento={loPedido && admiteReintento(estado)}>
            {(loPedido || estado.tanda.estado === "cargando") && (
              <EstadoEnvio
                tanda={estado.tanda}
                modo={estado.pendiente?.cuando?.modo ?? "hoy_ahora"}
                salirAhora={() => {
                  const ahora: Borrador = { ...borrador, cuando: "hoy_ahora" };
                  setBorrador(ahora);
                  enviar(ahora);
                }}
                cambiarHora={cambiarHora}
                elegirOtro={() => selector.current?.abrir()}
              />
            )}
          </Formulario>
        ) : (
          // shortcut: pantalla provisional; la presentación de los resultados y del detalle es F6.4 y F6.5.
          <section className="mx-auto flex w-full max-w-md flex-col items-start gap-4 py-8">
            {/* Recibe el foco al llegar, pero no es un control: sin anillo. */}
            <h1 tabIndex={-1} className="text-pantalla focus-visible:outline-hidden">
              {experiencias ? `Encontramos ${experiencias === 1 ? "un plan" : `${experiencias} planes`}.` : "No encontramos un plan con estas opciones."}
            </h1>
            <p className="text-secundario">
              {experiencias ? "La pantalla de resultados todavía está en construcción." : "Probemos con algo diferente."}
            </p>
            <Boton variante="contorno" onClick={editar}>
              <Icono nombre="lapiz" />
              Editar
            </Boton>
          </section>
        )}
      </main>
    </>
  );
}
