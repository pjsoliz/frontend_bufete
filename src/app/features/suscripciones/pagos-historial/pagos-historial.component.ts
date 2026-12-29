import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { CuentaSuscripcion, METODOS_PAGO, Pago } from '../../../core/models/suscripcion.model';
import { SuscripcionesService, mensajeErrorSuscripcion } from '../../../core/services/suscripciones.service';

/** Pagos de una cuenta. Uno registrado por error se anula (no se borra) y la suscripción vuelve a como estaba. */
@Component({
  standalone: true,
  selector: 'app-pagos-historial',
  imports: [DatePipe, DecimalPipe, FormsModule, LucideAngularModule],
  templateUrl: './pagos-historial.component.html',
  styleUrls: ['../formularios.css', './pagos-historial.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PagosHistorialComponent implements OnInit {
  private readonly servicio = inject(SuscripcionesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly cuenta = input.required<CuentaSuscripcion>();
  readonly cambiado = output<CuentaSuscripcion>();

  readonly metodos = METODOS_PAGO;
  readonly pagos = signal<Pago[] | null>(null);
  readonly error = signal('');
  /** Pago que se está anulando: pide el motivo en su propia fila. */
  readonly anulando = signal('');
  readonly motivo = signal('');
  readonly enviando = signal(false);

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.error.set('');
    this.servicio.pagos(this.cuenta().usuarioId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: p => this.pagos.set(p),
      error: () => this.error.set('No se pudieron cargar los pagos.')
    });
  }

  empezar(id: string): void { this.anulando.set(id); this.motivo.set(''); this.error.set(''); }

  anular(id: string): void {
    const motivo = this.motivo().trim();
    if (this.enviando()) return;
    if (motivo.length < 3) { this.error.set('Escribe el motivo de la anulación.'); return; }
    this.enviando.set(true);
    this.servicio.anularPago(id, motivo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: c => { this.enviando.set(false); this.anulando.set(''); this.cambiado.emit(c); this.cargar(); },
      error: (e: HttpErrorResponse) => { this.enviando.set(false); this.error.set(mensajeErrorSuscripcion(e)); }
    });
  }
}
