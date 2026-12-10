import type { ReactNode } from "react";
import Aviso from "@components/Aviso";
import type { FalloDeUbicacion } from "@lib/ubicacion";

const TEXTOS = {
  denegado: ["No tenemos permiso para ver tu ubicación.", "Elige un lugar. Para activarlo, revisa los permisos de ubicación de este sitio en tu navegador."],
  no_disponible: ["No pudimos obtener tu ubicación.", "Elige un lugar o vuelve a intentarlo."],
  fuera: ["Estás fuera de Tampico, Ciudad Madero y Altamira.", "No cambiamos tu ubicación. Si quieres explorar la zona, elige un punto o un municipio."],
} as const;

export default function AvisoUbicacion({ fallo, children }: { fallo: FalloDeUbicacion; children?: ReactNode }) {
  const [titulo, texto] = TEXTOS[fallo];
  return (
    <Aviso titulo={titulo} icono={fallo === "fuera" ? "municipio" : "aviso"}>
      <p className="text-sm text-secundario">{texto}</p>
      {children}
    </Aviso>
  );
}
