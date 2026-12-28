import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, model, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { Caso, CasosService } from '../../../core/services/casos.service';

/**
 * Chip de contexto de la caja de mensaje: caso (o «Sin caso» = consulta general). En una conversación ya creada el caso no se puede cambiar.
 */
@Component({
  standalone: true,
  selector: 'app-chat-contexto',
  imports: [FormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (bloqueado()) {
      <span class="chip chip-activo" [title]="casoFijo() ? 'El caso no se cambia en una conversación creada' : 'Consulta general'">
        <i-lucide name="briefcase" [size]="14"></i-lucide><span>{{ etiquetaFija() }}</span>
      </span>
    } @else {
      <label class="chip chip-select" [class.chip-activo]="!!casoId()" [class.chip-aviso]="resaltar() && !casoId()">
        <i-lucide name="briefcase" [size]="14"></i-lucide>
        <span class="ag-oculto">Caso de la conversación</span>
        <select [ngModel]="casoId()" (ngModelChange)="casoId.set($event)" [disabled]="cargando()" aria-label="Caso de la conversación">
          <option value="">Sin caso</option>
          @for (c of casos(); track c.id) { <option [value]="c.id">{{ c.codigoCaso }} · {{ c.titulo }}</option> }
        </select>
      </label>
    }
    @if (error()) { <small class="ag-peligro" role="alert">No se pudo cargar la lista de casos.</small> }
  `
})
export class ChatContextoComponent {
  private casosService = inject(CasosService);
  private destroyRef = inject(DestroyRef);

  /** Conversación ya creada: el contexto queda fijo. */
  readonly conversacionId = input<string | null>(null);
  readonly casoFijo = input<string | null>(null);
  /** Resalta el chip de caso cuando la acción elegida lo necesita. */
  readonly resaltar = input(false);
  readonly casoId = model('');

  readonly casos = signal<Caso[]>([]);
  readonly cargando = signal(true);
  readonly error = signal(false);
  readonly bloqueado = computed(() => !!this.conversacionId());
  readonly etiquetaFija = computed(() => {
    const id = this.casoFijo();
    const caso = id ? this.casos().find((c) => c.id === id) : null;
    return id ? (caso ? `${caso.codigoCaso} · ${caso.titulo}` : 'Caso vinculado') : 'Consulta general';
  });

  constructor() {
    this.casosService.getCasos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (c) => {
        this.casos.set(c);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      }
    });
  }
}
