import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Bloqueo, BloqueoCrear } from '../models/bloqueo.model';

@Injectable({ providedIn: 'root' })
export class BloqueosService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/bloqueos`;

  /** Bloqueos que tocan el rango [desde, hasta] ('YYYY-MM-DD'); `abogadoId` solo lo usa el admin. */
  getBloqueos(desde: string, hasta: string, abogadoId?: string): Observable<Bloqueo[]> {
    let params = new HttpParams().set('desde', desde).set('hasta', hasta);
    if (abogadoId) params = params.set('abogadoId', abogadoId);
    return this.http.get<Bloqueo[]>(this.apiUrl, { params });
  }

  crear(datos: BloqueoCrear): Observable<Bloqueo> {
    return this.http.post<Bloqueo>(this.apiUrl, datos);
  }

  eliminar(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
