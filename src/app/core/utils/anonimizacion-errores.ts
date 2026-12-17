import { HttpErrorResponse } from '@angular/common/http';

/** Mensaje legible para un error HTTP de las operaciones de anonimización. */
export function mensajeErrorAnonimizacion(err: HttpErrorResponse): string {
  switch (err.status) {
    case 400: return mensajeDelServidor(err) ?? 'El ajuste no es válido. Revisa la selección.';
    case 404: return 'El documento ya no existe.';
    case 409: return mensajeDelServidor(err) ?? 'El documento no tiene texto extraído.';
    case 413: return 'El texto del documento es demasiado largo para anonimizarlo.';
    case 422: return 'El documento es demasiado complejo para anonimizarlo automáticamente.';
    case 503: return 'La anonimización no está configurada en el servidor (falta la clave).';
    default: return 'No se pudo completar la operación. Inténtalo de nuevo.';
  }
}

function mensajeDelServidor(err: HttpErrorResponse): string | null {
  const message: unknown = err.error?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (Array.isArray(message) && message.length > 0 && message.every((m) => typeof m === 'string')) {
    return (message as string[]).join('. ');
  }
  return null;
}
