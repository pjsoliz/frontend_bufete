import { EstadoAnonimizacion } from './anonimizacion.model';
import { DocumentoResumen } from './documento.model';
import { EstadoTareaIa } from './ia.model';

/** Estado de anonimización de una admisión (agregado de sus documentos). */
export type EstadoAnonimizacionAdmision = 'sin_documentos' | EstadoAnonimizacion;

/** Respuesta de POST /admisiones. */
export interface AdmisionCreada {
  id: string;
  codigoProvisional: string;
  createdAt: string;
}

/** Tarea que devuelve el backend dentro de una admisión (sin resultado: la propuesta se pide aparte). */
export interface TareaAdmisionResumen {
  id: string;
  estado: EstadoTareaIa;
  errorCodigo: string | null;
  promptVersion: string;
  documentoIds: string[];
  createdAt: string;
  updatedAt: string;
}

/** Fila de GET /admisiones. */
export interface AdmisionResumen {
  id: string;
  codigoProvisional: string;
  abogadoId: string;
  createdAt: string;
  numeroDocumentos: number;
  estadoAnonimizacion: EstadoAnonimizacionAdmision;
  ultimaTarea: Pick<TareaAdmisionResumen, 'id' | 'estado' | 'errorCodigo'> | null;
}

/** Respuesta de GET /admisiones/:id. */
export interface AdmisionDetalle {
  id: string;
  codigoProvisional: string;
  abogadoId: string;
  createdAt: string;
  documentos: DocumentoResumen[];
  estadoAnonimizacion: EstadoAnonimizacionAdmision;
  ultimaTarea: TareaAdmisionResumen | null;
}

export interface ParteAdmision {
  rol: string;
  nombre: string;
  telefono: string | null;
  correo: string | null;
  /** Fase 9: la IA cree que esta parte es cliente del bufete. */
  esClienteProbable?: boolean;
}

/** Fase 9: cita sugerida a partir de los documentos (editable antes de confirmar). */
export interface PropuestaCita {
  descripcion: string;
  urgencia: 'baja' | 'media' | 'alta';
  fechaSugerida: string;
  horaSugerida: string;
  tipoCitaId: string | null;
  areaDerechoId: string | null;
  tipoCasoId: string | null;
}

export type MotivoDuplicado = 'ci' | 'telefono' | 'correo' | 'nombre';

export interface DuplicadoCliente {
  id: string;
  nombreCompleto: string;
  telefono: string | null;
  email: string | null;
  motivo: MotivoDuplicado;
}

/** Caso activo del cliente coincidente (se puede agregar el documento a él). */
export interface CasoCandidato {
  id: string;
  codigoCaso: string;
  titulo: string;
  estado: string;
  prioridad: string;
  tipoCaso: string | null;
  createdAt: string;
}

export interface CandidatosAdmision {
  cliente: DuplicadoCliente | null;
  casos: CasoCandidato[];
}

export interface PropuestaCliente {
  nombreCompleto: string;
  telefono: string | null;
  email: string | null;
}

export interface PropuestaCaso {
  titulo: string;
  descripcion: string;
  tipoProceso: string;
  areaDerechoId: string | null;
  tipoCasoId: string | null;
  juzgado: string | null;
  nurej: string | null;
  prioridad: string;
}

export interface PropuestaAdmision {
  partes: ParteAdmision[];
  parteCliente: number | null;
  cliente: PropuestaCliente;
  caso: PropuestaCaso;
  hechos: string[];
  fechasClave: { fecha: string; descripcion: string }[];
  hijos: { cantidad: number | null; edades: string[] };
  bienes: string[];
  camposFaltantes: string[];
  confianza: { tipoProceso: number; partes: number; hechos: number };
  advertencias: string[];
  duplicados: DuplicadoCliente[];
  /** Cliente que más coincide y sus casos activos. */
  candidatos: CandidatosAdmision;
  /** Fase 9: cita de primera atención sugerida (siempre presente). */
  cita: PropuestaCita;
}

export interface ClienteNuevoDatos {
  nombreCompleto: string;
  telefono?: string;
  email?: string;
}

export interface CasoConfirmar {
  titulo: string;
  descripcion?: string;
  areaDerechoId?: string;
  tipoCasoId?: string;
  prioridad?: string;
  juzgado?: string;
  nurej?: string;
}

export interface CitaConfirmar {
  fecha: string;
  hora: string;
  tipoCitaId?: string;
  oficinaId?: string;
  descripcion?: string;
  urgencia?: string;
  /** Solo se exigen cuando el caso se omite. */
  areaDerechoId?: string;
  tipoCasoId?: string;
}

export type PasoCliente = { modo: 'existente'; clienteId: string } | { modo: 'nuevo'; datos: ClienteNuevoDatos };
export type PasoCaso = { modo: 'existente'; casoId: string } | { modo: 'nuevo'; datos: CasoConfirmar } | { modo: 'omitir' };

/** Cuerpo de POST /admisiones/:id/confirmar-pasos. */
export interface ConfirmarPasos {
  cliente: PasoCliente;
  caso?: PasoCaso;
  cita?: { datos: CitaConfirmar } | null;
}

export interface ConfirmarPasosRespuesta {
  /** `confirmada`: caso nuevo o documentos pasados a un caso existente; `cerrada`: solo cliente (sin caso). */
  admision: 'confirmada' | 'cerrada';
  cliente: { id: string; nombreCompleto: string; nuevo: boolean };
  caso: { id: string; codigoCaso: string; titulo: string; estado: string; nuevo: boolean } | null;
  cita: { id: string; fecha: string; hora: string } | null;
  documentosMovidos: number;
  documentosDescartados: number;
}
