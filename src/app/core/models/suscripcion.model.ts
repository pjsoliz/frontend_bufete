export type EstadoSuscripcion = 'sin_plan' | 'vencida' | 'por_vencer' | 'en_prueba' | 'al_dia';
/** gracia: sin IA; lectura: solo consultar, exportar y borrar lo suyo. */
export type FaseSuscripcion = 'vigente' | 'gracia' | 'lectura';
export type MetodoPago = 'qr' | 'transferencia' | 'efectivo' | 'otro';

export interface Plan {
  id: string;
  nombre: string;
  /** Bolivianos por mes. */
  precioMensual: number;
  /** Tokens de IA incluidos cada mes. */
  tokensMes: number;
  activo: boolean;
  cuentas: number;
}

export interface CuentaSuscripcion {
  usuarioId: string;
  nombre: string;
  email: string;
  activo: boolean;
  plan: { id: string; nombre: string; precioMensual: number; tokensMes: number } | null;
  enPrueba: boolean;
  venceEl: string | null;
  /** 0 = vence hoy; negativo = ya venció. */
  diasRestantes: number | null;
  estado: EstadoSuscripcion;
  fase: FaseSuscripcion;
  /** Primer día en solo lectura si no renueva. */
  soloLecturaDesde: string | null;
  tokensUsados: number;
}

export interface ResumenSuscripciones {
  resumen: {
    alDia: number;
    enPrueba: number;
    porVencer: number;
    vencidas: number;
    sinPlan: number;
    ingresosMes: number;
    ingresoMensualPrevisto: number;
  };
  ingresosPorMes: { mes: string; monto: number }[];
  cuentas: CuentaSuscripcion[];
}

export interface PagoCrear {
  planId: string;
  meses: number;
  monto: number;
  metodo: MetodoPago;
  referencia?: string;
  pagadoEl: string;
}

export interface Pago {
  id: string;
  plan: string;
  meses: number;
  monto: number;
  metodo: MetodoPago;
  referencia: string | null;
  pagadoEl: string;
  cubreDesde: string;
  cubreHasta: string;
  anulado: boolean;
  anuladoMotivo: string | null;
  anulable: boolean;
}

export const METODOS_PAGO: Record<MetodoPago, string> = { qr: 'QR', transferencia: 'Transferencia', efectivo: 'Efectivo', otro: 'Otro' };

export const ESTADOS_SUSCRIPCION: Record<EstadoSuscripcion, { texto: string; clase: string }> = {
  al_dia: { texto: 'Al día', clase: 'badge-success' },
  en_prueba: { texto: 'En prueba', clase: 'badge-primary' },
  por_vencer: { texto: 'Por vencer', clase: 'badge-warning' },
  vencida: { texto: 'Vencida', clase: 'badge-danger' },
  sin_plan: { texto: 'Sin plan', clase: 'badge-danger' }
};

/** Lo que el abogado ve de su propia suscripción. */
export interface MiSuscripcion {
  plan: { id: string; nombre: string; precioMensual: number; tokensMes: number } | null;
  enPrueba: boolean;
  venceEl: string | null;
  diasRestantes: number | null;
  estado: EstadoSuscripcion;
  fase: FaseSuscripcion;
  soloLecturaDesde: string | null;
  tokensUsados: number;
  contacto: string | null;
  ultimaExportacion: string | null;
}

export type MiPago = Omit<Pago, 'anulable' | 'anuladoMotivo'>;

export interface RecuentoDatos {
  clientes: number;
  casos: number;
  citas: number;
  documentos: number;
  conversaciones: number;
}

/** Porcentaje del cupo mensual de IA consumido (0 a 100). */
export function porcentajeIa(s: { plan: { tokensMes: number } | null; tokensUsados: number }): number {
  if (!s.plan) return 0;
  return s.plan.tokensMes === 0 ? 100 : Math.min(100, Math.round((s.tokensUsados / s.plan.tokensMes) * 100));
}

export function textoRestante(dias: number | null): string {
  if (dias === null) return 'Sin fecha';
  if (dias === 0) return 'Vence hoy';
  const texto = `${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'día' : 'días'}`;
  return dias > 0 ? `${Math.abs(dias) === 1 ? 'Queda' : 'Quedan'} ${texto}` : `Venció hace ${texto}`;
}

/** «1 cliente, 3 casos, 0 citas, 2 documentos y 1 conversación». */
export function resumirDatos(d: RecuentoDatos): string {
  const n = (cantidad: number, uno: string, varios: string): string => `${cantidad} ${cantidad === 1 ? uno : varios}`;
  return `${n(d.clientes, 'cliente', 'clientes')}, ${n(d.casos, 'caso', 'casos')}, ${n(d.citas, 'cita', 'citas')}, ${n(d.documentos, 'documento', 'documentos')} y ${n(d.conversaciones, 'conversación', 'conversaciones')}`;
}
