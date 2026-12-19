import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { RevisionesService, mensajeErrorRevision } from '../../../core/services/revisiones.service';
import { ORDEN_SEVERIDAD, RevisionVista, SEVERIDAD } from '../../../core/models/revision.model';
import { mensajeErrorTarea } from '../../../core/utils/ia-errores';
import { AgenteUiService } from '../agente-ui.service';

/** Tarjeta del hilo con una revisión crítica: veredicto y conteo de hallazgos por severidad. El detalle va en un modal. */
@Component({
  standalone: true,
  selector: 'app-tarjeta-revision',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './tarjeta.css',
  template: `
    <article class="ta-tarjeta" aria-label="Revisión crítica">
      <header class="ta-cabecera">
        <h4 class="ta-titulo"><i-lucide name="shield-check" [size]="17"></i-lucide> Revisión crítica</h4>
        @for (c of conteo(); track c.clave) { <span class="badge" [class]="c.clase">{{ c.total }} {{ c.etiqueta }}</span> }
      </header>
      @if (error(); as e) {
        <div class="alert alert-warning" role="alert"><i-lucide name="alert-triangle" [size]="16"></i-lucide><span>{{ e }}</span></div>
      } @else if (!revision() || revision()?.estado === 'en_curso') {
        <div class="ta-estado" role="status" aria-live="polite"><div class="spinner spinner-sm spinner-gold"></div><span>El catedrático, el abogado contrario y el juez están revisando…</span></div>
      } @else if (revision()?.resultado; as r) {
        @if (r.veredicto) { <p class="ta-resumen"><strong>Veredicto:</strong> {{ r.veredicto }}</p> }
        <div class="ta-acciones">
          <button type="button" class="btn btn-primary btn-sm" (click)="verHallazgos()"><i-lucide name="eye" [size]="15"></i-lucide><span>Ver hallazgos</span></button>
        </div>
      } @else {
        <p class="ta-resumen text-muted">No hay resultado disponible.</p>
      }
    </article>
  `
})
export class TarjetaRevisionComponent {
  private service = inject(RevisionesService);
  private ui = inject(AgenteUiService);
  private destroyRef = inject(DestroyRef);

  readonly casoId = input.required<string>();
  readonly revisionId = input.required<string>();
  readonly revision = signal<RevisionVista | null>(null);
  readonly error = signal<string | null>(null);

  readonly conteo = computed(() => {
    const c = this.revision()?.conteo;
    return c ? ORDEN_SEVERIDAD.map((clave) => ({ clave, etiqueta: SEVERIDAD[clave].etiqueta, clase: SEVERIDAD[clave].clase, total: c[clave] })).filter((x) => x.total > 0) : [];
  });

  constructor() {
    toObservable(computed(() => ({ caso: this.casoId(), id: this.revisionId() }))).pipe(
      switchMap(({ caso, id }) => this.service.seguir(caso, id)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (r) => {
        this.revision.set(r);
        if (r.estado === 'fallido') this.error.set(mensajeErrorTarea(r.errorCodigo));
      },
      error: (err: unknown) => this.error.set(err instanceof HttpErrorResponse ? mensajeErrorRevision(err) : 'La revisión tarda demasiado. Vuelve a abrirla más tarde.')
    });
  }

  verHallazgos(): void {
    const r = this.revision();
    if (r) this.ui.abrir({ tipo: 'revision', revision: r });
  }
}
