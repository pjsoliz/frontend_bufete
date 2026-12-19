import { HttpErrorResponse } from '@angular/common/http';

/** Texto del campo `message` del backend (cadena o lista), si existe. */
export function mensajeDelServidor(err: HttpErrorResponse): string | null {
  const m = (err.error as { message?: string | string[] } | null)?.message;
  const texto = Array.isArray(m) ? m.join(', ') : m;
  return texto && texto.trim() ? texto : null;
}

export function mensajeErrorAdmision(err: HttpErrorResponse): string {
  switch (err.status) {
    case 400: return mensajeDelServidor(err) ?? 'Los datos enviados no son válidos.';
    case 404: return 'La admisión ya no existe o el cliente elegido no está disponible.';
    case 409: return (err.error as { codigo?: string } | null)?.codigo === 'propuesta_invalida'
      ? 'El análisis de la IA no se pudo usar. Vuelve a analizar los documentos.'
      : 'Aún no hay un análisis completado. Analiza los documentos primero.';
    case 413: return 'El texto es demasiado largo para enviarlo a la IA (máximo 200.000 caracteres por tarea).';
    case 429: return 'Tienes demasiadas tareas de IA en curso. Espera a que terminen.';
    default: return 'No se pudo completar la operación. Inténtalo de nuevo.';
  }
}

/** Errores de POST /admisiones/:id/confirmar-pasos y de DELETE /admisiones/:id. */
export function mensajeErrorPasos(err: HttpErrorResponse): string {
  switch (err.status) {
    case 400: return mensajeDelServidor(err) ?? 'Los datos enviados no son válidos.';
    case 404: return 'Esta admisión ya no existe o no es tuya.';
    case 409: return (err.error as { codigo?: string } | null)?.codigo === 'cita_no_disponible'
      ? 'Ese horario ya está ocupado. No se creó nada: elige otra fecha u hora.'
      : mensajeDelServidor(err) ?? 'No se pudo guardar. Revisa los datos e inténtalo de nuevo.';
    default: return 'No se pudo completar la operación. Inténtalo de nuevo.';
  }
}
