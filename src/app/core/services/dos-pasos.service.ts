import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { StorageService } from './storage.service';

export interface EstadoDosPasos { activo: boolean; activadoEn: string | null; codigosRestantes: number; }
export interface SecretoDosPasos { secreto: string; qr: string; }

/** Verificación en dos pasos de la cuenta propia (administrador). */
@Injectable({ providedIn: 'root' })
export class DosPasosService {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(StorageService);
  private readonly base = `${environment.apiUrl}/auth/dos-pasos`;

  estado(): Observable<EstadoDosPasos> { return this.http.get<EstadoDosPasos>(this.base); }
  iniciar(contrasena: string): Observable<SecretoDosPasos> { return this.http.post<SecretoDosPasos>(`${this.base}/iniciar`, { contrasena }); }

  /** Devuelve los códigos de respaldo. El servidor cierra las demás sesiones y renueva esta: se guarda el token nuevo. */
  activar(codigo: string): Observable<string[]> {
    return this.http.post<{ codigosRespaldo: string[]; access_token: string }>(`${this.base}/activar`, { codigo }).pipe(
      tap(r => this.storage.setItem('token', r.access_token)),
      map(r => r.codigosRespaldo)
    );
  }

  desactivar(contrasena: string, codigo: string): Observable<void> { return this.http.post<void>(`${this.base}/desactivar`, { contrasena, codigo }); }
}
