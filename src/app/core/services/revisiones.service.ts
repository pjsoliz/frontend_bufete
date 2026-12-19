import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, retry, switchMap, takeUntil, takeWhile, throwError, timer } from 'rxjs';
import { environment } from '../../../environments/environment';
import { NuevaRevision, RevisionResumen, RevisionVista } from '../models/revision.model';
import { ConfirmarAnonimizacion } from '../models/agente.model';

const INTERVALO_MS = 2000;
const TOPE_MS = 10 * 60 * 1000;
const SIN_REINTENTO: readonly number[] = [401, 403, 404];

/** Revisión crítica de un borrador o de un documento revisado del caso. */
@Injectable({ providedIn: 'root' })
export class RevisionesService {
  private http = inject(HttpClient);

  private base(casoId: string): string {
    return `${environment.apiUrl}/casos/${casoId}`;
  }

  /** Responde 202 con la revisión en curso. */
  crear(casoId: string, datos: NuevaRevision): Observable<RevisionVista> {
    return this.http.post<RevisionVista>(`${this.base(casoId)}/revisiones`, datos);
  }

  obtener(casoId: string, id: string): Observable<RevisionVista> {
    return this.http.get<RevisionVista>(`${this.base(casoId)}/revisiones/${id}`);
  }

  deBorrador(casoId: string, borradorId: string): Observable<RevisionResumen[]> {
    return this.http.get<RevisionResumen[]>(`${this.base(casoId)}/borradores/${borradorId}/revisiones`);
  }

  deDocumento(casoId: string, documentoId: string): Observable<RevisionResumen[]> {
    return this.http.get<RevisionResumen[]>(`${this.base(casoId)}/documentos/${documentoId}/revisiones`);
  }

  /** Consulta cada 2 s mientras el estado sea `en_curso`; falla con `Error('tiempo_espera')` a los 10 minutos. */
  seguir(casoId: string, id: string): Observable<RevisionVista> {
    return timer(0, INTERVALO_MS).pipe(
      switchMap(() => this.obtener(casoId, id).pipe(
        retry({
          count: 3,
          delay: (err: unknown) => (err instanceof HttpErrorResponse && SIN_REINTENTO.includes(err.status) ? throwError(() => err) : timer(INTERVALO_MS))
        })
      )),
      takeWhile((r) => r.estado === 'en_curso', true),
      takeUntil(timer(TOPE_MS).pipe(switchMap(() => throwError(() => new Error('tiempo_espera')))))
    );
  }
}

/** Cuerpo del 409 `confirmar_anonimizacion` de una revisión, o null si el error es otro. */
export function confirmacionDeRevision(err: HttpErrorResponse): ConfirmarAnonimizacion | null {
  const c = err.error as Partial<ConfirmarAnonimizacion> | null;
  if (err.status !== 409 || c?.codigo !== 'confirmar_anonimizacion' || !c.textoAnonimo || !c.huella) return null;
  return { codigo: 'confirmar_anonimizacion', textoAnonimo: c.textoAnonimo, riesgos: c.riesgos ?? [], huella: c.huella };
}

/** Texto en español cuando la revisión no se pudo pedir. */
export function mensajeErrorRevision(err: HttpErrorResponse): string {
  const codigo = (err.error as { codigo?: string } | null)?.codigo;
  switch (err.status) {
    case 400: return 'Indica qué se revisa: un borrador o un documento del caso.';
    case 404: return 'El caso, el borrador o el documento ya no existe.';
    case 409:
      return codigo === 'texto_cambio'
        ? 'El texto anonimizado cambió desde que lo revisaste. Vuelve a pedir la revisión para comprobarlo de nuevo.'
        : 'No se pudo pedir la revisión. Inténtalo de nuevo.';
    case 413: return 'El texto es demasiado largo para enviarlo a la IA.';
    case 422:
      return codigo === 'riesgo_residual'
        ? 'El texto aún parece contener datos personales o nombres sin anonimizar. Revísalo antes de pedir la revisión.'
        : codigo === 'documento_no_revisado' || codigo === 'documento_desactualizado'
          ? 'Primero revisa la anonimización del documento.'
          : 'No se puede revisar este texto todavía. Comprueba su anonimización.';
    case 429:
      return codigo === 'revision_en_curso'
        ? 'Ya hay una revisión en curso para este texto. Espera a que termine.'
        : 'Hay demasiadas tareas de IA en curso. Espera a que terminen.';
    default: return 'No se pudo pedir la revisión. Inténtalo de nuevo.';
  }
}
