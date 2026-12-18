import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TipoEscrito } from '../models/redaccion.model';
import {
  ConversacionResumen,
  ConversacionVista,
  EspecialidadVista,
  MensajeEnviado,
  MensajeVista,
  NuevaConversacion,
  NuevoMensaje,
  RequisitosEscrito,
  TipoVinculo
} from '../models/agente.model';

@Injectable({ providedIn: 'root' })
export class AgenteService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/agente`;

  especialidades(): Observable<EspecialidadVista[]> {
    return this.http.get<EspecialidadVista[]>(`${this.base}/especialidades`);
  }

  crearConversacion(datos: NuevaConversacion): Observable<ConversacionVista> {
    return this.http.post<ConversacionVista>(`${this.base}/conversaciones`, datos);
  }

  listarConversaciones(casoId?: string): Observable<ConversacionResumen[]> {
    const params = casoId ? new HttpParams().set('casoId', casoId) : undefined;
    return this.http.get<ConversacionResumen[]>(`${this.base}/conversaciones`, { params });
  }

  obtenerConversacion(id: string): Observable<ConversacionVista> {
    return this.http.get<ConversacionVista>(`${this.base}/conversaciones/${id}`);
  }

  renombrar(id: string, titulo: string): Observable<unknown> {
    return this.http.patch(`${this.base}/conversaciones/${id}`, { titulo });
  }

  borrarConversacion(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.base}/conversaciones/${id}`);
  }

  enviarMensaje(id: string, cuerpo: NuevoMensaje): Observable<MensajeEnviado> {
    return this.http.post<MensajeEnviado>(`${this.base}/conversaciones/${id}/mensajes`, cuerpo);
  }

  obtenerMensaje(id: string, mensajeId: string): Observable<MensajeVista> {
    return this.http.get<MensajeVista>(`${this.base}/conversaciones/${id}/mensajes/${mensajeId}`);
  }

  vincular(id: string, tipo: TipoVinculo, referenciaId: string): Observable<MensajeVista> {
    return this.http.post<MensajeVista>(`${this.base}/conversaciones/${id}/vinculos`, { tipo, referenciaId });
  }

  requisitos(casoId: string, tipoEscrito: TipoEscrito): Observable<RequisitosEscrito> {
    const params = new HttpParams().set('tipoEscrito', tipoEscrito);
    return this.http.get<RequisitosEscrito>(`${this.base}/casos/${casoId}/requisitos`, { params });
  }
}
