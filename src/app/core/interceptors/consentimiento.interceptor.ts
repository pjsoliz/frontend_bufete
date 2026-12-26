import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { ConsentimientoIaService } from '../services/consentimiento-ia.service';

/**
 * Cuando el servidor responde que falta la autorización del cliente para usar IA en el caso, se le pregunta al abogado;
 * si la registra, la petición se repite sola. Si no, el error sigue su curso.
 */
export const consentimientoInterceptor: HttpInterceptorFn = (req, next) => {
  const consentimiento = inject(ConsentimientoIaService);
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const cuerpo = error.error as { codigo?: string; casoId?: string } | null;
      if (error.status !== 422 || cuerpo?.codigo !== 'sin_consentimiento' || !cuerpo.casoId) return throwError(() => error);
      return from(consentimiento.pedir(cuerpo.casoId)).pipe(switchMap((si) => (si ? next(req) : throwError(() => error))));
    })
  );
};
