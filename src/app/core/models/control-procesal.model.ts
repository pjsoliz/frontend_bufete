export type EstadoEtapa = 'completada' | 'actual' | 'pendiente' | 'omitida';
export type AmbitoActuacion = 'juzgado' | 'despacho';

export interface EtapaControl {
  clave: string;
  nombre: string;
  orden: number;
  estado: EstadoEtapa;
  fechaInicio: string | null;
  fechaFin: string | null;
  dias: number | null;
}

export interface ActuacionControl {
  id: string;
  tipo: string;
  titulo: string;
  descripcion: string | null;
  ambito: AmbitoActuacion;
  /** 'YYYY-MM-DD' */
  fecha: string;
  etapa: string | null;
  usuario: string | null;
  createdAt: string;
}

export interface ResumenControl {
  diasTotales: number;
  diasEnEtapaActual: number | null;
  actuacionesJuzgado: number;
  actuacionesDespacho: number;
  ultimaActuacion: string | null;
}

export interface ControlProcesal {
  casoId: string;
  estado: string;
  etapaActual: string;
  siguiente: { clave: string; nombre: string } | null;
  etapas: EtapaControl[];
  actuaciones: ActuacionControl[];
  resumen: ResumenControl;
}

export interface AvanzarEtapaDto {
  etapa: string;
  fecha?: string;
  nota?: string;
}

export interface NuevaActuacion {
  tipo: string;
  titulo: string;
  descripcion?: string;
  ambito: AmbitoActuacion;
  fecha?: string;
}

/** Tipos de actuación que acepta el backend, con su etiqueta. */
export const TIPOS_ACTUACION: { valor: string; etiqueta: string }[] = [
  { valor: 'nota', etiqueta: 'Nota' },
  { valor: 'audiencia', etiqueta: 'Audiencia' },
  { valor: 'escrito', etiqueta: 'Escrito' },
  { valor: 'notificacion', etiqueta: 'Notificación' },
  { valor: 'resolucion', etiqueta: 'Resolución' },
  { valor: 'reunion', etiqueta: 'Reunión' },
  { valor: 'llamada', etiqueta: 'Llamada' },
  { valor: 'otro', etiqueta: 'Otro' }
];

/** Etiqueta del tipo; los hitos automáticos (`cambio_etapa`, `cambio_estado`) y otros desconocidos se muestran legibles. */
export function etiquetaTipo(tipo: string): string {
  if (tipo === 'cambio_etapa') return 'Cambio de etapa';
  if (tipo === 'cambio_estado') return 'Cambio de estado';
  if (tipo === 'consentimiento_ia') return 'Autorización de IA';
  return TIPOS_ACTUACION.find(t => t.valor === tipo)?.etiqueta ?? tipo;
}

export function esHitoSistema(tipo: string): boolean {
  return tipo === 'cambio_etapa' || tipo === 'cambio_estado';
}
