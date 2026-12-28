import { LucideAngularModule } from 'lucide-angular';
import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { catchError, map, of, switchMap } from 'rxjs';
import { Caso, CasosService } from '../../../core/services/casos.service';

/**
 * «Caso (opcional)» de una cita: lista los casos del cliente elegido (nunca admisiones, que el servidor no devuelve)
 * y se recarga al cambiar el cliente. Si el abogado de la cita está fijado, solo ofrece los casos de ese abogado.
 */
@Component({
  standalone: true,
  selector: 'app-caso-select',
  imports: [ReactiveFormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="form-label" for="casoId"><i-lucide name="folder" [size]="16"></i-lucide><span>Caso (opcional)</span></label>
    <select id="casoId" class="form-control" [formControl]="control()">
      <option value="">{{ !clienteId() ? 'Elige primero un cliente' : cargando() ? 'Cargando casos…' : 'Sin caso vinculado' }}</option>
      @for (c of lista(); track c.id) {
        <option [value]="c.id">{{ c.codigoCaso }} · {{ c.titulo }}</option>
      }
    </select>
    @if (error(); as e) { <small class="text-muted">{{ e }}</small> }
  `
})
export class CasoSelectComponent {
  private casos = inject(CasosService);
  private destroyRef = inject(DestroyRef);

  readonly control = input.required<FormControl<string | null>>();
  readonly clienteId = input<string>('');

  readonly lista = signal<Caso[]>([]);
  readonly cargando = signal(false);
  /** Cliente al que pertenece `lista` (null = aún no se cargó nada). */
  private readonly listaDe = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  constructor() {
    toObservable(this.clienteId).pipe(
      switchMap((cliente) => {
        this.error.set(null);
        if (!cliente) return of({ cliente: cliente as string | null, lista: [] as Caso[] });
        this.cargando.set(true);
        return this.casos.getCasos({ clienteId: cliente }).pipe(
          map((lista) => ({ cliente, lista })),
          catchError(() => {
            this.error.set('No se pudieron cargar los casos del cliente.');
            return of({ cliente: null as string | null, lista: [] as Caso[] });
          })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(({ cliente, lista }) => {
      this.cargando.set(false);
      this.lista.set(lista);
      this.listaDe.set(cliente);
    });

    // Sin cliente el selector queda deshabilitado (y fuera de `form.value`; el formulario usa `getRawValue`).
    effect(() => {
      const hay = !!this.clienteId();
      untracked(() => (hay ? this.control().enable({ emitEvent: false }) : this.control().disable({ emitEvent: false })));
    });

    // Con la lista ya cargada para el cliente actual (o si cambia el abogado), el caso que ya no se ofrece se desliga.
    effect(() => {
      const visibles = this.lista();
      if (this.listaDe() !== this.clienteId() || this.cargando()) return;
      untracked(() => {
        const actual = this.control().value;
        if (actual && !visibles.some((c) => c.id === actual)) this.control().setValue('');
      });
    });
  }
}
