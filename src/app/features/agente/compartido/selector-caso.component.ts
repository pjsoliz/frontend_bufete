import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, model, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { CasosService, Caso } from '../../../core/services/casos.service';

let contador = 0;

/** Selector de caso del abogado. `casoId` vacío significa «sin caso». */
@Component({
  standalone: true,
  selector: 'app-selector-caso',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="form-group">
      <label class="form-label" [for]="idCampo">{{ etiqueta() }}</label>
      <select [id]="idCampo" class="form-control" [ngModel]="casoId()" (ngModelChange)="casoId.set($event)"
        [disabled]="deshabilitado() || cargando()">
        @if (opcional()) { <option value="">{{ textoVacio() }}</option> } @else { <option value="" disabled>Elige un caso…</option> }
        @for (c of casos(); track c.id) {
          <option [value]="c.id">{{ c.codigoCaso }} · {{ c.titulo }}</option>
        }
      </select>
      @if (error()) { <small class="ag-peligro" role="alert">No se pudieron cargar tus casos.</small> }
    </div>
  `
})
export class SelectorCasoComponent {
  private casosService = inject(CasosService);
  private destroyRef = inject(DestroyRef);

  readonly casoId = model('');
  readonly etiqueta = input('Caso');
  readonly opcional = input(true);
  readonly textoVacio = input('Sin caso (consulta general)');
  readonly deshabilitado = input(false);

  readonly idCampo = `selector-caso-${++contador}`;
  private readonly lista = signal<Caso[]>([]);
  readonly cargando = signal(true);
  readonly error = signal(false);
  readonly casos = computed(() => this.lista());

  constructor() {
    this.casosService.getCasos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (c) => {
        this.lista.set(c);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      }
    });
  }
}
