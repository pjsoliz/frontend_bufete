import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, model, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Abogado, AbogadosService } from '../../../core/services/abogados.service';

let contador = 0;

/** Selector de abogado (solo activos). Lo usa el admin, que debe indicar a qué abogado pertenece lo que crea. */
@Component({
  standalone: true,
  selector: 'app-selector-abogado',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="form-group">
      <label class="form-label" [for]="idCampo">{{ etiqueta() }}</label>
      <select [id]="idCampo" class="form-control" [ngModel]="abogadoId()" (ngModelChange)="abogadoId.set($event)" [disabled]="cargando()">
        <option value="" disabled>Elige un abogado…</option>
        @for (a of abogados(); track a.id) { <option [value]="a.id">{{ a.nombreCompleto }}</option> }
      </select>
      @if (error()) { <small class="ag-peligro" role="alert">No se pudo cargar la lista de abogados.</small> }
    </div>
  `
})
export class SelectorAbogadoComponent {
  private servicio = inject(AbogadosService);
  private destroyRef = inject(DestroyRef);

  readonly abogadoId = model('');
  readonly etiqueta = input('¿Para qué abogado es?');
  readonly idCampo = `selector-abogado-${++contador}`;
  readonly abogados = signal<Abogado[]>([]);
  readonly cargando = signal(true);
  readonly error = signal(false);

  constructor() {
    this.servicio.getAbogados().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (l) => {
        this.abogados.set(l.filter((a) => a.activo !== false));
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      }
    });
  }
}
