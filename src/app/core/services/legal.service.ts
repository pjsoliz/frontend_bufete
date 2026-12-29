import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface DocumentoLegal {
  titulo: string;
  /** null = borrador. */
  vigenteDesde: string | null;
  secciones: { titulo: string; bloques: { tipo: 'parrafo' | 'lista'; lineas: string[] }[] }[];
}
export interface EstadoAceptacion { pendiente: boolean; huella: string | null; vigenteDesde: string | null; }

/** Términos y privacidad: lectura pública y aceptación del abogado. */
@Injectable({ providedIn: 'root' })
export class LegalService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/legal`;

  documento(nombre: string): Observable<DocumentoLegal> { return this.http.get<DocumentoLegal>(`${this.base}/${encodeURIComponent(nombre)}`); }
  estado(): Observable<EstadoAceptacion> { return this.http.get<EstadoAceptacion>(`${this.base}/aceptacion`); }
  aceptar(huella: string): Observable<void> { return this.http.post<void>(`${this.base}/aceptacion`, { huella }); }
}
