export type CategoriaAnonimizacion =
  | 'PERSONA'
  | 'MENOR'
  | 'CI'
  | 'NIT'
  | 'TELEFONO'
  | 'CORREO'
  | 'DIRECCION'
  | 'FECHA_NAC'
  | 'PLACA'
  | 'CAUSA'
  | 'MATRICULA'
  | 'CUENTA'
  | 'JUZGADO'
  | 'LUGAR'
  | 'INSTITUCION'
  | 'FECHA'
  | 'MONTO';

export type EstadoAnonimizacion = 'sin_anonimizar' | 'borrador' | 'revisado';

/** Posiciones sobre el texto ORIGINAL (fin exclusivo). */
export interface EntidadAnonimizada {
  inicio: number;
  fin: number;
  categoria: string;
  seudonimo: string;
}

export type CategoriaRiesgo =
  | 'DIGITOS'
  | 'CORREO'
  | 'TELEFONO'
  | 'NOMBRE_PROBABLE'
  | 'NOMBRE_DICCIONARIO'
  | 'SEUDONIMO_DESCONOCIDO';

/** Posible dato personal sin anonimizar. Posiciones UTF-16 sobre `textoAnonimo` (fin exclusivo). */
export interface RiesgoAnonimizacion {
  categoria: CategoriaRiesgo;
  inicio: number;
  fin: number;
}

export const ETIQUETAS_RIESGO: Record<CategoriaRiesgo, string> = {
  DIGITOS: 'cifras largas',
  CORREO: 'correo',
  TELEFONO: 'teléfono',
  NOMBRE_PROBABLE: 'nombre probable',
  NOMBRE_DICCIONARIO: 'nombre del diccionario',
  SEUDONIMO_DESCONOCIDO: 'seudónimo desconocido'
};

export interface Anonimizacion {
  estado: 'borrador' | 'revisado';
  version: number;
  textoAnonimo: string;
  entidades: EntidadAnonimizada[];
  /** Puede faltar si el backend aún no lo envía: tratar como []. */
  riesgos?: RiesgoAnonimizacion[];
  cobertura: Record<string, number>;
  revisadoPor: string | null;
  revisadoEn: string | null;
  /** Fase 9: true si se revisó sola al subir el documento (`revisadoPor` = «Revisión automática»). */
  automatica?: boolean;
}

export interface AjusteAgregar {
  inicio: number;
  fin: number;
  categoria: CategoriaAnonimizacion;
}

export interface AjusteQuitar {
  inicio: number;
  fin: number;
}

export interface AjustesAnonimizacion {
  agregar: AjusteAgregar[];
  quitar: AjusteQuitar[];
  /** Riesgos actuales (posiciones sobre `textoAnonimo`) que no son datos personales; solo nombres probables o de diccionario. */
  descartarRiesgos?: AjusteQuitar[];
}

/** `matiz` es el tono HSL (0-360) del resaltado; el color nunca es la única pista (hay etiqueta y aria-label). */
export const CATEGORIAS_ANONIMIZACION: ReadonlyArray<{
  valor: CategoriaAnonimizacion;
  etiqueta: string;
  matiz: number;
}> = [
  { valor: 'PERSONA', etiqueta: 'Persona', matiz: 215 },
  { valor: 'MENOR', etiqueta: 'Menor', matiz: 330 },
  { valor: 'CI', etiqueta: 'Cédula de identidad', matiz: 28 },
  { valor: 'NIT', etiqueta: 'NIT', matiz: 50 },
  { valor: 'TELEFONO', etiqueta: 'Teléfono', matiz: 145 },
  { valor: 'CORREO', etiqueta: 'Correo', matiz: 185 },
  { valor: 'DIRECCION', etiqueta: 'Dirección', matiz: 270 },
  { valor: 'FECHA_NAC', etiqueta: 'Fecha de nacimiento', matiz: 350 },
  { valor: 'PLACA', etiqueta: 'Placa', matiz: 95 },
  { valor: 'CAUSA', etiqueta: 'Causa / NUREJ', matiz: 245 },
  { valor: 'MATRICULA', etiqueta: 'Matrícula DD.RR.', matiz: 15 },
  { valor: 'CUENTA', etiqueta: 'Cuenta bancaria', matiz: 165 },
  { valor: 'JUZGADO', etiqueta: 'Juzgado o tribunal', matiz: 300 },
  { valor: 'LUGAR', etiqueta: 'Lugar', matiz: 120 },
  { valor: 'INSTITUCION', etiqueta: 'Institución', matiz: 70 },
  { valor: 'FECHA', etiqueta: 'Fecha', matiz: 200 },
  { valor: 'MONTO', etiqueta: 'Monto', matiz: 38 }
];

export function infoCategoria(categoria: string): { etiqueta: string; matiz: number } {
  const info = CATEGORIAS_ANONIMIZACION.find((c) => c.valor === categoria);
  return info ?? { etiqueta: categoria, matiz: 220 };
}
