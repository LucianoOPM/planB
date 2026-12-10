/** Tras enviar: el foco va al primer campo con aviso; sin ninguno, el fallo se pone a la vista. */
export function atenderAviso(raiz: ParentNode | null): void {
  const primero = raiz?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalido]');
  // Sin `return` con valor: scrollIntoView devuelve una promesa y un efecto de React la tomaría por su limpieza.
  if (!primero) {
    raiz?.querySelector('[role="alert"]')?.scrollIntoView({ block: "nearest" });
    return;
  }
  primero.closest("details")?.setAttribute("open", "");
  primero.focus();
}
