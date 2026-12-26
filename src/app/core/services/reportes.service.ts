import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';
import { environment } from 'src/environments/environment';

export interface AbogadoSolicitado { abogado?: string; total: string; }
export interface AreaDerechoReporte { areaDerecho?: string; total: string; }
export interface EstadisticasMes {
  totalCitas: number;
  citasPorEstado: Array<{ estado: string; total: string }>;
  citasPorOrigen: Array<{ origen: string; total: string }>;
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

  getAbogadosMasSolicitados(mes?: number, anio?: number): Observable<AbogadoSolicitado[]> {
    let params = new HttpParams();
    if (mes) params = params.set('mes', mes.toString());
    if (anio) params = params.set('anio', anio.toString());
    return this.http.get<AbogadoSolicitado[]>(`${this.apiUrl}/abogados-mas-solicitados`, { params });
  }

  getEstadisticasMes(mes: number, anio: number): Observable<EstadisticasMes> {
    const params = new HttpParams()
      .set('mes', mes.toString())
      .set('anio', anio.toString());
    return this.http.get<EstadisticasMes>(`${this.apiUrl}/estadisticas-mes`, { params });
  }

  getAreasMasSolicitadas(mes?: number, anio?: number): Observable<AreaDerechoReporte[]> {
    let params = new HttpParams();
    if (mes) params = params.set('mes', mes.toString());
    if (anio) params = params.set('anio', anio.toString());
    return this.http.get<AreaDerechoReporte[]>(`${this.apiUrl}/areas-mas-solicitadas`, { params });
  }

  /** Métricas del abogado autenticado; el admin debe indicar `abogadoId`. */
  getMiDesempeno(meses: number, abogadoId?: string): Observable<MiDesempeno> {
    let params = new HttpParams().set('meses', meses.toString());
    if (abogadoId) params = params.set('abogadoId', abogadoId);
    return this.http.get<MiDesempeno>(`${this.apiUrl}/mi-desempeno`, { params });
  }

  getReporteClientes(): Observable<Record<string, unknown>> {
    const data = {
      total: 95,
      activos: 78,
      inactivos: 17,
      nuevos_mes: 12,
      clientes_por_mes: [
        { mes: 'Ene', cantidad: 5 }, { mes: 'Feb', cantidad: 8 }, { mes: 'Mar', cantidad: 10 },
        { mes: 'Abr', cantidad: 12 }, { mes: 'May', cantidad: 15 }, { mes: 'Jun', cantidad: 18 },
        { mes: 'Jul', cantidad: 14 }, { mes: 'Ago', cantidad: 10 }, { mes: 'Sep', cantidad: 12 },
        { mes: 'Oct', cantidad: 16 }
      ],
      por_tipo_caso: { laboral: 28, civil: 22, penal: 15, familia: 20, comercial: 10 },
      satisfaccion: 4.5
    };
    return of(data).pipe(delay(500));
  }

  getReporteGeneral(): Observable<Record<string, unknown>> {
    const data = {
      resumen: { total_casos: 128, total_citas: 245, total_clientes: 95, total_abogados: 12 },
      ingresos_mes: 45000,
      gastos_mes: 28000,
      utilidad_mes: 17000,
      casos_ganados: 38,
      casos_perdidos: 5,
      tasa_exito: 88.4
    };
    return of(data).pipe(delay(500));
  }
}
