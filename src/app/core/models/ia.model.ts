export type EstadoTareaIa = 'en_cola' | 'procesando' | 'completada' | 'fallida';

export interface TareaIa {
  id: string;
  casoId: string;
  agente: string;
  documentoIds: string[];
  estado: EstadoTareaIa;
  promptVersion: string;
  resultado: unknown | null;
  errorCodigo: string | null;
  /** Avisos del servidor sobre el resultado (p. ej. la IA mencionó datos que no estaban en el documento). */
  advertencias?: string[];
  createdAt: string;
  updatedAt: string;
}

export type CodigoGuardia = 'sin_consentimiento' | 'documento_no_revisado' | 'documento_desactualizado' | 'riesgo_residual';

export interface RiesgoResidual {
  categoria: string;
  inicio: number;
  fin: number;
}

/** Cuerpo del 422 de la guardia de envío. */
export interface ErrorGuardia {
  message: string;
  codigo: CodigoGuardia;
  documentoId?: string;
  /** `revision_automatica_no_permitida`: con el proveedor real hay que confirmar la revisión a mano. */
  motivo?: string;
  riesgos?: RiesgoResidual[];
}

export interface ResultadoResumen {
  hechos: string[];
  partes: { rol: string; nombre: string }[];
  pretension: string;
  fechasClave: { fecha: string; descripcion: string }[];
}
