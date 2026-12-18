import { HttpErrorResponse } from '@angular/common/http';
import { CRITERIOS_JUEZ, EstadoBorrador, EvaluacionJuez, RiesgoJuez } from '../models/redaccion.model';

export const ESTADO_BORRADOR: Record<EstadoBorrador, { etiqueta: string; clase: string }> = {
  borrador: { etiqueta: 'Borrador', clase: 'badge-info' },
  aprobado: { etiqueta: 'Aprobado', clase: 'badge-success' },
  descartado: { etiqueta: 'Descartado', clase: 'badge-neutral' }
};

export const RIESGO: Record<RiesgoJuez, { etiqueta: string; clase: string }> = {
  bajo: { etiqueta: 'Riesgo bajo', clase: 'badge-success' },
  medio: { etiqueta: 'Riesgo medio', clase: 'badge-warning' },
  alto: { etiqueta: 'Riesgo alto', clase: 'badge-danger' }
};

export function totalJuez(e: EvaluacionJuez | null | undefined): number {
  const p = e?.puntuaciones;
  if (!p) return 0;
  return CRITERIOS_JUEZ.reduce((suma, c) => suma + (Number(p[c.clave]) || 0), 0);
}

/** Mensaje del servidor (`message` puede ser texto o lista) o uno de respaldo. */
export function mensajeDelServidor(err: HttpErrorResponse, respaldo: string): string {
  const m = (err.error as { message?: unknown } | null)?.message;
  if (typeof m === 'string' && m) return m;
  if (Array.isArray(m) && m.length > 0) return m.map(String).join(' ');
  return respaldo;
}
