// Vocabularios cerrados del modelo de datos. Fuente única: los enums de PostgreSQL de schema.ts y los validadores de los
// contratos (contactos, conflictos, coincidencia) los leen de aquí. Los de dominio conservan docs/ARQUITECTURA.md §3.1.
// Cambiar un vocabulario cerrado exige una migración (los enums de PostgreSQL); los de contactos solo este archivo.

export const ESTADOS_USO = ["recomendable", "contextual", "pendiente"] as const;

/** Motivos por los que un lugar o un registro no es plenamente recomendable (15 valores, los que existen en el catálogo). */
export const MOTIVOS_ESTADO = [
  "acceso_restringido", "categoria_ambigua", "categoria_ruidosa_overture", "clasificacion_dudosa_overture",
  "clasificacion_incorrecta", "confianza_baja", "fuera_de_zona", "nombre_generico", "posible_no_publico",
  "respaldo_patrimonial_sic", "sin_actividad_publica", "sin_coordenadas", "sin_nombre", "subcategoria",
  "templo_sin_respaldo_patrimonial",
] as const;

/** Cómo se asignó el municipio: dentro del polígono del Marco Geoestadístico o por tolerancia en la costa. */
export const METODOS_MUNICIPIO = ["poligono", "tolerancia_costera"] as const;

/** Campos del lugar cuya procedencia se registra (place_field_sources). */
export const CAMPOS_PROCEDENCIA = ["nombre", "categoria", "coordenadas", "direccion", "sitio_web"] as const;

/** Campos en los que dos registros de un mismo lugar pueden discrepar. Solo evidencia de revisión: no afecta la elegibilidad. */
export const CAMPOS_CONFLICTO = ["categoria", "subcategoria", "coordenadas", "sitio_web"] as const;

/**
 * Tipos de contacto de `contacts`. Un tipo nuevo es una línea aquí, sin cambio de esquema. `email` queda fuera por
 * decisión [C] (ARQUITECTURA §3.1: los correos no se conservan).
 */
export const TIPOS_CONTACTO = ["phone", "website", "facebook", "instagram", "twitter", "other"] as const;

export const PRECIO_TIPOS = ["publicado", "estimado"] as const;
export const PRECIO_UNIDADES = ["persona", "entrada", "partida", "mesa", "hora", "grupo", "otra"] as const;

export const METODOS_COINCIDENCIA = ["identificador", "proximidad_nombre"] as const;
export const REGLAS_COINCIDENCIA = ["telefono_y_direccion", "telefono", "direccion", "proximidad"] as const;
export const EVIDENCIA_TELEFONO = ["coincide", "distinto", "sin_dato"] as const;
export const EVIDENCIA_DIRECCION = ["coincide", "numero_distinto", "calle_distinta", "sin_datos"] as const;

export type EstadoUso = (typeof ESTADOS_USO)[number];
export type MotivoEstado = (typeof MOTIVOS_ESTADO)[number];
export type MetodoMunicipio = (typeof METODOS_MUNICIPIO)[number];
export type CampoProcedencia = (typeof CAMPOS_PROCEDENCIA)[number];
export type CampoConflicto = (typeof CAMPOS_CONFLICTO)[number];
export type TipoContacto = (typeof TIPOS_CONTACTO)[number];
