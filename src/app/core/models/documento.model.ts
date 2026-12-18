import { EstadoAnonimizacion } from './anonimizacion.model';

export type TipoDocumento =
  | 'demanda'
  | 'contestacion'
  | 'memorial'
  | 'resolucion'
  | 'sentencia'
  | 'prueba'
  | 'acta'
  | 'otro';

export type EstadoTexto = 'pendiente' | 'extraido' | 'sin_texto' | 'error';

export interface DocumentoResumen {
  id: string;
  casoId: string;
  nombreArchivo: string;
  tipoDocumento: TipoDocumento;
  mimeType: string;
  tamanoBytes: number | null;
  estadoTexto: EstadoTexto;
  caracteres: number | null;
  createdAt: string;
  creadoPorUsuarioId: string | null;
  estadoAnonimizacion: EstadoAnonimizacion;
  /** Fase 9 (§14): `automatica` = revisado por el sistema al subir, sin riesgos. */
  anonimizacion: { automatica: boolean; error: string | null };
}

export interface DocumentoTexto {
  id: string;
  estadoTexto: EstadoTexto;
  caracteres: number | null;
  texto: string | null;
}

export const TIPOS_DOCUMENTO: ReadonlyArray<{ valor: TipoDocumento; etiqueta: string }> = [
  { valor: 'demanda', etiqueta: 'Demanda' },
  { valor: 'contestacion', etiqueta: 'Contestación' },
  { valor: 'memorial', etiqueta: 'Memorial' },
  { valor: 'resolucion', etiqueta: 'Resolución' },
  { valor: 'sentencia', etiqueta: 'Sentencia' },
  { valor: 'prueba', etiqueta: 'Prueba' },
  { valor: 'acta', etiqueta: 'Acta' },
  { valor: 'otro', etiqueta: 'Otro' }
];
