import { HttpErrorResponse } from '@angular/common/http';
import { bloqueoDeGuardia } from '../../core/utils/ia-errores';

/** Texto claro para los errores del chat; nunca se muestra el mensaje técnico crudo. */
export function mensajeErrorChat(err: HttpErrorResponse): string {
  const cuerpo = err.error as { codigo?: string; message?: unknown } | null;
  const codigo = cuerpo?.codigo;
  const mensaje = typeof cuerpo?.message === 'string' && cuerpo.message ? cuerpo.message : null;
  switch (err.status) {
    case 400: return mensaje ?? 'El mensaje no es válido (1 a 4000 caracteres).';
    case 404: return 'La conversación o el caso ya no existe.';
    case 409:
      return codigo === 'texto_cambio'
        ? 'El texto cambió desde que lo revisaste. Envíalo de nuevo para volver a revisarlo.'
        : codigo === 'mensaje_en_curso' ? 'Espera a que termine la respuesta anterior.' : 'No se pudo enviar el mensaje. Inténtalo de nuevo.';
    case 413: return 'El mensaje es demasiado largo (máximo 4000 caracteres).';
    case 422:
      return mensaje ?? 'Tu mensaje parece contener datos personales. Quítalos o vincula la conversación a un caso.';
    case 429:
      if (codigo === 'demasiados_intentos') return 'Demasiados intentos rechazados; espera un momento.';
      return codigo === 'demasiados_mensajes'
        ? 'Enviaste demasiados mensajes en esta hora. Inténtalo más tarde.'
        : codigo === 'mensaje_en_curso' ? 'Espera a que termine la respuesta anterior.' : 'Se alcanzó el límite de uso de IA. Inténtalo más tarde.';
    default: return 'No se pudo completar la operación. Inténtalo de nuevo.';
  }
}

/** Texto claro cuando una acción rápida (analizar, redactar, revisar…) no se pudo lanzar. */
export function mensajeErrorAccion(err: HttpErrorResponse): string {
  const guardia = bloqueoDeGuardia(err);
  if (guardia) return guardia.mensaje;
  const cuerpo = err.error as { codigo?: string; message?: unknown } | null;
  const codigo = cuerpo?.codigo;
  switch (err.status) {
    case 404: return 'El caso o el documento ya no existe.';
    case 413: return 'El documento es demasiado largo para enviarlo a la IA.';
    case 429:
      if (codigo === 'analisis_en_curso') return 'Este documento ya se está analizando.';
      if (codigo === 'flujo_en_curso') return 'Este caso ya tiene un borrador en curso. Espera a que termine.';
      return 'Tienes demasiadas tareas de IA en curso. Espera a que terminen.';
    default:
      return typeof cuerpo?.message === 'string' && cuerpo.message ? cuerpo.message : 'No se pudo completar la acción. Inténtalo de nuevo.';
  }
}
