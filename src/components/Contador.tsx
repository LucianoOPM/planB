import Icono from "@components/Icono";

type Props = {
  valor: number;
  min: number;
  max: number;
  /** Lo que se cuenta, en singular y con artículo: «una persona». */
  que: string;
  onCambio: (valor: number) => void;
  /** El aviso que describe el control; con él, el foco puede ir al botón de quitar. */
  aviso?: string;
};

// El tope en vw solo actúa con texto muy ampliado en pantallas estrechas, donde los dos botones no cabían.
const BOTON = "inline-flex size-[min(3rem,25vw)] shrink-0 items-center justify-center rounded-full border border-texto aria-disabled:cursor-default aria-disabled:border-borde aria-disabled:opacity-50";

/**
 * Menos, valor y más. En el límite se anuncia como desactivado sin llegar a estarlo: un botón desactivado pierde el
 * foco del teclado.
 */
export default function Contador({ valor, min, max, que, onCambio, aviso }: Props) {
  return (
    <div className="flex items-center gap-3">
      <button type="button" aria-label={`Quitar ${que}`} aria-disabled={valor <= min} aria-describedby={aviso} data-invalido={aviso ? true : undefined} onClick={() => valor > min && onCambio(valor - 1)} className={BOTON}>
        <Icono nombre="menos" />
      </button>
      <output aria-live="polite" className="min-w-8 text-center text-precio tabular-nums">
        {valor}
      </output>
      <button type="button" aria-label={`Agregar ${que}`} aria-disabled={valor >= max} onClick={() => valor < max && onCambio(valor + 1)} className={BOTON}>
        <Icono nombre="mas" />
      </button>
    </div>
  );
}
