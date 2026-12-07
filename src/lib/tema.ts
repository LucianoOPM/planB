// Preferencia de apariencia: lo único que la aplicación guarda en el navegador (docs/DESIGN.md §3).
// La clave «tema» y sus valores son los que lee tema-inicial.js antes de pintar.
export type Tema = "sistema" | "claro" | "oscuro";

export function temaActual(): Tema {
  const tema = document.documentElement.dataset.tema;
  return tema === "claro" || tema === "oscuro" ? tema : "sistema";
}

export function elegirTema(tema: Tema): void {
  if (tema === "sistema") delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = tema;
  try {
    if (tema === "sistema") localStorage.removeItem("tema");
    else localStorage.setItem("tema", tema);
  } catch {
    // Sin almacenamiento (bloqueado o lleno), la elección vale hasta recargar.
  }
}
