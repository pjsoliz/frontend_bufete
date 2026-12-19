import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AdmisionCreada,
  AdmisionDetalle,
  AdmisionResumen,
  ConfirmarPasos,
  ConfirmarPasosRespuesta,
  PropuestaAdmision
} from '../models/admision.model';

@Injectable({ providedIn: 'root' })
export class AdmisionesService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/admisiones`;

  crear(abogadoId?: string): Observable<AdmisionCreada> {
    return this.http.post<AdmisionCreada>(this.base, abogadoId ? { abogadoId } : {});
  }

  listar(): Observable<AdmisionResumen[]> {
    return this.http.get<AdmisionResumen[]>(this.base);
  }

  obtener(id: string): Observable<AdmisionDetalle> {
    return this.http.get<AdmisionDetalle>(`${this.base}/${id}`);
  }

  propuesta(id: string, parte?: number): Observable<PropuestaAdmision> {
    let params = new HttpParams();
    if (parte !== undefined) params = params.set('parte', String(parte));
    return this.http.get<PropuestaAdmision>(`${this.base}/${id}/propuesta`, { params });
  }

  /** Cliente, caso y cita por pasos independientes; consume la admisión. */
  confirmarPasos(id: string, cuerpo: ConfirmarPasos): Observable<ConfirmarPasosRespuesta> {
    return this.http.post<ConfirmarPasosRespuesta>(`${this.base}/${id}/confirmar-pasos`, cuerpo);
  }

  descartar(id: string): Observable<unknown> {
    return this.http.delete(`${this.base}/${id}`);
  }
}
