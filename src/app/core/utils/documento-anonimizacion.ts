import { DocumentoResumen } from '../models/documento.model';

/** La anonimización automática corre en segundo plano: texto extraído, sin anonimizar y sin error. */
export function anonimizando(d: DocumentoResumen): boolean {
  return d.estadoTexto === 'extraido' && d.estadoAnonimizacion === 'sin_anonimizar' && !d.anonimizacion.error;
}

/** Hay algo que el servidor todavía está procesando (texto o anonimización). */
export function procesando(d: DocumentoResumen): boolean {
  return d.estadoTexto === 'pendiente' || anonimizando(d);
}

/** Máximo de consultas de sondeo (cada 2 s): unos 3 minutos. */
export const MAX_SONDEOS = 90;
export const SONDEO_DOCUMENTOS_MS = 2000;
