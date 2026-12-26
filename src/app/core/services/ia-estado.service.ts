import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

interface EstadoIa { proveedor: string; soloDatosFicticios: boolean; }

/** Estado del proveedor de IA (`GET /ia/estado`). Se pide una sola vez y se comparte. */
@Injectable({ providedIn: 'root' })
export class IaEstadoService {
  private http = inject(HttpClient);
  private pedido = false;

  readonly estado = signal<EstadoIa | null>(null);

  /**
   * Idempotente mientras haya respuesta. Si falla, se muestra el aviso por precaución (estado desconocido)
   * y se vuelve a consultar en la siguiente llamada.
   */
  cargar(): void {
    if (this.pedido) return;
    this.pedido = true;
    this.http.get<EstadoIa>(`${environment.apiUrl}/ia/estado`).subscribe({
      next: (e) => this.estado.set(e),
      error: () => {
        this.estado.set({ proveedor: 'desconocido', soloDatosFicticios: true });
        this.pedido = false;
      }
    });
  }
}
