// Lo que sale al cliente de `generar` y `alternativas`: ficha del establecimiento y referencia económica usada. Con el
// servicio real y un repositorio falso.
import { describe, expect, test } from "bun:test";
import { REFERENCIAS_ECONOMICAS, type ReferenciaEconomica } from "@config/referencias-economicas";
import { respuestaAlternativas } from "@contratos/alternativas";
import { respuestaGenerar } from "@contratos/generar";
import { PlanServicio, type PeticionPlanes } from "@plan/servicio";
import { DOMINGO, hhmm, lugar } from "./fixtures-plan";

const AHORA = new Date(`${DOMINGO}T15:00:00Z`);
const PETICION: PeticionPlanes = {
  presupuesto: { pesos: 1000, modalidad: "total" }, personas: 2, menores: null,
  cuando: { modo: "indicada", fecha: DOMINGO, minuto: hhmm(12) },
  origen: { tipo: "municipio", codigo: "038" }, maxMinutos: null, caminando: false, semilla: "s",
};
const museo = lugar("museo");
const cafe = lugar("cafeteria_neveria");
const otroCafe = lugar("cafeteria_neveria");
const REFERENCIA: ReferenciaEconomica = {
  categoria: cafe.categoria!, subcategoria: "cafeteria_neveria", canal: "presencial", minCents: 5000, maxCents: 9000, moneda: "MXN",
  unidad: "persona", concepto: "1 bebida", muestras: 3, evidencia: "sintética", estado: "validada",
};
const FUENTES = [{ id: "denue", consultado: "2026-12-01" }];

/** Solo el museo tiene ficha en el catálogo falso. */
const servicio = (referencias: ReferenciaEconomica[] = []) => new PlanServicio({
  cargarActividades: async () => new Map(),
  cargarCandidatos: async () => [museo, cafe, otroCafe],
  cargarIntereses: async () => new Map(),
  cargarPorRef: async (refs) => new Map([museo, cafe].filter((l) => refs.includes(l.ref)).map((l) => [l.ref, l])),
  cargarFichas: async (pedidos) => new Map(pedidos.filter((l) => l.ref === museo.ref).map((l) => [l.ref, {
    direccion: "CALLE NINGUNO 10, ZONA CENTRO", contactos: { website: [{ value: "museo.mx", source_records: ["denue:1"] }] }, fuentes: FUENTES,
  }])),
}, referencias);

async function actividades(referencias: ReferenciaEconomica[] = []) {
  const r = respuestaGenerar(await servicio(referencias).generar(PETICION, AHORA));
  if (r.tipo !== "tanda") throw new Error(r.tipo);
  const todas = r.planes.flatMap((p) => p.actividades);
  return { r, de: (ref: string) => todas.find((a) => a.lugar.ref === ref)! };
}

describe("respuesta de generar", () => {
  test("cada lugar lleva dirección limpia, contactos y fuentes; sin ficha, nulo y listas vacías", async () => {
    const { r, de } = await actividades();
    expect(Object.keys(r).sort()).toEqual(["memoria", "motivo", "planes", "pocaVariedad", "tipo"]);
    expect(de(museo.ref).lugar).toMatchObject({
      direccion: "Número 10, ZONA CENTRO", contactos: [{ tipo: "website", valor: "museo.mx" }], fuentes: FUENTES,
    });
    expect(de(museo.ref).lugar).not.toHaveProperty("precios");
    expect(de(cafe.ref).lugar).toMatchObject({ direccion: null, contactos: [], fuentes: [] });
    expect(de(cafe.ref).costo.referencia).toBeNull();
  });

  test("la referencia sale, con su fecha de revisión, solo en el costo al que aportó", async () => {
    const { de } = await actividades([REFERENCIA]);
    expect(de(cafe.ref).costo).toMatchObject({ estado: "estimado", minCentavos: 10_000, maxCentavos: 18_000 });
    expect(de(cafe.ref).costo.referencia).toStrictEqual({
      concepto: "1 bebida", canal: "presencial", unidad: "persona", minCentavos: 5000, maxCentavos: 9000,
      revisadaEl: REFERENCIAS_ECONOMICAS.revisadaEl,
    });
    expect(de(museo.ref).costo.referencia).toBeNull();
  });
});

test("alternativas lleva los mismos campos", async () => {
  const r = respuestaAlternativas(await servicio([REFERENCIA]).alternativas({
    ...PETICION, inicio: { fecha: DOMINGO, minuto: hhmm(12) }, ranura: "cafe",
    plan: { plantilla: "visita_cultural", actividades: [{ ranura: "exposicion", ref: museo.ref }, { ranura: "cafe", ref: cafe.ref }] },
  }, AHORA));
  if (r.tipo !== "alternativas") throw new Error(r.tipo);
  expect(Object.keys(r).sort()).toEqual(["alternativas", "motivo", "tipo"]);
  const [exposicion, parada] = r.alternativas[0]!.actividades;
  expect(exposicion!.lugar.fuentes).toEqual(FUENTES);
  expect(parada!.lugar).toMatchObject({ ref: otroCafe.ref, direccion: null, contactos: [], fuentes: [] });
  expect(parada!.costo.referencia).toMatchObject({ concepto: "1 bebida", revisadaEl: REFERENCIAS_ECONOMICAS.revisadaEl });
});
