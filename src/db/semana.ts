// Contrato del horario semanal recurrente (opening_hours.week). Se valida al normalizar y al importar; la base solo
// comprueba la forma externa (arreglo de 7 elementos con al menos un día conocido).
//
// Siete posiciones, lunes (0) a domingo (6):
//   null            → día desconocido (la fuente no dice nada de ese día)
//   []              → cerrado ese día (la fuente lo declara)
//   [[abre, cierra]] → intervalos en minutos desde las 00:00 de ese día; `cierra` puede pasar de 1440 si cruza la
//                      medianoche (22:00-02:00 = [1320, 1560]); [0, 1440] es el día completo.
export type Intervalo = [abre: number, cierra: number];
export type Semana = (Intervalo[] | null)[];

const MIN_DIA = 1440;

/** Devuelve la semana si cumple el contrato; si no, lanza un error que dice qué día y por qué. */
export function validarSemana(x: unknown): Semana {
  if (!Array.isArray(x) || x.length !== 7) throw new Error("la semana debe tener 7 días (lunes a domingo)");
  x.forEach((dia, d) => {
    if (dia === null) return;
    if (!Array.isArray(dia)) throw new Error(`día ${d}: debe ser null (desconocido) o una lista de intervalos`);
    let anterior = -1;
    for (const iv of dia) {
      if (!Array.isArray(iv) || iv.length !== 2 || !iv.every(Number.isInteger)) throw new Error(`día ${d}: intervalo inválido (se esperaba [abre, cierra] en minutos enteros)`);
      const [abre, cierra] = iv as Intervalo;
      if (abre < 0 || abre >= MIN_DIA) throw new Error(`día ${d}: la apertura ${abre} está fuera de 0–1439`);
      if (cierra <= abre || cierra > abre + MIN_DIA) throw new Error(`día ${d}: el cierre ${cierra} debe ser posterior a la apertura y a menos de 24 h`);
      if (abre < anterior) throw new Error(`día ${d}: intervalos desordenados o traslapados`);
      anterior = cierra;
    }
  });
  if (x.every((d) => d === null)) throw new Error("la semana no tiene ningún día conocido: sin información no se guarda un horario");
  return x as Semana;
}
