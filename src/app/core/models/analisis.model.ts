import { CitaVerificada, EstadoFlujo, EstadoTareaFlujo, PasoFlujo } from './redaccion.model';

/** Tipos de la Fase 8 (análisis del documento). */

export type EstadoAnalisis = 'en_curso' | 'completado' | 'fallido';
export type Urgencia = 'baja' | 'media' | 'alta';
export type Gravedad = 'leve' | 'grave';
export type TipoDocumentoAnalizado = 'demanda' | 'contestacion' | 'notificacion' | 'resolucion' | 'memorial' | 'otro';
export type TipoEscritoSugerido = 'contestacion' | 'memorial' | 'recurso' | 'otro' | 'ninguna';

/** Progreso del flujo de redacción encadenado (Fase 7), tal como lo devuelve el análisis. */
export interface FlujoProgreso {
  id: string;
  estado: EstadoFlujo;
  pasoActual: PasoFlujo;
  vuelta: number;
  maxVueltas: number;
  tareaEstado: EstadoTareaFlujo | null;
  errorCodigo: string | null;
}

export interface SalidaAnalista {
  tipoDocumento: TipoDocumentoAnalizado;
  resumen: string;
  peticiones: string[];
  plazos: { descripcion: string; plazo: string; fundamento: string | null }[];
  normasCitadas: { norma: string; articulo: string; explicacion?: string }[];
  vicios: { descripcion: string; gravedad: Gravedad }[];
  perspectivas: {
    abogado: { fortalezas: string[]; debilidades: string[]; estrategia: string[] };
    contraparte: { argumentosProbables: string[] };
    juez: { observaciones: string[]; riesgos: string[] };
  };
  respuestaSugerida: { tipoEscrito: TipoEscritoSugerido; puntosClave: string[] };
  urgencia: Urgencia;
}

export type EtapaAnalisis = 'analizando' | 'respondiendo' | 'terminado';

export interface AnalisisVista {
  id: string;
  casoId: string;
  documentoId: string;
  estado: EstadoAnalisis;
  errorCodigo: string | null;
  proponerRespuesta: boolean;
  respuestaCodigo: string | null;
  urgencia: Urgencia | null;
  progreso: { etapa: EtapaAnalisis; tareaEstado: EstadoTareaFlujo | null; flujo: FlujoProgreso | null };
  resultado: SalidaAnalista | null;
  citas: CitaVerificada[];
  borradorId: string | null;
  advertencias: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AnalisisResumen {
  id: string;
  estado: EstadoAnalisis;
  urgencia: Urgencia | null;
  createdAt: string;
}

export const URGENCIA: Record<Urgencia, { etiqueta: string; clase: string }> = {
  baja: { etiqueta: 'Urgencia baja', clase: 'badge-success' },
  media: { etiqueta: 'Urgencia media', clase: 'badge-warning' },
  alta: { etiqueta: 'Urgencia alta', clase: 'badge-danger' }
};

export const TIPO_DOCUMENTO: Record<TipoDocumentoAnalizado, string> = {
  demanda: 'Demanda',
  contestacion: 'Contestación',
  notificacion: 'Notificación',
  resolucion: 'Resolución',
  memorial: 'Memorial',
  otro: 'Otro documento'
};

/** Texto claro de por qué no hay respuesta propuesta. */
export function mensajeRespuestaCodigo(codigo: string | null): string | null {
  switch (codigo) {
    case null: return null;
    case 'no_requerida': return 'El documento no requiere respuesta.';
    case 'flujo_en_curso': return 'Ya hay un borrador en curso para este caso.';
    case 'demasiados_flujos': return 'Demasiados borradores en curso; intenta luego.';
    case 'riesgo_residual': return 'Los puntos de respuesta contenían datos sin anonimizar.';
    case 'sin_acceso': return 'Ya no tienes acceso a este caso; no se generó la respuesta.';
    case 'puntos_descartados': return 'Las sugerencias de respuesta mencionaban datos que no estaban en el documento; crea el borrador a mano.';
    default: return 'No se pudo generar la respuesta.';
  }
}

export const PASO_FLUJO_ETIQUETA: Record<PasoFlujo, string> = {
  redactor: 'Redactando',
  contraparte: 'Revisando como contraparte',
  juez: 'Evaluando como juez'
};
