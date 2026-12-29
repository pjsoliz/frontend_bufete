import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MiPago, MiSuscripcion, RecuentoDatos } from '../models/suscripcion.model';

/** Suscripción y datos de la cuenta propia (solo abogado). La suscripción se comparte: la usan el aviso y su página. */
@Injectable({ providedIn: 'root' })
export class MiCuentaService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/mi-cuenta`;
  private peticion: Subscription | null = null;

  readonly suscripcion = signal<MiSuscripcion | null>(null);
  readonly error = signal(false);

  cargar(): void {
    this.peticion?.unsubscribe();
    this.peticion = this.http.get<MiSuscripcion>(`${this.base}/suscripcion`).subscribe({
      next: s => { this.suscripcion.set(s); this.error.set(false); },
      error: () => this.error.set(true)
    });
  }

  /** Al cerrar sesión: nada de una cuenta pasa a la siguiente. */
  olvidar(): void {
    this.peticion?.unsubscribe();
    this.suscripcion.set(null);
    this.error.set(false);
  }

  pagos(): Observable<MiPago[]> { return this.http.get<MiPago[]>(`${this.base}/pagos`); }
  datos(): Observable<RecuentoDatos> { return this.http.get<RecuentoDatos>(`${this.base}/datos`); }
  exportar(contrasena: string): Observable<Blob> { return this.http.post(`${this.base}/exportar`, { contrasena }, { responseType: 'blob' }); }
  borrarDatos(contrasena: string, confirmacion: string): Observable<RecuentoDatos> {
    return this.http.post<RecuentoDatos>(`${this.base}/borrar-datos`, { contrasena, confirmacion });
  }
}

/** Exportar y borrar solo rechazan (400) por la contraseña: la pantalla ya comprueba lo demás. */
export function mensajeErrorCuenta(err: HttpErrorResponse): string {
  switch (err.status) {
    case 400: return 'La contraseña no es correcta.';
    case 429: return 'Demasiados intentos. Espera un minuto.';
    case 0: return 'No se pudo conectar con el servidor.';
    default: return 'No se pudo completar. Inténtalo de nuevo.';
  }
}
