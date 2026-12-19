import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { HallazgoRevision, ORDEN_SEVERIDAD, REVISOR, ResultadoRevision, SEVERIDAD, SeveridadHallazgo } from '../../core/models/revision.model';

/** Resultado de una revisión crítica: hallazgos agrupados por severidad, con qué revisores coinciden y la sugerencia. */
@Component({
  standalone: true,
  selector: 'app-revision-hallazgos',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './revision-hallazgos.component.css',
  template: `
    @let r = resultado();
    @if (r.resumen) { <p class="rh-resumen">{{ r.resumen }}</p> }
    @for (g of grupos(); track g.clave) {
      <section class="rh-grupo" [class]="'rh-grupo rh-' + g.clave" [attr.aria-label]="g.info.etiqueta">
        <h4 class="rh-titulo"><span class="badge" [class]="g.info.clase">{{ g.info.etiqueta }}</span><small class="ag-muted">{{ g.info.ayuda }}</small></h4>
        <ul class="rh-lista">
          @for (h of g.items; track $index) {
            <li class="rh-item">
              <p class="rh-descripcion">{{ h.descripcion }}</p>
              @if (h.fragmento) { <blockquote class="rh-fragmento">{{ h.fragmento }}</blockquote> }
              <p class="rh-sugerencia"><i-lucide name="sparkles" [size]="14"></i-lucide><span><strong>Sugerencia:</strong> {{ h.sugerencia }}</span></p>
              <p class="rh-revisores ag-muted">Coinciden: {{ revisores(h) }}</p>
            </li>
          }
        </ul>
      </section>
    }
    @if (grupos().length === 0) { <p class="ag-muted">Los revisores no encontraron hallazgos.</p> }
    @if (r.fortalezas.length > 0) {
      <section class="rh-grupo" aria-label="Fortalezas">
        <h4 class="rh-titulo"><i-lucide name="check-circle" [size]="15"></i-lucide> Fortalezas</h4>
        <ul class="ag-lista-puntos">@for (f of r.fortalezas; track $index) {<li>{{ f }}</li>}</ul>
      </section>
    }
    @if (r.veredicto) { <p class="rh-veredicto"><strong>Veredicto:</strong> {{ r.veredicto }}</p> }
    <p class="ag-muted">Que varios revisores coincidan no garantiza que tengan razón: decide tú qué cambiar.</p>
  `
})
export class RevisionHallazgosComponent {
  readonly resultado = input.required<ResultadoRevision>();

  readonly grupos = computed(() => ORDEN_SEVERIDAD
    .map((clave: SeveridadHallazgo) => ({ clave, info: SEVERIDAD[clave], items: this.resultado().hallazgos.filter((h) => h.severidad === clave) }))
    .filter((g) => g.items.length > 0));

  revisores(h: HallazgoRevision): string {
    return h.revisores.length > 0 ? h.revisores.map((r) => REVISOR[r]).join(', ') : 'sin datos';
  }
}
