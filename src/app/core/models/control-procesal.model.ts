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
  diasEnEtapaActual: number;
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
  titulo: string;
  descripcion?: string;
  ambito: AmbitoActuacion;
  fecha?: string;
}
