import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, retry, switchMap, takeUntil, takeWhile, throwError, timer } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AnalisisResumen, AnalisisVista } from '../models/analisis.model';

const INTERVALO_MS = 2000;
const TOPE_MS = 15 * 60 * 1000;
const REINTENTOS = 3;
const SIN_REINTENTO: readonly number[] = [401, 403, 404];

@Injectable({ providedIn: 'root' })
export class AnalisisService {
  private http = inject(HttpClient);

  private base(casoId: string): string {
    return `${environment.apiUrl}/casos/${casoId}`;
  }

  crear(casoId: string, documentoId: string, proponerRespuesta = true): Observable<AnalisisVista> {
    return this.http.post<AnalisisVista>(`${this.base(casoId)}/documentos/${documentoId}/analisis`, { proponerRespuesta });
  }

  listarDelDocumento(casoId: string, documentoId: string): Observable<AnalisisResumen[]> {
    return this.http.get<AnalisisResumen[]>(`${this.base(casoId)}/documentos/${documentoId}/analisis`);
  }

  obtener(casoId: string, analisisId: string): Observable<AnalisisVista> {
    return this.http.get<AnalisisVista>(`${this.base(casoId)}/analisis/${analisisId}`);
  }

  /** Emite cada 2 s hasta `completado` o `fallido`; falla con `Error('tiempo_espera')` a los 15 minutos. */
  seguir(casoId: string, analisisId: string): Observable<AnalisisVista> {
    return timer(0, INTERVALO_MS).pipe(
      switchMap(() => this.obtener(casoId, analisisId).pipe(
        retry({
          count: REINTENTOS,
          delay: (err: unknown) => (err instanceof HttpErrorResponse && SIN_REINTENTO.includes(err.status)
            ? throwError(() => err)
            : timer(INTERVALO_MS))
        })
      )),
      takeWhile((a) => a.estado === 'en_curso', true),
      takeUntil(timer(TOPE_MS).pipe(switchMap(() => throwError(() => new Error('tiempo_espera')))))
    );
  }
}
