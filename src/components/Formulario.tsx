import { type FormEvent, type ReactNode, useId } from "react";
import Boton from "@components/Boton";
import { Campo } from "@components/Campo";
import Chip from "@components/Chip";
import Contador from "@components/Contador";
import Icono from "@components/Icono";
import Isla from "@components/Isla";
import Segmentado from "@components/Segmentado";
import { INTERESES, LIMITES } from "@config/entrada";
import { avisoMenores, type Borrador, equivalencia, type Errores, ETIQUETA_INTERES, type Interes, leerPesos, resumenOpciones } from "@lib/formulario";
import type { Ubicacion } from "@lib/ubicacion";
import { horaLocal } from "@plan/dominio/experiencia";

const TIEMPOS = [null, 60, 120, 180, 240, 360, "otra"] as const;
const FECHAS = [
  { valor: "hoy_ahora", texto: "Hoy, desde ahora" },
  { valor: "indicada", texto: "Fecha y hora" },
  { valor: "propuesta", texto: "Solo la fecha" },
] as const;

const PREGUNTA = "text-subtitulo font-bold";
const PISTA = "text-sm text-secundario";

function Aviso({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="flex gap-2 text-sm text-error">
      <Icono nombre="aviso" className="size-4" />
      {children}
    </p>
  );
}

/** Un grupo de las opciones avanzadas. */
function Grupo({ leyenda, pista, children }: { leyenda: string; pista?: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 border-t border-linea py-4">
      <legend className="float-left w-full font-bold">{leyenda}</legend>
      <div className="clear-left flex flex-col gap-3 pt-2">
        {pista && <p className={PISTA}>{pista}</p>}
        {children}
      </div>
    </fieldset>
  );
}

type Props = {
  borrador: Borrador;
  cambiar: (cambio: Partial<Borrador>) => void;
  errores: Errores;
  ubicacion: Ubicacion;
  onEnviar: () => void;
  /** La búsqueda pedida falló y el formulario sigue pidiendo lo mismo: la acción la repite y así se llama. */
  reintento?: boolean;
  /** Solo si ya hay resultados para lo que dice: la acción principal los recupera y esto pide otros desde cero. */
  onNueva?: () => void;
  /** Lo que pasa con la búsqueda pedida: espera o fallo. Va junto a la acción. */
  children?: ReactNode;
};

/** El formulario de PRODUCTO §2.1. No guarda nada: el borrador vive en quien lo usa. */
export default function Formulario({ borrador: b, cambiar, errores, ubicacion, onEnviar, reintento, onNueva, children }: Props) {
  const nombre = useId();
  const hoy = horaLocal(new Date()).fecha;
  const dia = (mas: number) => new Date(Date.parse(hoy) + mas * 864e5).toISOString().slice(0, 10);
  const menoresDeMas = avisoMenores(b) ?? errores.menores;
  const equivale = equivalencia(b.presupuesto, b.modalidad, b.personas);

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    onEnviar();
  };
  const alternar = (interes: Interes) =>
    cambiar({ intereses: b.intereses.includes(interes) ? b.intereses.filter((i) => i !== interes) : INTERESES.filter((i) => i === interes || b.intereses.includes(i)) });

  return (
    // En una columna la acción flota al pie; en dos, va tras las opciones y las columnas llegan a los bordes de la cabecera.
    <form noValidate onSubmit={enviar} className="mx-auto flex w-full max-w-md flex-col lg:grid lg:max-w-none lg:grid-cols-2 lg:grid-rows-[auto_auto_auto_1fr] lg:gap-x-24">
      <div className="flex min-w-0 flex-col lg:row-span-4">
        <div className="flex items-center justify-between gap-4 py-2">
          <h1 tabIndex={-1} className="max-w-[8em] min-w-0 text-titular focus-visible:outline-hidden lg:max-w-none lg:text-[3.25rem]">
            ¿Qué hacemos hoy?
          </h1>
          <div aria-hidden="true" className="relative size-24 shrink-0 max-[22.5rem]:hidden">
            <span className="absolute top-0 right-0 size-16 rounded-full bg-amarillo" />
            <span className="absolute bottom-1 left-0 size-11 -rotate-12 rounded-xl bg-menta" />
            <span className="absolute right-2 bottom-2 size-4 rounded-full bg-azul" />
          </div>
        </div>

        <div className="flex flex-col gap-2 py-4">
          <label htmlFor="presupuesto" className={PREGUNTA}>
            ¿Con cuánto contamos?
          </label>
          <div className={`flex items-center gap-2 border-b-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-enlace ${errores.presupuesto ? "border-error" : b.presupuesto ? "border-texto" : "border-borde"}`}>
            <span aria-hidden="true" className={`text-[min(3.25rem,13vw)] font-extrabold ${b.presupuesto ? "" : "text-secundario"}`}>
              $
            </span>
            <input
              id="presupuesto"
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="done"
              size={1}
              placeholder="¿cuánto?"
              value={b.presupuesto}
              onChange={(e) => cambiar({ presupuesto: e.target.value })}
              onBlur={() => {
                const pesos = leerPesos(b.presupuesto);
                if (pesos !== null) cambiar({ presupuesto: pesos.toLocaleString("es-MX") });
              }}
              aria-invalid={errores.presupuesto ? true : undefined}
              aria-describedby={errores.presupuesto ? "presupuesto-aviso" : undefined}
              className="min-w-0 flex-1 bg-transparent py-1 text-[min(3.25rem,13vw)] font-extrabold tabular-nums placeholder:text-[min(1.75rem,8vw)] placeholder:text-secundario focus-visible:outline-hidden"
            />
            {b.presupuesto && (
              <span aria-hidden="true" className="text-sm font-bold text-secundario">
                MXN
              </span>
            )}
            <label htmlFor="presupuesto" className="p-2 text-secundario max-[22.5rem]:hidden">
              <Icono nombre="lapiz" />
              <span className="sr-only">Escribir el monto</span>
            </label>
          </div>
          {errores.presupuesto && <Aviso id="presupuesto-aviso">{errores.presupuesto}</Aviso>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Segmentado
              leyenda="El monto es"
              leyendaOculta
              opciones={[
                { valor: "total", texto: "En total" },
                { valor: "persona", texto: "Por persona" },
              ]}
              valor={b.modalidad}
              onCambio={(modalidad) => cambiar({ modalidad })}
            />
            <p aria-live="polite" className={`${PISTA} tabular-nums`}>
              {equivale}
            </p>
          </div>
          <Boton variante="enlace" className="self-start" onClick={() => cambiar({ presupuesto: "0" })}>
            Busco algo sin gastar
          </Boton>
          {leerPesos(b.presupuesto) === 0 && <p className={PISTA}>Solo actividades sin costo. Llegar puede costar: el transporte no está incluido.</p>}
        </div>

        <div role="group" aria-labelledby={`${nombre}-personas`} className="flex flex-wrap items-center justify-between gap-3 border-t border-linea py-4">
          <p id={`${nombre}-personas`} className={PREGUNTA}>
            ¿Cuántos somos?
          </p>
          <Contador valor={b.personas} min={1} max={LIMITES.personas} que="una persona" onCambio={(personas) => cambiar({ personas })} />
        </div>
      </div>

      <fieldset className="min-w-0 border-t border-linea py-4 lg:border-t-0">
        <legend className={`float-left w-full ${PREGUNTA}`}>¿Qué se antoja?</legend>
        <div className="clear-left flex flex-wrap gap-2 pt-3">
          <Chip checked={b.intereses.length === 0} onChange={() => cambiar({ intereses: [] })}>
            Sorpréndeme
          </Chip>
          {INTERESES.map((interes) => (
            <Chip key={interes} checked={b.intereses.includes(interes)} onChange={() => alternar(interes)}>
              {ETIQUETA_INTERES[interes]}
            </Chip>
          ))}
        </div>
      </fieldset>

      <details className="group min-w-0 border-t border-linea">
        <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="block font-bold">Más opciones</span>
            <span className={`block ${PISTA}`}>{resumenOpciones(b, ubicacion)}</span>
          </span>
          {/* No `group-open:`: añade selectores que los navegadores del stack no conocen. */}
          <Icono nombre="abajo" className="size-5 group-[[open]]:rotate-180" />
        </summary>

        <Grupo leyenda="¿Cuándo?">
          {FECHAS.map(({ valor, texto }) => (
            <div key={valor} className="flex flex-col gap-2">
              <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
                <input type="radio" name={`${nombre}-cuando`} checked={b.cuando === valor} onChange={() => cambiar({ cuando: valor })} className="size-5 shrink-0 accent-texto" />
                {texto}
              </label>
              {b.cuando === valor && valor !== "hoy_ahora" && (
                <div className="flex flex-wrap gap-3 pl-8">
                  <div className="min-w-40 flex-1">
                    {/* Con «solo la fecha», hoy ya no se puede: hoy es «desde ahora» o con hora. */}
                    <Campo etiqueta="Día" type="date" min={valor === "propuesta" ? dia(1) : hoy} max={dia(LIMITES.horizonteDias)} value={b.fecha} onChange={(e) => cambiar({ fecha: e.target.value })} error={errores.fecha} />
                  </div>
                  {valor === "indicada" && (
                    <div className="min-w-32 flex-1">
                      <Campo etiqueta="Hora" type="time" value={b.hora} onChange={(e) => cambiar({ hora: e.target.value })} error={errores.hora} />
                    </div>
                  )}
                </div>
              )}
              {valor === "propuesta" && <p className={`-mt-3 pl-8 ${PISTA}`}>Te sugerimos la hora. Hasta {LIMITES.horizonteDias} días adelante.</p>}
            </div>
          ))}
        </Grupo>

        <Grupo leyenda="¿Cuánto tiempo tienen?" pista="Es un máximo. Si no lo indicas, cada plan dura lo que pidan sus paradas.">
          <div className="flex flex-wrap gap-2">
            {TIEMPOS.map((tiempo) => (
              <Chip key={String(tiempo)} type="radio" name={`${nombre}-tiempo`} checked={b.tiempo === tiempo} onChange={() => cambiar({ tiempo })}>
                {tiempo === null ? "Sin especificar" : tiempo === "otra" ? "Otra" : `${tiempo / 60} h`}
              </Chip>
            ))}
          </div>
          {b.tiempo === "otra" && (
            <div className="flex flex-wrap gap-3">
              <div className="w-32">
                <Campo etiqueta="Horas" inputMode="numeric" size={1} value={b.horas} onChange={(e) => cambiar({ horas: e.target.value })} aria-invalid={errores.tiempo ? true : undefined} aria-describedby={errores.tiempo ? `${nombre}-tiempo-aviso` : undefined} />
              </div>
              <div className="w-32">
                <Campo etiqueta="Minutos" inputMode="numeric" size={1} value={b.minutos} onChange={(e) => cambiar({ minutos: e.target.value })} aria-invalid={errores.tiempo ? true : undefined} aria-describedby={errores.tiempo ? `${nombre}-tiempo-aviso` : undefined} />
              </div>
            </div>
          )}
          {errores.tiempo && <Aviso id={`${nombre}-tiempo-aviso`}>{errores.tiempo}</Aviso>}
        </Grupo>

        <Grupo leyenda="¿Van menores de edad?" pista="Sirve para tarifas y avisos. No pedimos edades.">
          <div className="flex flex-wrap gap-2">
            {(["sin", "no", "si"] as const).map((valor) => (
              <Chip key={valor} type="radio" name={`${nombre}-menores`} checked={b.menores === valor} onChange={() => cambiar({ menores: valor })}>
                {{ sin: "Sin indicar", no: "No", si: "Sí" }[valor]}
              </Chip>
            ))}
          </div>
          {b.menores === "si" && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold">¿Cuántos de {b.personas === 1 || menoresDeMas ? "ellos" : `los ${b.personas}`}?</p>
              <Contador valor={b.cuantosMenores} min={1} max={b.personas} que="un menor" onCambio={(cuantosMenores) => cambiar({ cuantosMenores })} aviso={menoresDeMas ? `${nombre}-menores-aviso` : undefined} />
            </div>
          )}
          {menoresDeMas && (
            <div role="status">
              <Aviso id={`${nombre}-menores-aviso`}>{menoresDeMas} Cambia cuántos son o cuántos menores van.</Aviso>
            </div>
          )}
        </Grupo>

        {ubicacion.tipo === "municipio" ? (
          <p className={`border-t border-linea py-4 ${PISTA}`}>Con todo un municipio no hay radio, y la duración no incluye el traslado hasta la primera parada.</p>
        ) : (
          <Grupo leyenda="Hasta dónde" pista={`En línea recta desde ${ubicacion.tipo === "punto" ? ubicacion.nombre : "tu ubicación"}, en km.`}>
            <div className="flex flex-wrap gap-2">
              {LIMITES.radiosKm.map((km) => (
                <Chip key={km} type="radio" name={`${nombre}-radio`} checked={b.radioKm === km} onChange={() => cambiar({ radioKm: km })}>
                  {km}
                </Chip>
              ))}
            </div>
          </Grupo>
        )}

        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-linea py-4">
          <span className="min-w-0">
            <span className="block font-bold">Prefiero caminar</span>
            <span className={`block ${PISTA}`}>Acerca las paradas entre sí. No calcula rutas.</span>
          </span>
          <input type="checkbox" role="switch" checked={b.caminando} onChange={(e) => cambiar({ caminando: e.target.checked })} className="relative h-8 w-14 shrink-0 cursor-pointer appearance-none rounded-full border-2 border-texto before:absolute before:top-1 before:left-1 before:size-5 before:rounded-full before:bg-texto checked:bg-menta checked:before:left-7 checked:before:bg-carbon motion-safe:before:transition-[left]" />
        </label>
      </details>

      {onNueva && (
        // Fuera de la isla, que así no crece sobre la lectura.
        <p className="border-t border-linea pt-3 text-center text-sm text-secundario">
          Ya tienes resultados para esto.{" "}
          <Boton
            variante="enlace"
            onClick={(e) => {
              // El enlace desaparece al pedir: el foco se queda en la acción principal.
              e.currentTarget.form?.querySelector<HTMLElement>('button[type="submit"]')?.focus({ preventScroll: true });
              onNueva();
            }}
          >
            Búsqueda nueva
          </Boton>
        </p>
      )}

      <Isla className="px-0! lg:static lg:self-start lg:*:max-w-none">
        {/* Junto a la acción: con el botón flotando, al final del formulario no se vería. */}
        <div className="w-full rounded-2xl border border-linea bg-fondo p-3 empty:hidden">{children}</div>
        <Boton type="submit">
          <Icono nombre="asterisco" />
          {reintento ? "Intentar de nuevo" : onNueva ? "Ver resultados" : "Encontrar un plan"}
        </Boton>
      </Isla>
    </form>
  );
}
