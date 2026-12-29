import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

/** Cuenta de un abogado vista por el administrador: nada de sus expedientes. */
export interface CuentaPlataforma {
  usuarioId: string;
  nombre: string;
  email: string;
  activo: boolean;
  altaEn: string;
  ultimoAcceso: string | null;
  tokensMes: number;
  tareasMes: number;
}

export interface ResumenPlataforma {
  cuentas: { total: number; activas: number; suspendidas: number; enUso: number; sinEstrenar: number };
  ia: { tokensMes: number; tareasMes: number; fallidasMes: number; costoMesUsd: number | null };
  porMes: Array<{ mes: string; altas: number; tokens: number; tareas: number }>;
  porCuenta: CuentaPlataforma[];
}

export interface ProximoDesempeno {
  tipo: 'plazo' | 'audiencia' | 'cita';
  fecha: string;
  hora: string | null;
  titulo: string;
  casoId: string | null;
  codigoCaso: string | null;
  citaId: string | null;
}

export type NivelRecomendacion = 'info' | 'atencion' | 'alerta';

export interface MiDesempeno {
  abogado: { id: string; nombreCompleto: string };
  periodo: { desde: string; hasta: string; meses: number };
  resumen: {
    casosActivos: number;
    casosNuevosPeriodo: number;
    casosCerradosPeriodo: number;
    citasPeriodo: number;
    citasAtendidas: number;
    citasCanceladas: number;
    tasaAsistencia: number | null;
    clientesActivos: number;
    clientesNuevosPeriodo: number;
    documentosPendientesRevision: number;
    usoIa: { analisis: number; borradores: number; revisiones: number };
  };
  citasPorMes: Array<{ mes: string; total: number; atendidas: number; canceladas: number }>;
  casosPorEstado: Array<{ estado: string; total: number }>;
  casosPorArea: Array<{ area: string; total: number }>;
  /** Plazos, audiencias y citas de los próximos 15 días. */
  proximos?: ProximoDesempeno[];
  plazosVencidos?: number;
  casosSinMovimiento?: Array<{ casoId: string; codigoCaso: string; titulo: string; diasSinMovimiento: number }>;
  citasSinResultado?: number;
  diasPromedioPorEtapa?: Array<{ etapa: string; dias: number }>;
  proximasCitas: Array<{ id: string; fecha: string; hora: string; cliente: string; tipoCita: string | null; casoCodigo: string | null }>;
  recomendaciones: Array<{ nivel: NivelRecomendacion; titulo: string; detalle: string; enlace: string | null }>;
}

@Injectable({
  providedIn: 'root'
})
export class ReportesService {
  private apiUrl = `${environment.apiUrl}/reportes`;
  private http = inject(HttpClient);

  /** Analíticas del administrador: cuentas y consumo de IA. */
  getPlataforma(meses: number): Observable<ResumenPlataforma> {
    return this.http.get<ResumenPlataforma>(`${this.apiUrl}/plataforma`, { params: new HttpParams().set('meses', meses) });
  }

  /** Métricas del abogado autenticado. */
  getMiDesempeno(meses: number): Observable<MiDesempeno> {
    const params = new HttpParams().set('meses', meses);
    return this.http.get<MiDesempeno>(`${this.apiUrl}/mi-desempeno`, { params });
  }
}
