import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AnalisisService } from '../../../core/services/analisis.service';
import { AnalisisVista, TIPO_DOCUMENTO, URGENCIA } from '../../../core/models/analisis.model';
import { mensajeErrorTarea } from '../../../core/utils/ia-errores';
import { AgenteUiService } from '../agente-ui.service';

const MAX_PLAZOS = 3;

/** Tarjeta del hilo con el análisis de un documento: resumen, urgencia y plazos destacados. El detalle va en un modal. */
@Component({
  standalone: true,
  selector: 'app-tarjeta-analisis',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './tarjeta.css',
  template: `
    <article class="ta-tarjeta" aria-label="Análisis de documento">
      <header class="ta-cabecera">
        <h4 class="ta-titulo"><i-lucide name="file-search" [size]="17"></i-lucide> Análisis: {{ tipo() }}</h4>
        @if (urgencia(); as u) { <span class="badge" [class]="u.clase">{{ u.etiqueta }}</span> }
      </header>
      @if (error(); as e) {
        <div class="alert alert-danger" role="alert"><i-lucide name="alert-circle" [size]="16"></i-lucide><span>{{ e }}</span></div>
      } @else if (!analisis()) {
        <div class="ta-estado" role="status"><div class="spinner spinner-sm spinner-gold"></div><span>Cargando análisis…</span></div>
      } @else if (analisis()?.estado === 'en_curso') {
        <div class="ta-estado" role="status" aria-live="polite"><div class="spinner spinner-sm spinner-gold"></div><span>Analizando el documento…</span></div>
      } @else if (analisis()?.resultado; as r) {
        @if (r.resumen) { <p class="ta-resumen">{{ r.resumen }}</p> }
        @if (plazos().length > 0) {
          <h5 class="ta-subtitulo">Plazos destacados</h5>
          <ul class="ta-plazos">
            @for (p of plazos(); track $index) { <li><strong>{{ p.plazo }}</strong><span>{{ p.descripcion }}</span></li> }
          </ul>
        }
        <div class="ta-acciones">
          <button type="button" class="btn btn-primary btn-sm" (click)="verCompleto()"><i-lucide name="eye" [size]="15"></i-lucide><span>Ver completo</span></button>
          @if (puedeResponder()) {
            <button type="button" class="btn btn-secondary btn-sm" (click)="redactarRespuesta()"><i-lucide name="pen-line" [size]="15"></i-lucide><span>Redactar la respuesta</span></button>
          }
        </div>
      }
    </article>
  `
})
export class TarjetaAnalisisComponent {
  private service = inject(AnalisisService);
  private ui = inject(AgenteUiService);
  private destroyRef = inject(DestroyRef);

  readonly casoId = input.required<string>();
  readonly analisisId = input.required<string>();
  readonly analisis = signal<AnalisisVista | null>(null);
  readonly error = signal<string | null>(null);

  readonly resultado = computed(() => this.analisis()?.resultado ?? null);
  readonly tipo = computed(() => {
    const t = this.resultado()?.tipoDocumento;
    return t ? TIPO_DOCUMENTO[t] : 'documento';
  });
  readonly urgencia = computed(() => {
    const u = this.analisis()?.urgencia ?? this.resultado()?.urgencia;
    return u ? URGENCIA[u] : null;
  });
  readonly plazos = computed(() => (this.resultado()?.plazos ?? []).slice(0, MAX_PLAZOS));
  readonly puedeResponder = computed(() => {
    const t = this.resultado()?.respuestaSugerida.tipoEscrito;
    return !!t && t !== 'ninguna' && !this.analisis()?.borradorId;
  });

  constructor() {
    toObservable(computed(() => ({ caso: this.casoId(), id: this.analisisId() }))).pipe(
      switchMap(({ caso, id }) => this.service.seguir(caso, id)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (a) => {
        this.analisis.set(a);
        if (a.estado === 'fallido') this.error.set(mensajeErrorTarea(a.errorCodigo));
      },
      error: (err: unknown) => this.error.set(err instanceof HttpErrorResponse && err.status === 404 ? 'El análisis ya no existe.' : 'No se pudo cargar el análisis.')
    });
  }

  verCompleto(): void {
    const a = this.analisis();
    if (a) this.ui.abrir({ tipo: 'analisis', casoId: this.casoId(), documentoId: a.documentoId, analisisId: a.id });
  }

  /** Lleva a la caja de mensaje la respuesta sugerida; el abogado la revisa y la lanza. */
  redactarRespuesta(): void {
    const s = this.resultado()?.respuestaSugerida;
    if (!s || s.tipoEscrito === 'ninguna') return;
    this.ui.pedir({ intencion: 'redactar', tipoEscrito: s.tipoEscrito, texto: s.puntosClave.join('\n') });
  }
}
