import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, switchMap, takeUntil, takeWhile, throwError, timer } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TareaIa } from '../models/ia.model';

const INTERVALO_MS = 2000;
const TOPE_MS = 4 * 60 * 1000; // el backend corta cada tarea a los 120 s

@Injectable({ providedIn: 'root' })
export class IaService {
  private http = inject(HttpClient);

  private url(casoId: string): string {
    return `${environment.apiUrl}/casos/${casoId}/ia/tareas`;
  }

  crearTarea(casoId: string, agente: string, documentoIds: string[]): Observable<TareaIa> {
    return this.http.post<TareaIa>(this.url(casoId), { agente, documentoIds });
  }

  listarTareas(casoId: string): Observable<TareaIa[]> {
    return this.http.get<TareaIa[]>(this.url(casoId));
  }

  obtenerTarea(casoId: string, id: string): Observable<TareaIa> {
    return this.http.get<TareaIa>(`${this.url(casoId)}/${id}`);
  }

  /** Consulta cada 2 s hasta que la tarea termine; falla con `Error('tiempo_espera')` a los 3 minutos. */
  seguirTarea(casoId: string, id: string): Observable<TareaIa> {
    return timer(0, INTERVALO_MS).pipe(
      switchMap(() => this.obtenerTarea(casoId, id)),
      takeWhile((t) => t.estado === 'en_cola' || t.estado === 'procesando', true),
      takeUntil(timer(TOPE_MS).pipe(switchMap(() => throwError(() => new Error('tiempo_espera')))))
    );
  }
}
