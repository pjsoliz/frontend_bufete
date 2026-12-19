import { RiesgoAnonimizacion } from './anonimizacion.model';

/** Tipos de la Fase 7 (redacción con IA). Todo campo que el servidor pueda omitir es opcional. */

export type TipoEscrito =
  | 'demanda'
  | 'contestacion'
  | 'memorial'
  | 'recurso'
  | 'otro'
  | 'dictamen'
  | 'informe_cliente'
  | 'conciliacion'
  | 'estrategia_probatoria';
export type EstadoFlujo = 'en_curso' | 'completado' | 'fallido';
export type PasoFlujo = 'redactor' | 'contraparte' | 'juez';
export type EstadoBorrador = 'borrador' | 'aprobado' | 'descartado';
export type RiesgoJuez = 'bajo' | 'medio' | 'alto';
export type EstadoCita = 'verificada' | 'no_verificada' | 'derogada';

export type EstadoTareaFlujo = 'en_cola' | 'procesando' | 'completada' | 'fallida';

export interface FlujoRedaccion {
  id: string;
  casoId: string;
  tipoEscrito: TipoEscrito;
  documentoIds: string[];
  estado: EstadoFlujo;
  /** 0..maxVueltas */
  vuelta: number;
  maxVueltas: number;
  pasoActual: PasoFlujo;
  tareaEstado: EstadoTareaFlujo | null;
  errorCodigo: string | null;
  borradorId: string | null;
  createdAt: string;
  updatedAt: string;
  /** Solo en el detalle del flujo. */
  borradores?: { id: string; version: number; estado: EstadoBorrador; riesgo: RiesgoJuez | null }[];
}

export interface NuevoFlujo {
  tipoEscrito: TipoEscrito;
  documentoIds: string[];
  instrucciones?: string;
  /** Obligatoria si hay instrucciones: la devuelve la vista previa. */
  instruccionesHuella?: string;
}

/** Instrucciones tal como las verá la IA; las posiciones de los riesgos son sobre el texto anónimo. */
export interface PrevisualizacionInstrucciones {
  textoAnonimo: string;
  riesgos: RiesgoAnonimizacion[];
  huella: string;
}

export interface SeccionBorrador {
  titulo: string;
  contenido: string;
}

export interface ContenidoBorrador {
  titulo: string;
  secciones: SeccionBorrador[];
  petitorio: string[];
  citas: { norma: string; articulo: string }[];
}

export interface InformeContraparte {
  argumentos: string[];
  excepciones: string[];
  pruebasContrarias: string[];
  debilidades: string[];
}

export interface PuntuacionesJuez {
  requisitosFormales: number;
  fundamentoNormativo: number;
  coherencia: number;
  interesSuperior: number;
  prueba: number;
  claridad: number;
}

export interface EvaluacionJuez {
  puntuaciones: PuntuacionesJuez;
  hallazgosCriticos: string[];
  correccionesObligatorias: string[];
  riesgo: RiesgoJuez;
}

export interface CitaVerificada {
  cita: string;
  norma: string;
  articulo: string;
  estado: EstadoCita;
  motivo: string | null;
  fuente: string | null;
}

export interface BorradorResumen {
  id: string;
  flujoId: string;
  version: number;
  estado: EstadoBorrador;
  tipoEscrito: TipoEscrito;
  riesgo: RiesgoJuez | null;
  editado: boolean;
  citasNoVerificadas: number;
  createdAt: string;
  aprobadoEn: string | null;
}

export interface VersionBorrador {
  id: string;
  version: number;
  estado: EstadoBorrador;
  riesgo: RiesgoJuez | null;
  editado: boolean;
  createdAt: string;
}

export interface BorradorDetalle extends BorradorResumen {
  casoId: string;
  /** Contenido de la IA ya rehidratado para el abogado del caso. */
  contenido: ContenidoBorrador;
  /** Texto editable actual (el del abogado, o el compuesto por el servidor). */
  texto: string;
  informeContraparte: InformeContraparte | null;
  evaluacionJuez: EvaluacionJuez | null;
  citas: CitaVerificada[];
  advertencias: string[];
  /** De la más antigua a la más reciente. */
  versiones: VersionBorrador[];
  updatedAt: string;
}

export const TIPOS_ESCRITO: ReadonlyArray<{ valor: TipoEscrito; etiqueta: string }> = [
  { valor: 'demanda', etiqueta: 'Demanda' },
  { valor: 'contestacion', etiqueta: 'Contestación' },
  { valor: 'memorial', etiqueta: 'Memorial' },
  { valor: 'recurso', etiqueta: 'Recurso' },
  { valor: 'otro', etiqueta: 'Otro' },
  { valor: 'dictamen', etiqueta: 'Dictamen interno' },
  { valor: 'informe_cliente', etiqueta: 'Informe para el cliente' },
  { valor: 'conciliacion', etiqueta: 'Propuesta de conciliación' },
  { valor: 'estrategia_probatoria', etiqueta: 'Estrategia probatoria' }
];

/** Escritos que se presentan ante un juzgado (llevan el formato forense al exportar). Los demás son documentos de trabajo. */
export const ESCRITOS_JUDICIALES: ReadonlyArray<TipoEscrito> = ['demanda', 'contestacion', 'memorial', 'recurso', 'otro'];

export function etiquetaEscrito(tipo: TipoEscrito): string {
  return TIPOS_ESCRITO.find((t) => t.valor === tipo)?.etiqueta ?? 'Escrito';
}

export const CRITERIOS_JUEZ: ReadonlyArray<{ clave: keyof PuntuacionesJuez; etiqueta: string; maximo: number }> = [
  { clave: 'requisitosFormales', etiqueta: 'Requisitos formales', maximo: 20 },
  { clave: 'fundamentoNormativo', etiqueta: 'Fundamento normativo', maximo: 25 },
  { clave: 'coherencia', etiqueta: 'Coherencia', maximo: 15 },
  { clave: 'interesSuperior', etiqueta: 'Interés superior', maximo: 15 },
  { clave: 'prueba', etiqueta: 'Prueba', maximo: 15 },
  { clave: 'claridad', etiqueta: 'Claridad', maximo: 10 }
];
