import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';

/** Pie de una tabla paginada: qué filas se ven, y anterior/siguiente. Con una sola página solo muestra el conteo. */
@Component({
  standalone: true,
  selector: 'app-paginador',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './paginador.component.css',
  template: `
    <nav class="pg" aria-label="Páginas">
      <span class="pg-conteo" role="status">{{ desde() }}–{{ hasta() }} de {{ total() }}</span>
      @if (paginas() > 1) {
        <button type="button" class="btn btn-secondary btn-sm" [disabled]="pagina() <= 1" (click)="cambio.emit(pagina() - 1)">
          <i-lucide name="chevron-left" [size]="15"></i-lucide><span>Anterior</span>
        </button>
        <span class="pg-pagina">Página {{ pagina() }} de {{ paginas() }}</span>
        <button type="button" class="btn btn-secondary btn-sm" [disabled]="pagina() >= paginas()" (click)="cambio.emit(pagina() + 1)">
          <span>Siguiente</span><i-lucide name="chevron-right" [size]="15"></i-lucide>
        </button>
      }
    </nav>
  `
})
export class PaginadorComponent {
  readonly pagina = input.required<number>();
  readonly porPagina = input.required<number>();
  readonly total = input.required<number>();
  readonly cambio = output<number>();

  readonly paginas = computed(() => Math.max(1, Math.ceil(this.total() / this.porPagina())));
  readonly desde = computed(() => (this.total() === 0 ? 0 : (this.pagina() - 1) * this.porPagina() + 1));
  readonly hasta = computed(() => Math.min(this.total(), this.pagina() * this.porPagina()));
}
