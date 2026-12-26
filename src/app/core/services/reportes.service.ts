import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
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
}
