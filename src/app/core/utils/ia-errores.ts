import { HttpErrorResponse } from '@angular/common/http';
import { CodigoGuardia, ErrorGuardia, ResultadoResumen } from '../models/ia.model';

const CODIGOS_GUARDIA: readonly string[] = ['sin_consentimiento', 'documento_no_revisado', 'documento_desactualizado', 'riesgo_residual'];

const MSG_SIN_CONSENTIMIENTO = 'Falta registrar que el cliente autoriza usar IA en este caso.';

export interface BloqueoGuardia {
  codigo: CodigoGuardia;
  mensaje: string;
  documentoId: string | null;
}

/** Devuelve el bloqueo de la guardia si el error es un 422 con código conocido; si no, null. */
export function bloqueoDeGuardia(err: HttpErrorResponse): BloqueoGuardia | null {
  if (err.status !== 422) return null;
  const cuerpo = err.error as Partial<ErrorGuardia> | null;
  const codigo = cuerpo?.codigo;
  if (!codigo || !CODIGOS_GUARDIA.includes(codigo)) return null;
  let mensaje: string;
  switch (codigo) {
    case 'sin_consentimiento': mensaje = MSG_SIN_CONSENTIMIENTO; break;
    case 'documento_no_revisado':
      mensaje = cuerpo?.motivo === 'revision_automatica_no_permitida'
        ? 'Con el proveedor de IA real, confirma la revisión del documento.'
        : 'Primero revisa la anonimización de este documento.';
      break;
    case 'documento_desactualizado': mensaje = 'La anonimización cambió: revísala de nuevo.'; break;
    default: mensaje = `Quedan posibles datos personales sin anonimizar (${cuerpo?.riesgos?.length ?? 0}). Ábrelos en la revisión: aparecen marcados en rojo.`;
  }
  return { codigo, mensaje, documentoId: cuerpo?.documentoId ?? null };
}

export function mensajeErrorIa(err: HttpErrorResponse): string {
  switch (err.status) {
    case 400: return 'La solicitud no es válida.';
    case 404: return 'El caso o el documento ya no existe.';
    case 413: return 'El texto es demasiado largo para enviarlo a la IA (máximo 200.000 caracteres por tarea).';
    case 429: return 'Tienes demasiadas tareas de IA en curso. Espera a que terminen.';
    default: return 'No se pudo completar la operación. Inténtalo de nuevo.';
  }
}

export function mensajeErrorTarea(codigo: string | null): string {
  switch (codigo) {
    case 'sin_consentimiento': return MSG_SIN_CONSENTIMIENTO;
    case 'tope_diario': return 'Se alcanzó el límite diario de uso de IA. Inténtalo mañana.';
    case 'cupo_mensual': return 'Usaste todo el cupo de IA de tu plan este mes. Se renueva el día 1; para ampliarlo antes, escribe al administrador.';
    case 'suscripcion_vencida': return 'Tu suscripción no está vigente y la IA está en pausa. Tus casos y documentos siguen disponibles. Para reactivarla, escribe al administrador.';
    case 'tarea_perdida': return 'La tarea se interrumpió (el servidor se reinició). Vuelve a generar el borrador.';
    case 'tiempo_agotado': return 'La IA tardó demasiado en responder. Inténtalo de nuevo.';
    case 'salida_invalida': return 'La IA devolvió una respuesta que no se pudo usar. Inténtalo de nuevo.';
    case 'error_proveedor': return 'El proveedor de IA falló. Inténtalo de nuevo más tarde.';
    case 'limite_proveedor': return 'Se alcanzó el límite de uso del proveedor de IA (Gemini). Espera un minuto e inténtalo de nuevo.';
    case 'clave_invalida': return 'La clave del proveedor de IA no es válida. Revisa la configuración del servidor.';
    case 'bloqueo_seguridad': return 'El proveedor de IA bloqueó la respuesta por sus filtros de seguridad. Reformula las indicaciones.';
    case 'salida_truncada': return 'La respuesta de la IA quedó incompleta (demasiado larga). Acorta el documento o las indicaciones e inténtalo de nuevo.';
    case 'respuesta_vacia': return 'La IA no devolvió ninguna respuesta. Inténtalo de nuevo.';
    case 'texto_demasiado_largo': return 'El texto es demasiado largo para enviarlo a la IA.';
    case 'prompt_no_disponible': return 'La versión del agente cambió. Vuelve a lanzar la tarea.';
    case 'documento_no_revisado': return 'Primero revisa la anonimización de este documento.';
    case 'documento_desactualizado': return 'La anonimización cambió: revísala de nuevo.';
    case 'riesgo_residual': return 'Quedan posibles datos personales sin anonimizar. Ábrelos en la revisión: aparecen marcados en rojo.';
    default: return 'La tarea de IA falló. Inténtalo de nuevo.';
  }
}

/** Valida la forma del resultado del agente `resumen`; null si no coincide. */
export function comoResumen(valor: unknown): ResultadoResumen | null {
  if (typeof valor !== 'object' || valor === null) return null;
  const r = valor as Record<string, unknown>;
  const textos = (x: unknown): x is string[] => Array.isArray(x) && x.every((i) => typeof i === 'string');
  if (!textos(r['hechos']) || typeof r['pretension'] !== 'string') return null;
  const partes = r['partes'];
  const fechas = r['fechasClave'];
  if (!Array.isArray(partes) || !Array.isArray(fechas)) return null;
  return {
    hechos: r['hechos'],
    pretension: r['pretension'],
    partes: partes.map((p: Record<string, unknown>) => ({ rol: String(p?.['rol'] ?? ''), nombre: String(p?.['nombre'] ?? '') })),
    fechasClave: fechas.map((f: Record<string, unknown>) => ({ fecha: String(f?.['fecha'] ?? ''), descripcion: String(f?.['descripcion'] ?? '') }))
  };
}
