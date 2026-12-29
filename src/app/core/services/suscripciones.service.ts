import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CuentaSuscripcion, Pago, PagoCrear, Plan, ResumenSuscripciones } from '../models/suscripcion.model';

/** Planes, suscripciones y pagos de las cuentas (solo administrador). */
@Injectable({ providedIn: 'root' })
export class SuscripcionesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/suscripciones`;
  private readonly basePlanes = `${environment.apiUrl}/planes`;

  resumen(): Observable<ResumenSuscripciones> { return this.http.get<ResumenSuscripciones>(this.base); }

  ajustar(usuarioId: string, datos: { planId: string; venceEl: string; enPrueba: boolean }): Observable<CuentaSuscripcion> {
    return this.http.put<CuentaSuscripcion>(`${this.base}/${usuarioId}`, datos);
  }

  pagos(usuarioId: string): Observable<Pago[]> { return this.http.get<Pago[]>(`${this.base}/${usuarioId}/pagos`); }

  registrarPago(usuarioId: string, datos: PagoCrear): Observable<CuentaSuscripcion> {
    return this.http.post<CuentaSuscripcion>(`${this.base}/${usuarioId}/pagos`, datos);
  }

  anularPago(pagoId: string, motivo: string): Observable<CuentaSuscripcion> {
    return this.http.post<CuentaSuscripcion>(`${this.base}/pagos/${pagoId}/anular`, { motivo });
  }

  planes(): Observable<Plan[]> { return this.http.get<Plan[]>(this.basePlanes); }

  crearPlan(datos: { nombre: string; precioMensual: number; tokensMes: number }): Observable<Plan> {
    return this.http.post<Plan>(this.basePlanes, datos);
  }

  actualizarPlan(id: string, datos: Partial<Pick<Plan, 'nombre' | 'precioMensual' | 'tokensMes' | 'activo'>>): Observable<Plan> {
    return this.http.put<Plan>(`${this.basePlanes}/${id}`, datos);
  }
}

/** Mensaje del servidor (400 y 409 ya vienen redactados para la persona) o uno general. */
export function mensajeErrorSuscripcion(err: HttpErrorResponse): string {
  const mensaje = (err.error as { message?: string | string[] } | null)?.message;
  if ((err.status === 400 || err.status === 409) && mensaje) return Array.isArray(mensaje) ? mensaje.join('. ') : mensaje;
  return err.status === 0 ? 'No se pudo conectar con el servidor.' : 'No se pudo guardar. Inténtalo de nuevo.';
}
