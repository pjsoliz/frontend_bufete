import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CasosService } from '../../../core/services/casos.service';
import { SwalService } from '../../../core/services/swal.service';
import { fechaParaMostrar } from '../../../core/utils/fechas';

/** Autorización del cliente para usar IA en el caso: muestra desde cuándo y permite registrarla o retirarla. */
@Component({
  standalone: true,
  selector: 'app-caso-consentimiento',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (fecha(); as f) { <span>Desde el {{ mostrar(f) }}</span> } @else { <span>Sin registrar</span> }
    <button type="button" class="btn btn-secondary btn-sm" [disabled]="guardando()" (click)="alternar()">{{ fecha() ? 'Retirar' : 'Registrar' }}</button>
  `,
  styles: `:host { display: inline-flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: var(--spacing-sm); }`
})
export class CasoConsentimientoComponent {
  private casos = inject(CasosService);
  private swal = inject(SwalService);
  private destroyRef = inject(DestroyRef);

  readonly casoId = input.required<string>();
  /** Cuándo se registró; null = no hay autorización. */
  readonly fecha = input<string | null>(null);
  readonly cambio = output<void>();
  readonly guardando = signal(false);

  mostrar(f: string): string {
    return fechaParaMostrar(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  async alternar(): Promise<void> {
    const otorgar = !this.fecha();
    const ok = otorgar
      ? await this.swal.confirm('¿El cliente autorizó usar IA en este caso?', 'Quedará registrado en el caso con tu usuario y la fecha.', 'Sí, lo autorizó')
      : await this.swal.confirm('¿Retirar la autorización?', 'La IA dejará de usarse en este caso. Lo ya generado se conserva.', 'Retirar');
    if (!ok) return;
    this.guardando.set(true);
    this.casos.registrarConsentimientoIa(this.casoId(), otorgar).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.swal.toast(otorgar ? 'Autorización registrada' : 'Autorización retirada');
        this.cambio.emit();
      },
      error: () => {
        this.guardando.set(false);
        this.swal.error('No se pudo guardar', 'Inténtalo de nuevo.');
      }
    });
  }
}
