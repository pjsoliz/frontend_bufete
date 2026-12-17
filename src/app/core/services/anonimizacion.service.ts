import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Anonimizacion, AjustesAnonimizacion } from '../models/anonimizacion.model';

@Injectable({ providedIn: 'root' })
export class AnonimizacionService {
  private http = inject(HttpClient);

  private url(casoId: string, documentoId: string): string {
    return `${environment.apiUrl}/casos/${casoId}/documentos/${documentoId}/anonimizacion`;
  }

  generar(casoId: string, documentoId: string): Observable<unknown> {
    return this.http.post<unknown>(this.url(casoId, documentoId), {});
  }

  obtener(casoId: string, documentoId: string): Observable<Anonimizacion> {
    return this.http.get<Anonimizacion>(this.url(casoId, documentoId));
  }

  ajustar(casoId: string, documentoId: string, ajustes: AjustesAnonimizacion): Observable<Anonimizacion> {
    return this.http.put<Anonimizacion>(`${this.url(casoId, documentoId)}/ajustes`, ajustes);
  }

  /** `version` es la que se muestra en pantalla: el servidor responde 409 si el documento cambió. */
  revisar(casoId: string, documentoId: string, version?: number): Observable<Anonimizacion> {
    return this.http.post<Anonimizacion>(`${this.url(casoId, documentoId)}/revisar`, version === undefined ? {} : { version });
  }
}
