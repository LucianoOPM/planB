import type { ReactNode } from "react";
import Icono from "@components/Icono";
import type { Plan } from "@lib/busqueda";
import { contactosDe, referenciaUsada, semanaPublicada, tarifaPublicada } from "@lib/detalle";
import { fechaCorta } from "@lib/formatos";
import { enlaceMapa } from "@lib/mapas";
import { FUENTES } from "@lib/resultados";

const fuente = (id: string) => FUENTES[id] ?? id;
const SIN_DATOS = "Sin datos publicados";

const Dato = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <div className="flex flex-col items-start gap-1">
    <dt className="text-xs font-bold text-secundario">{titulo}</dt>
    <dd className="flex flex-col items-start gap-1">{children}</dd>
  </div>
);

/** Quién publicó lo de arriba y cuándo lo consultamos. */
const Origen = ({ id, consultado }: { id: string; consultado: string }) => (
  <span className="text-xs text-secundario">
    {fuente(id)} · consultado el {fechaCorta(consultado)}
  </span>
);

/** Fuera de la página y en pestaña aparte: la búsqueda solo vive en memoria. */
const Fuera = ({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) => (
  <a href={href} target={href.startsWith("tel:") ? undefined : "_blank"} rel="noreferrer" className={`inline-flex min-h-11 max-w-full items-center gap-2 font-semibold text-enlace ${className}`}>
    {children}
  </a>
);

/** Datos publicados del establecimiento de una parada. Lo que falta se dice; no es una característica del lugar. */
export default function InfoDeLugar({ actividad: { lugar, costo } }: { actividad: Plan["actividades"][number] }) {
  const { direccion, horarios, fuentes } = lugar;
  const contactos = contactosDe(lugar.contactos);
  const mapa = enlaceMapa(lugar.lat!, lugar.lon!);
  const { tarifas, referencia } = costo;
  const mapaExterno = mapa && (
    <Fuera href={mapa}>
      <Icono nombre="externo" /> Abrir en mapas
    </Fuera>
  );
  return (
    <dl className="flex flex-col gap-3 border-l-2 border-borde/60 pl-3 text-sm wrap-anywhere">
      {direccion || contactos.length ? (
        <>
          <Dato titulo="Dirección">
            <span>{direccion ?? SIN_DATOS}</span>
            {mapaExterno}
          </Dato>
          <Dato titulo="Contacto">
            {contactos.length ? (
              <ul className="flex flex-wrap gap-2">
                {contactos.map(({ tipo, texto, enlace }) => (
                  <li key={`${tipo}${texto}`} className="max-w-full">
                    {enlace ? (
                      <Fuera href={enlace} className="flex-wrap rounded-3xl border border-borde px-3 py-1">
                        <Icono nombre={tipo === "phone" ? "telefono" : "externo"} className="size-4" /> <span className="min-w-0">{texto}</span>
                      </Fuera>
                    ) : (
                      texto
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              SIN_DATOS
            )}
          </Dato>
        </>
      ) : (
        <Dato titulo="Dirección y contacto">
          <span>{SIN_DATOS}</span>
          {mapaExterno}
        </Dato>
      )}

      {horarios.length || tarifas.length || referencia ? (
        <>
          <Dato titulo="Horario publicado">
            {horarios.length
              ? horarios.map((h) => (
                <span key={`${h.fuente}${h.consultado}`} className="flex flex-col">
                  {semanaPublicada(h.semana).map((linea) => (
                    <span key={linea}>{linea}</span>
                  ))}
                  <Origen id={h.fuente} consultado={h.consultado} />
                </span>
              ))
              : SIN_DATOS}
          </Dato>
          <Dato titulo="Tarifas publicadas">
            {tarifas.length
              ? [...Map.groupBy(tarifas, (t) => `${t.fuente}|${t.consultado}`)].map(([clave, suyas]) => (
                <span key={clave} className="flex flex-col">
                  {suyas.map((t, i) => (
                    <span key={i}>{tarifaPublicada(t)}</span>
                  ))}
                  <Origen id={suyas[0]!.fuente} consultado={suyas[0]!.consultado} />
                </span>
              ))
              : SIN_DATOS}
          </Dato>
          {referencia && <Dato titulo="Referencia usada para estimar">{referenciaUsada(referencia)}</Dato>}
        </>
      ) : (
        <Dato titulo="Horario y tarifas">{SIN_DATOS}</Dato>
      )}

      <Dato titulo="Fuente del lugar">
        {fuentes.map((f) => (
          <span key={f.id}>
            {fuente(f.id)}
            {f.consultado && ` · consultada el ${fechaCorta(f.consultado)}`}
          </span>
        ))}
        <span className="text-xs text-secundario">La fecha es de nuestra consulta a la fuente, no de una revisión de este lugar.</span>
      </Dato>
    </dl>
  );
}
