import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DocumentoResumen } from '../models/documento.model';
import { Listado, POR_PAGINA, comoListado } from '../models/listado.model';
import { EtapaProcesal } from '../models/etapas';
import { AmbitoActuacion, AvanzarEtapaDto, ControlProcesal } from '../models/control-procesal.model';

export type { EtapaProcesal };
export type EstadoCaso = 'en_evaluacion' | 'en_proceso' | 'audiencia' | 'sentencia' | 'cerrado' | 'archivado';

export interface CasoActuacion {
  id: string;
  casoId: string;
  tipo: string;
  titulo: string;
  descripcion?: string | null;
  createdAt: string;
}

export interface Caso {
  id: string;
  codigoCaso: string;
  titulo: string;
  descripcion?: string | null;
  clienteId: string;
  abogadoId: string;
  areaDerechoId?: string | null;
  estado: EstadoCaso;
  etapaProcesal: EtapaProcesal;
  nurej?: string | null;
  juzgado?: string | null;
  fechaInicio: string;
  fechaProximoVencimiento?: string | null;
  /** Desde cuándo el cliente autoriza usar IA en el caso; null = sin autorización. */
  iaConsentimientoEn?: string | null;
  createdAt: string;
  updatedAt: string;
  cliente?: { id: string; nombreCompleto: string; telefono?: string; email?: string };
  abogado?: { id: string; nombre: string; especialidad?: string };
  areaDerecho?: { id: string; nombre: string } | null;
  documentos?: DocumentoResumen[];
  actuaciones?: CasoActuacion[];
}

export interface CasoCreate {
  titulo: string;
  descripcion?: string;
  clienteId: string;
  abogadoId?: string;
  areaDerechoId?: string;
  estado?: EstadoCaso;
  etapaProcesal?: EtapaProcesal;
  nurej?: string;
  juzgado?: string;
  fechaInicio?: string;
  fechaProximoVencimiento?: string;
}

@Injectable({
  providedIn: 'root'
})
export class CasosService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/casos`;

  getCasos(filtros?: { estado?: string; busqueda?: string; clienteId?: string; orden?: 'vencimiento' }): Observable<Caso[]> {
    let params = new HttpParams();
    if (filtros?.estado && filtros.estado !== 'todos') params = params.set('estado', filtros.estado);
    if (filtros?.orden) params = params.set('orden', filtros.orden);
    if (filtros?.clienteId) params = params.set('clienteId', filtros.clienteId);
    if (filtros?.busqueda?.trim()) params = params.set('busqueda', filtros.busqueda.trim());
    return this.http.get<Caso[]>(this.apiUrl, { params });
  }

  /** Una página del listado. `todos` no incluye los archivados: esos se ven con el estado `archivado`. */
  getPagina(f: { pagina: number; estado: string; busqueda: string; orden: 'reciente' | 'vencimiento' }): Observable<Listado<Caso>> {
    let params = new HttpParams().set('pagina', f.pagina).set('porPagina', POR_PAGINA);
    params = f.estado === 'todos' ? params.set('sinArchivados', 'true') : params.set('estado', f.estado);
    if (f.busqueda.trim()) params = params.set('busqueda', f.busqueda.trim());
    if (f.orden === 'vencimiento') params = params.set('orden', f.orden);
    return this.http.get<Caso[]>(this.apiUrl, { params, observe: 'response' }).pipe(map((r) => comoListado(r)));
  }

  getCasoById(id: string): Observable<Caso> {
    return this.http.get<Caso>(`${this.apiUrl}/${id}`);
  }

  createCaso(dto: CasoCreate): Observable<Caso> {
    return this.http.post<Caso>(this.apiUrl, dto);
  }

  updateCaso(id: string, dto: Partial<CasoCreate>): Observable<Caso> {
    return this.http.put<Caso>(`${this.apiUrl}/${id}`, dto);
  }

  updateEstado(id: string, estado: EstadoCaso, nota?: string): Observable<Caso> {
    return this.http.patch<Caso>(`${this.apiUrl}/${id}/estado`, { estado, nota });
  }

  addActuacion(id: string, tipo: string, titulo: string, descripcion?: string, ambito?: AmbitoActuacion, fecha?: string): Observable<CasoActuacion> {
    return this.http.post<CasoActuacion>(`${this.apiUrl}/${id}/actuaciones`, { tipo, titulo, descripcion, ambito, fecha });
  }

  getControlProcesal(id: string): Observable<ControlProcesal> {
    return this.http.get<ControlProcesal>(`${this.apiUrl}/${id}/control-procesal`);
  }

  avanzarEtapa(id: string, dto: AvanzarEtapaDto): Observable<ControlProcesal> {
    return this.http.post<ControlProcesal>(`${this.apiUrl}/${id}/etapa/avanzar`, dto);
  }

  registrarConsentimientoIa(id: string, otorgado: boolean): Observable<{ otorgado: boolean; fecha: string | null }> {
    return this.http.put<{ otorgado: boolean; fecha: string | null }>(`${this.apiUrl}/${id}/consentimiento-ia`, { otorgado });
  }
}
