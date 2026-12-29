import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { MiCuentaService } from '../services/mi-cuenta.service';
import { SwalService } from '../services/swal.service';

/** Con la suscripción en solo lectura el servidor rechaza cualquier cambio: se explica igual en todas las pantallas. */
export const soloLecturaInterceptor: HttpInterceptorFn = (req, next) => {
  const cuenta = inject(MiCuentaService);
  const swal = inject(SwalService);
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 403 && (error.error as { codigo?: string } | null)?.codigo === 'suscripcion_solo_lectura') {
        cuenta.cargar();
        // Después del aviso genérico que muestre la pantalla: el que explica el motivo es el que queda a la vista.
        setTimeout(() => swal.warning('Cuenta en solo lectura', 'Tu suscripción venció. Puedes consultar y exportar tus datos; para volver a guardar cambios, renueva desde «Mi suscripción».'));
      }
      return throwError(() => error);
    })
  );
};
