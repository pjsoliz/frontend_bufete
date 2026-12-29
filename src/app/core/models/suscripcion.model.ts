export type EstadoSuscripcion = 'sin_plan' | 'vencida' | 'por_vencer' | 'en_prueba' | 'al_dia';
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
