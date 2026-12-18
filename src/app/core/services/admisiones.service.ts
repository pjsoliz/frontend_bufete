import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AdmisionCreada,
  AdmisionDetalle,
  AdmisionResumen,
  CasoConfirmado,
  ConfirmarAdmision,
  ConfirmarTodo,
  ConfirmarTodoRespuesta,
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

  confirmar(id: string, cuerpo: ConfirmarAdmision): Observable<CasoConfirmado> {
    return this.http.post<CasoConfirmado>(`${this.base}/${id}/confirmar`, cuerpo);
  }

  /** Fase 9: crea cliente(s), caso y cita en una sola operación. */
  confirmarTodo(id: string, cuerpo: ConfirmarTodo): Observable<ConfirmarTodoRespuesta> {
    return this.http.post<ConfirmarTodoRespuesta>(`${this.base}/${id}/confirmar-todo`, cuerpo);
  }

  descartar(id: string): Observable<unknown> {
    return this.http.delete(`${this.base}/${id}`);
  }
}
