// La pantalla de resultados con planes **ficticios** (`./resultados`), para ver los estados que no salen con el catálogo.
// Solo en la muestra de desarrollo; los botones no hacen nada.
import Resultados, { type AccionesDeResultados } from "@components/Resultados";
import { type Condiciones, type Estado, estadoInicial } from "@lib/busqueda";
import { EJEMPLOS, FECHA } from "./resultados";

type Activa = NonNullable<Estado["activa"]>;

const nada = () => {};
const acciones: AccionesDeResultados = {
  abrir: nada, editar: nada, cambiar: nada, generarMas: nada, reintentar: nada, descartar: nada, nueva: nada, ampliar: nada, salirAhora: nada,
};
const base: Condiciones = {
  presupuesto: { pesos: 800, modalidad: "total" }, personas: 2, origen: { tipo: "gps", lat: 22.2455, lon: -97.86, radioKm: 5 },
  cuando: { modo: "indicada", fecha: FECHA, minuto: 17 * 60 },
};
const municipio: Condiciones = { ...base, origen: { tipo: "municipio", codigo: "038" } };

function caso(activa: Partial<Activa> = {}, resto: Partial<Estado> = {}) {
  return {
    ...estadoInicial(1), ...resto,
    activa: {
      condiciones: base, memoria: { semilla: "muestra", generacion: 1, experiencias: [], anclas: [] },
      experiencias: Object.values(EJEMPLOS), cortes: [], motivo: null, pocaVariedad: false, ...activa,
    },
  };
}
const dos = { experiencias: [EJEMPLOS.estimado, EJEMPLOS.desconocido] };

export const ESCENARIOS = {
  "Todos los estados económicos": caso(),
  "Con tanda añadida": caso({ cortes: [3] }),
  "Fecha sin hora": caso({ ...dos, condiciones: { ...base, cuando: { modo: "propuesta", fecha: FECHA } } }),
  "Cargando más": caso(dos, { tanda: { estado: "cargando", id: 1 } }),
  "Falló pedir más": caso(dos, { tanda: { estado: "fallida", causa: "red" } }),
  "Saturado": caso(dos, { tanda: { estado: "saturada" } }),
  "Hora que ya pasó": caso(dos, { tanda: { estado: "rechazada", motivo: "hora_expirada" } }),
  "Falló la búsqueda nueva": caso(dos, { pendiente: municipio, tanda: { estado: "fallida", causa: "sin_respuesta" } }),
  "Agotada": caso({ ...dos, motivo: "agotado" }),
  "Acotada": caso({ ...dos, motivo: "limite_de_busqueda" }),
  "Límite de memoria": caso({ ...dos, motivo: "limite_de_memoria" }),
  "Sin resultados con radio": caso({ experiencias: [], motivo: "agotado" }),
  "Sin resultados en municipio": caso({ experiencias: [], motivo: "agotado", condiciones: municipio }),
  "Sin resultados, acotada": caso({ experiencias: [], motivo: "limite_de_busqueda" }),
};

export default function Escenario({ nombre }: { nombre: keyof typeof ESCENARIOS }) {
  return <Resultados key={nombre} estado={ESCENARIOS[nombre]} acciones={acciones} />;
}
