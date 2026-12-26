import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { motivoLegible } from '../../core/utils/citas-legales';
import { CitaVerificada } from '../../core/models/redaccion.model';

/**
 * Citas legales de una respuesta o borrador: el fundamento verificado va a la vista y lo que hay que comprobar
 * (no verificado, derogado o fuente sin verificar) queda aparte, en un bloque plegable. Nunca se mezclan.
 */
@Component({
  standalone: true,
  selector: 'app-citas-fundamento',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './citas-fundamento.component.css',
  template: `
    @if (verificadas().length > 0) {
      <section class="cf-bloque" aria-labelledby="cf-ok">
        <h4 id="cf-ok" class="cf-titulo cf-titulo-ok"><i-lucide name="check-circle" [size]="15"></i-lucide> Fundamento verificado</h4>
        <ul class="cf-lista">
          @for (c of verificadas(); track $index) { <li class="cf-ok">{{ c.cita }}</li> }
        </ul>
      </section>
    }
    @if (totalAComprobar() > 0) {
      <details class="cf-bloque cf-dudoso">
        <summary class="cf-resumen"><i-lucide name="alert-triangle" [size]="15"></i-lucide> A comprobar ({{ totalAComprobar() }})</summary>
        <p class="ag-muted">No lo uses como fundamento hasta comprobarlo tú en la norma original.</p>
        <ul class="cf-lista">
          @for (c of aComprobar(); track $index) {
            <li>
              <span class="badge" [class]="c.estado === 'derogada' ? 'badge-warning' : 'badge-danger'">{{ c.estado === 'derogada' ? 'Derogada' : 'No verificada' }}</span>
              <span>{{ c.cita }}</span>
              @if (c.motivo) { <small class="ag-muted">{{ motivo(c.motivo) }}</small> }
            </li>
          }
          @for (f of otras(); track $index) {
            <li><span class="badge badge-neutral">Fuente sin verificar</span><span>{{ f }}</span></li>
          }
        </ul>
      </details>
    }
  `
})
export class CitasFundamentoComponent {
  readonly motivo = motivoLegible;
  readonly citas = input<ReadonlyArray<CitaVerificada>>([]);
  /** Fuentes que el agente declaró no verificables (jurisprudencia, autos, etc.). */
  readonly otras = input<ReadonlyArray<string>>([]);

  readonly verificadas = computed(() => this.citas().filter((c) => c.estado === 'verificada'));
  /** Citas `no_verificada` o `derogada` que el servidor separa (`citasACuidar`). Si no se indican, se deducen de `citas`. */
  readonly aCuidar = input<ReadonlyArray<CitaVerificada> | null>(null);

  readonly aComprobar = computed(() => this.aCuidar() ?? this.citas().filter((c) => c.estado !== 'verificada'));
  readonly totalAComprobar = computed(() => this.aComprobar().length + this.otras().length);
}
