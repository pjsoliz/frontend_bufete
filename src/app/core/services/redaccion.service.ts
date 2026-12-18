import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, retry, switchMap, takeUntil, takeWhile, throwError, timer } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BorradorDetalle, BorradorResumen, FlujoRedaccion, NuevoFlujo, PrevisualizacionInstrucciones } from '../models/redaccion.model';

const INTERVALO_MS = 2000;
const TOPE_MS = 10 * 60 * 1000;
const REINTENTOS = 3;
const SIN_REINTENTO: readonly number[] = [401, 403, 404];

@Injectable({ providedIn: 'root' })
export class RedaccionService {
  private http = inject(HttpClient);

  private base(casoId: string): string {
    return `${environment.apiUrl}/casos/${casoId}`;
  }

  crearFlujo(casoId: string, datos: NuevoFlujo): Observable<FlujoRedaccion> {
    return this.http.post<FlujoRedaccion>(`${this.base(casoId)}/redaccion`, datos);
  }

  previsualizarInstrucciones(casoId: string, instrucciones: string): Observable<PrevisualizacionInstrucciones> {
    return this.http.post<PrevisualizacionInstrucciones>(`${this.base(casoId)}/redaccion/instrucciones/previsualizar`, { instrucciones });
  }

  listarFlujos(casoId: string): Observable<FlujoRedaccion[]> {
    return this.http.get<FlujoRedaccion[]>(`${this.base(casoId)}/redaccion`);
  }

  obtenerFlujo(casoId: string, flujoId: string): Observable<FlujoRedaccion> {
    return this.http.get<FlujoRedaccion>(`${this.base(casoId)}/redaccion/${flujoId}`);
  }

  /** Consulta cada 2 s hasta `completado` o `fallido`; falla con `Error('tiempo_espera')` a los 10 minutos. */
  seguirFlujo(casoId: string, flujoId: string): Observable<FlujoRedaccion> {
    return timer(0, INTERVALO_MS).pipe(
      switchMap(() => this.obtenerFlujo(casoId, flujoId).pipe(
        // Un fallo suelto de red no corta el seguimiento; los errores de acceso sí.
        retry({
          count: REINTENTOS,
          delay: (err: unknown) => (err instanceof HttpErrorResponse && SIN_REINTENTO.includes(err.status)
            ? throwError(() => err)
            : timer(INTERVALO_MS))
        })
      )),
      takeWhile((f) => f.estado === 'en_curso', true),
      takeUntil(timer(TOPE_MS).pipe(switchMap(() => throwError(() => new Error('tiempo_espera')))))
    );
  }

  listarBorradores(casoId: string): Observable<BorradorResumen[]> {
    return this.http.get<BorradorResumen[]>(`${this.base(casoId)}/borradores`);
  }

  obtenerBorrador(casoId: string, id: string): Observable<BorradorDetalle> {
    return this.http.get<BorradorDetalle>(`${this.base(casoId)}/borradores/${id}`);
  }

  /** Crea una versión nueva con el texto del abogado. */
  editarBorrador(casoId: string, id: string, contenidoEditado: string): Observable<BorradorDetalle> {
    return this.http.put<BorradorDetalle>(`${this.base(casoId)}/borradores/${id}`, { contenidoEditado });
  }

  aprobar(casoId: string, id: string, aceptarCitasNoVerificadas?: boolean): Observable<BorradorDetalle> {
    const cuerpo = aceptarCitasNoVerificadas ? { aceptarCitasNoVerificadas: true } : {};
    return this.http.post<BorradorDetalle>(`${this.base(casoId)}/borradores/${id}/aprobar`, cuerpo);
  }

  descartar(casoId: string, id: string): Observable<BorradorDetalle> {
    return this.http.post<BorradorDetalle>(`${this.base(casoId)}/borradores/${id}/descartar`, {});
  }

  /** `forense` da el formato de escrito para juzgado; sin formato, la salida simple. */
  descargarDocx(casoId: string, id: string, formato?: 'forense'): Observable<Blob> {
    const params = formato ? new HttpParams().set('formato', formato) : undefined;
    return this.http.get(`${this.base(casoId)}/borradores/${id}/docx`, { params, responseType: 'blob' });
  }
}
