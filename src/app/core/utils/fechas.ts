/**
 * Fechas de calendario (YYYY-MM-DD) en la hora local del navegador.
 *
 * La API envía las fechas como texto 'YYYY-MM-DD'. `new Date('YYYY-MM-DD')` las interpreta
 * como medianoche UTC y en Bolivia (UTC-4) eso es el día anterior; por eso aquí nunca se
 * construye una fecha a partir de ese texto con el constructor de Date.
 */
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

function dosDigitos(valor: number): string {
  return String(valor).padStart(2, '0');
}

/** Fecha local de un Date como 'YYYY-MM-DD'. */
export function aFechaIso(fecha: Date): string {
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;
}

/** Hoy en hora local como 'YYYY-MM-DD'. */
export function hoyIso(): string {
  return aFechaIso(new Date());
}

/** Hoy en Bolivia (UTC-4, sin horario de verano) como 'YYYY-MM-DD'; coincide con el criterio del backend. */
export function hoyBolivia(): string {
  return new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * Normaliza a 'YYYY-MM-DD'. Un texto de solo fecha se devuelve tal cual; un instante con hora
 * (timestamp ISO o Date) se convierte al día local, no al día UTC.
 */
export function normalizarFecha(valor: string | Date): string {
  if (typeof valor === 'string' && FECHA_ISO.test(valor)) return valor;
  return aFechaIso(new Date(valor));
}

/**
 * Date para mostrar un valor que puede ser solo fecha ('YYYY-MM-DD', se toma como día local)
 * o un instante con hora (timestamp ISO, se respeta su zona).
 */
export function fechaParaMostrar(valor: string | Date): Date {
  if (typeof valor === 'string' && FECHA_ISO.test(valor)) return parsearFecha(valor);
  return new Date(valor);
}

/** Date local para una fecha de calendario y, opcionalmente, una hora 'HH:mm'. */
export function parsearFecha(valor: string | Date, hora = '00:00'): Date {
  const [anio, mes, dia] = normalizarFecha(valor).split('-').map(Number);
  const [horas, minutos] = hora.split(':').map(Number);
  return new Date(anio, mes - 1, dia, horas || 0, minutos || 0, 0, 0);
}

/** Días de calendario desde hoy (Bolivia) hasta `fecha`: negativo si ya pasó. */
export function diasHasta(fecha: string | Date): number {
  const dia = 86_400_000;
  return Math.round((parsearFecha(fecha).getTime() - parsearFecha(hoyBolivia()).getTime()) / dia);
}

/** Fecha y hora local legibles de un instante ISO; '' si falta o no es válido. */
export function fechaHoraLegible(valor: string | null): string {
  if (!valor) return '';
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? '' : fecha.toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
}

/** «hoy», «ayer», «hace 3 días»… hasta 30 días; más allá, la fecha corta. `null` es «sin actividad». */
export function fechaRelativa(valor: string | null | undefined, ahora: Date = new Date()): string {
  if (!valor) return 'Sin actividad';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Sin actividad';
  const dias = Math.floor((parsearFecha(aFechaIso(ahora)).getTime() - parsearFecha(aFechaIso(fecha)).getTime()) / 86_400_000);
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  if (dias <= 30) return `Hace ${dias} días`;
  return fecha.toLocaleDateString('es-ES', { year: 'numeric', month: 'short', day: 'numeric' });
}
