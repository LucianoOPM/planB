import { actions } from "astro:actions";
import { useEffect, useRef, useState } from "react";
import Boton from "@components/Boton";
import Cabecera from "@components/Cabecera";
import ElegirUbicacion from "@components/ElegirUbicacion";
import EstadoEnvio from "@components/EstadoEnvio";
import Formulario from "@components/Formulario";
import Icono from "@components/Icono";
import Isla from "@components/Isla";
import PantallaUbicacion from "@components/PantallaUbicacion";
import Resultados, { type AccionesDeResultados } from "@components/Resultados";
import SelectorUbicacion, { type ControlSelector } from "@components/SelectorUbicacion";
import { useBusqueda } from "@hooks/useBusqueda";
import { usePuntos } from "@hooks/usePuntos";
import { useUbicacion } from "@hooks/useUbicacion";
import { useVista } from "@hooks/useVista";
import { admiteReintento, type Condiciones, mismasCondiciones } from "@lib/busqueda";
import { atenderAviso } from "@lib/foco";
import { type Borrador, BORRADOR_INICIAL, componer, type Errores, erroresDelServidor } from "@lib/formulario";
import { claveDe } from "@lib/historial";
import { EXPERIENCIAS } from "@lib/resultados";
import { rotuloDe, type Ubicacion } from "@lib/ubicacion";

const pedirPuntos = () => actions.puntosReferencia({});

/** La isla principal (ARQUITECTURA §5.2): ubicación, formulario y resultados. Nada sale de la memoria. */
export default function Planificador() {
  const { ubicacion, intento, usarGps, elegir } = useUbicacion();
  const { puntos, cargar } = usePuntos(pedirPuntos);
  const { estado, buscar, generarMas, reintentar, descartar } = useBusqueda(actions);
  const { vista, editar, verResultados, abrirDetalle } = useVista(estado);
  const [borrador, setBorrador] = useState(BORRADOR_INICIAL);
  /** La última pulsación de la acción principal y los campos que quedaron avisados: se corrigen al escribir. */
  const [pulsacion, setPulsacion] = useState<{ n: number; campos: string[] }>({ n: 0, campos: [] });
  /** Con qué ubicación se pidió cada búsqueda: la cabecera puede mostrar ya otra. */
  const [origenes] = useState(() => new WeakMap<Condiciones, Ubicacion>());
  const selector = useRef<ControlSelector>(null);
  const principal = useRef<HTMLElement>(null);
  /** Lo que se pidió cambiar desde los resultados: al llegar al formulario, el foco va ahí. */
  const destino = useRef<Parameters<AccionesDeResultados["cambiar"]>[0]>(null);

  const actual = ubicacion ? componer(borrador, ubicacion) : null;
  // El fallo de una búsqueda se muestra mientras el formulario siga pidiendo lo mismo.
  const loPedido = !!estado.pendiente && !!actual?.condiciones && mismasCondiciones(estado.pendiente, actual.condiciones);
  // Solo lo avisado al pulsar: un campo que aparece después no sale ya en rojo.
  const errores: Errores = {
    ...(loPedido && estado.tanda.estado === "invalida" ? erroresDelServidor(estado.tanda.issues) : {}),
    ...Object.fromEntries(Object.entries(actual?.errores ?? {}).filter(([campo]) => pulsacion.campos.includes(campo))),
  };

  // Lo escrito ya tiene resultados: recuperarlos no pide nada; pedir otros es una acción aparte.
  const recuperable = !loPedido && !!estado.activa?.experiencias.length && !!actual?.condiciones && mismasCondiciones(estado.activa.condiciones, actual.condiciones);

  /** `nueva` pide desde cero aunque lo escrito ya tenga resultados; repetir una pedida que falló, también. */
  const enviar = (que = borrador, nueva = loPedido) => {
    if (!ubicacion) return;
    const { condiciones, errores: avisos } = componer(que, ubicacion);
    setPulsacion(({ n }) => ({ n: n + 1, campos: Object.keys(avisos) }));
    if (!condiciones) return;
    origenes.set(condiciones, ubicacion);
    // Sin cambios efectivos no se pide nada: se vuelve a lo que ya hay.
    if (buscar(condiciones, { nueva }) === "vigente") verResultados();
  };

  // Al enviar con avisos, propios o del servidor, se atiende el primero; un fallo se ve aunque se envíe con Enter desde arriba.
  useEffect(() => atenderAviso(principal.current), [pulsacion, estado.tanda.estado]);

  /** Abre «Más opciones» y pone el foco en el primero de esos controles que exista. */
  const enOpciones = (...controles: string[]) => {
    const opciones = principal.current?.querySelector("details");
    opciones?.setAttribute("open", "");
    controles.map((c) => opciones?.querySelector<HTMLElement>(c)).find(Boolean)?.focus();
  };
  const cambiarHora = () => enOpciones('input[type="time"]', 'input[type="date"]', 'input[type="radio"]:checked');

  // Al cambiar de vista el foco va a su título (no al cargar la página); al volver del detalle, al plan que se abrió.
  const vistaAnterior = useRef(vista);
  const clave = claveDe(vista);
  useEffect(() => {
    const anterior = vistaAnterior.current;
    vistaAnterior.current = vista;
    if (claveDe(anterior) === clave) return;
    const que = vista.vista === "formulario" ? destino.current : null;
    destino.current = null;
    if (que === "presupuesto") principal.current?.querySelector<HTMLElement>("#presupuesto")?.focus();
    else if (que === "tiempo") enOpciones('input[name$="-tiempo"]:checked');
    else if (que === "hora") cambiarHora();
    else if (que === "punto") selector.current?.abrir();
    else {
      const abierto = anterior.vista === "detalle" && vista.vista === "resultados" ? `[data-plan="${anterior.indice}"]` : "h1";
      principal.current?.querySelector<HTMLElement>(abierto)?.focus({ preventScroll: true });
    }
    // Solo al cambiar de pantalla; `clave` resume la vista.
  }, [clave]);

  const elegirLugar = (u: Ubicacion) => {
    elegir(u);
    selector.current?.cerrar();
  };
  const gpsDesdeElPanel = async () => {
    if (await usarGps()) selector.current?.cerrar();
  };

  const activa = estado.activa;
  /** Desde los resultados se cambia sobre la búsqueda que se ve, y el formulario queda diciendo lo mismo. */
  const buscarCon = (cambio: Partial<Condiciones>, enElFormulario: Partial<Borrador>) => {
    if (!activa) return;
    const condiciones = { ...activa.condiciones, ...cambio };
    const origen = origenes.get(activa.condiciones);
    if (origen) origenes.set(condiciones, origen);
    setBorrador((b) => ({ ...b, ...enElFormulario }));
    buscar(condiciones);
  };
  const acciones: AccionesDeResultados = {
    abrir: abrirDetalle,
    editar,
    cambiar: (que) => {
      destino.current = que;
      editar();
    },
    generarMas,
    reintentar,
    descartar,
    nueva: () => activa && buscar(activa.condiciones, { nueva: true }),
    ampliar: (radioKm) => {
      const origen = activa?.condiciones.origen;
      if (!origen || origen.tipo === "municipio") return;
      const km = radioKm as Borrador["radioKm"];
      buscarCon({ origen: { ...origen, radioKm: km } }, { radioKm: km });
    },
    salirAhora: () => buscarCon({ cuando: { modo: "hoy_ahora" } }, { cuando: "hoy_ahora" }),
  };

  const pintar = () => {
    if (!ubicacion) {
      return <PantallaUbicacion intento={intento} usarGps={usarGps} puntos={puntos} cargar={cargar} elegir={elegir} abrirSelector={() => selector.current?.abrir()} />;
    }
    if (vista.vista === "formulario" || !activa) {
      return (
        <Formulario borrador={borrador} cambiar={(cambio) => setBorrador((b) => ({ ...b, ...cambio }))} errores={errores} ubicacion={ubicacion} onEnviar={() => enviar()} reintento={loPedido && admiteReintento(estado)} onNueva={recuperable ? () => enviar(borrador, true) : undefined}>
          {(loPedido || (estado.pendiente && estado.tanda.estado === "cargando")) && (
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
      );
    }
    if (vista.vista === "detalle") {
      const plan = activa.experiencias[vista.indice];
      return (
        // shortcut: solo para comprobar la navegación; el detalle es F6.5.
        <>
          <section className="mx-auto flex w-full max-w-md flex-col gap-3 py-8">
            <h1 tabIndex={-1} className="text-pantalla focus-visible:outline-hidden">
              {EXPERIENCIAS[plan?.plantilla ?? ""]?.titulo ?? "Plan"}
            </h1>
            <p className="text-secundario">El detalle del plan todavía está en construcción.</p>
          </section>
          <Isla barra className="px-0!">
            <Boton variante="isla" onClick={() => window.history.back()}>
              <Icono nombre="volver" /> Volver
            </Boton>
          </Isla>
        </>
      );
    }
    const origen = origenes.get(activa.condiciones);
    return <Resultados key={estado.epoca} estado={{ ...estado, activa }} otroOrigen={origen === ubicacion ? undefined : origen} acciones={acciones} />;
  };

  return (
    <>
      <Cabecera>
        <SelectorUbicacion ref={selector} {...rotuloDe(ubicacion)}>
          <ElegirUbicacion intento={intento} usarGps={gpsDesdeElPanel} puntos={puntos} cargar={cargar} elegir={elegirLugar} />
        </SelectorUbicacion>
      </Cabecera>
      <main ref={principal} className="contenedor flex flex-1 flex-col pb-4">
        {pintar()}
      </main>
    </>
  );
}
