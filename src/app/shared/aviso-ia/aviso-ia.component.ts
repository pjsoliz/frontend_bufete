import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { IaEstadoService } from '../../core/services/ia-estado.service';

/** Banner discreto: aparece solo si el backend usa el nivel gratuito del proveedor de IA. */
@Component({
  standalone: true,
  selector: 'app-aviso-ia',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .aviso { display: flex; align-items: center; gap: 0.6rem; padding: 0.55rem 0.9rem; border: 1px solid var(--color-advertencia-border);
      border-radius: var(--radius-md); background: var(--color-advertencia-bg); color: var(--color-advertencia); font-size: 0.8125rem; font-weight: 500; }
    .aviso i-lucide { flex-shrink: 0; }
  `],
  template: `
    @if (visible()) {
      <div class="aviso" role="note">
        <i-lucide name="alert-triangle" [size]="16"></i-lucide>
        <span>Modo de prueba: la IA usa el nivel gratuito de Gemini. Usa solo documentos ficticios, nunca datos reales de clientes.</span>
      </div>
    }
  `
})
export class AvisoIaComponent {
  private ia = inject(IaEstadoService);
  readonly visible = computed(() => this.ia.estado()?.soloDatosFicticios === true);

  constructor() { this.ia.cargar(); }
}
