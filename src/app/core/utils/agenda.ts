import { Bloqueo } from '../models/bloqueo.model';
import { aFechaIso, parsearFecha } from './fechas';

export type VistaAgenda = 'semana' | 'mes' | 'dia' | 'lista';

/** Horas en que se puede crear una cita (mismas que valida el formulario). */
export const HORAS_PERMITIDAS = ['08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00'];

/** Filas de la grilla: de 07:00 a 19:00 (la última fila empieza a las 18:00). */
/** Límite de anticipación para crear citas (mismo que el backend). */
export const LIMITE_ANTICIPACION_DIAS = 60;

export const HORAS_GRILLA: number[] = Array.from({ length: 12 }, (_, i) => 7 + i);

const NOMBRES_DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export function nombreDiaCorto(iso: string): string {
  return NOMBRES_DIA[parsearFecha(iso).getDay()];
}

export function sumarDias(iso: string, n: number): string {
  const d = parsearFecha(iso);
  d.setDate(d.getDate() + n);
  return aFechaIso(d);
}

export function lunesDe(iso: string): string {
  return sumarDias(iso, -((parsearFecha(iso).getDay() + 6) % 7));
}

export function esFinDeSemana(iso: string): boolean {
  const dia = parsearFecha(iso).getDay();
  return dia === 0 || dia === 6;
}

export function diasDeSemana(ancla: string, conFinde: boolean): string[] {
  const lunes = lunesDe(ancla);
  return Array.from({ length: conFinde ? 7 : 5 }, (_, i) => sumarDias(lunes, i));
}

/** 42 días (6 semanas, de lunes a domingo) que cubren el mes del ancla. */
export function diasDelMes(ancla: string): string[] {
  const d = parsearFecha(ancla);
  const primero = aFechaIso(new Date(d.getFullYear(), d.getMonth(), 1));
  const inicio = lunesDe(primero);
  return Array.from({ length: 42 }, (_, i) => sumarDias(inicio, i));
}

export function rangoVisible(vista: VistaAgenda, ancla: string, conFinde: boolean): { desde: string; hasta: string } {
  if (vista === 'dia') return { desde: ancla, hasta: ancla };
  if (vista === 'mes') {
    const dias = diasDelMes(ancla);
    return { desde: dias[0], hasta: dias[dias.length - 1] };
  }
  const dias = diasDeSemana(ancla, conFinde);
  return { desde: dias[0], hasta: dias[dias.length - 1] };
}

export function moverAncla(vista: VistaAgenda, ancla: string, sentido: 1 | -1): string {
  if (vista === 'dia') return sumarDias(ancla, sentido);
  if (vista === 'mes') {
    const d = parsearFecha(ancla);
    return aFechaIso(new Date(d.getFullYear(), d.getMonth() + sentido, 1));
  }
  return sumarDias(ancla, 7 * sentido);
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function tituloRango(vista: VistaAgenda, ancla: string, conFinde: boolean): string {
  const d = parsearFecha(ancla);
  if (vista === 'mes') return capitalizar(d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }));
  if (vista === 'dia') return capitalizar(d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
  const dias = diasDeSemana(ancla, conFinde);
  const a = parsearFecha(dias[0]);
  const b = parsearFecha(dias[dias.length - 1]);
  const mes = (f: Date) => f.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '');
  const inicio = a.getMonth() === b.getMonth() ? `${a.getDate()}` : `${a.getDate()} ${mes(a)}`;
  return `${inicio} – ${b.getDate()} ${mes(b)} ${b.getFullYear()}`;
}

export function minutos(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
}

/** ¿El bloqueo cubre (aunque sea en parte) la hora `hora` (franja hora:00 a hora+1:00) del día `dia`? */
export function bloqueaHora(b: Bloqueo, dia: string, hora: number): boolean {
  if (dia < b.fechaInicio || dia > b.fechaFin) return false;
  if (b.todoElDia || !b.horaInicio || !b.horaFin) return true;
  return hora * 60 < minutos(b.horaFin) && (hora + 1) * 60 > minutos(b.horaInicio);
}

/** Regla del backend: una cita en `hora` choca si inicio <= hora < fin (se evalúa la hora de inicio de la cita). */
export function bloqueaInicio(b: Bloqueo, dia: string, hora: number): boolean {
  if (dia < b.fechaInicio || dia > b.fechaFin) return false;
  if (b.todoElDia || !b.horaInicio || !b.horaFin) return true;
  return minutos(b.horaInicio) <= hora * 60 && hora * 60 < minutos(b.horaFin);
}

/** Clase de color de una cita: cancelada, audiencia (por el nombre del tipo) o su estado. */
export function claseEvento(estado: string, tipo: string | undefined): string {
  if (estado === 'cancelada') return 'ev-cancelada';
  if ((tipo ?? '').toLowerCase().includes('audiencia')) return 'ev-audiencia';
  return `ev-${estado}`;
}
