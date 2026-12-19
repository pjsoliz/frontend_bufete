import { EstadoCita, TipoEscrito } from './redaccion.model';
import { RiesgoAnonimizacion } from './anonimizacion.model';

/** Formas de la API `/api/agente/*` (Fase 9, docs/FASE9_MODULO_AGENTE.md §8). Ajustar si el backend difiere. */

export type RolMensaje = 'abogado' | 'asistente' | 'accion';
export type EstadoMensaje = 'listo' | 'procesando' | 'fallido';
export type TipoVinculo = 'analisis' | 'flujo' | 'borrador' | 'admision' | 'revision';
export type TipoAccionSugerida =
  | 'ninguna'
  | 'analizar_documento'
  | 'redactar'
  | 'admision'
  | 'revision_critica'
  | 'dictamen'
  | 'informe_cliente'
  | 'estrategia_probatoria';
export type Confianza = 'baja' | 'media' | 'alta';

export interface NormaEspecialidad {
  nombre: string;
  articulos: number;
}

export interface EspecialidadVista {
  clave: string;
  nombre: string;
  disponible: boolean;
  normas: NormaEspecialidad[];
}

export interface ConversacionResumen {
  id: string;
  titulo: string;
  casoId: string | null;
  casoCodigo: string | null;
  especialidad: string | null;
  ultimoMensajeEn: string | null;
  procesando: boolean;
}

export interface AccionSugerida {
  tipo: TipoAccionSugerida;
  tipoEscrito?: TipoEscrito;
  puntosClave: string[];
}

export interface RespuestaAsistente {
  texto: string;
  faltantes: string[];
  fuentesNoVerificables: string[];
  accionSugerida: AccionSugerida;
  confianza: Confianza;
}

export interface CitaMensaje {
  cita: string;
  norma: string;
  articulo: string;
  estado: EstadoCita;
  motivo: string | null;
  fuente: string | null;
}

export interface ReferenciaMensaje {
  tipo: TipoVinculo;
  id: string;
  /** Incluye 'eliminado' si lo referido ya no existe. */
  estado: string;
}

export interface MensajeVista {
  id: string;
  rol: RolMensaje;
  estado: EstadoMensaje;
  errorCodigo: string | null;
  especialidad: string | null;
  createdAt: string;
  /** Mensajes del abogado: texto rehidratado. */
  texto: string | null;
  /** Mensajes del asistente: respuesta estructurada. */
  respuesta: RespuestaAsistente | null;
  citas: CitaMensaje[];
  /** Las citas no verificadas o derogadas: no se toman como fundamento y se listan aparte («A comprobar»). */
  citasACuidar: CitaMensaje[];
  referencia: ReferenciaMensaje | null;
  advertencias: string[];
}

export interface ConversacionVista {
  id: string;
  titulo: string;
  casoId: string | null;
  especialidad: string | null;
  mensajes: MensajeVista[];
}

export interface NuevaConversacion {
  /** Solo el admin, y solo sin caso. */
  abogadoId?: string;
  casoId?: string;
  titulo?: string;
}

export interface NuevoMensaje {
  texto: string;
  huella?: string;
  documentoIds?: string[];
}

export interface MensajeEnviado {
  mensajeAbogado: MensajeVista;
  respuesta: MensajeVista;
}

/** Cuerpo del 409 `confirmar_anonimizacion`: texto tal como lo verá la IA y su huella. */
export interface ConfirmarAnonimizacion {
  codigo: 'confirmar_anonimizacion';
  textoAnonimo: string;
  riesgos: RiesgoAnonimizacion[];
  huella: string;
}

export type GravedadRequisito = 'bloquea' | 'aviso';

export interface RequisitoFaltante {
  campo: string;
  mensaje: string;
  gravedad: GravedadRequisito;
}

export interface RequisitosEscrito {
  tipoEscrito: TipoEscrito;
  listo: boolean;
  faltantes: RequisitoFaltante[];
  documentosRevisados: { id: string; nombre: string }[];
}

export const AVISO_IA = 'Respuesta generada por IA (proveedor de prueba). No es asesoramiento: revísala íntegramente.';
export const AVISO_SIN_CASO = 'No escribas datos personales; vincula un caso.';
