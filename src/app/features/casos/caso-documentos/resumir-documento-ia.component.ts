import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { IaService } from '../../../core/services/ia.service';
import { DocumentoResumen } from '../../../core/models/documento.model';
import { ResultadoResumen, TareaIa } from '../../../core/models/ia.model';
import { bloqueoDeGuardia, comoResumen, mensajeErrorIa, mensajeErrorTarea } from '../../../core/utils/ia-errores';

/** Botón «Resumir con IA (prueba)» y panel con el progreso y el resultado. Solo para documentos revisados. */
@Component({
  standalone: true,
  selector: 'app-resumir-documento-ia',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .ia-caja { margin-top: 0.75rem; display: flex; flex-direction: column; gap: 0.5rem; }
    .ia-panel { border: 1px solid var(--border-color, #d0d5dd); border-radius: 10px; padding: 0.75rem 1rem; }
    .ia-panel h4 { margin: 0.5rem 0 0.25rem; font-size: 0.9rem; }
    .ia-panel ul { margin: 0; padding-left: 1.2rem; }
    .ia-aviso { font-size: 0.8rem; font-style: italic; margin: 0 0 0.25rem; }
    .ia-estado { display: flex; align-items: center; gap: 0.5rem; }
  `],
  template: `
    @if (doc().estadoAnonimizacion === 'revisado') {
      <div class="ia-caja">
        <div>
          <button type="button" class="btn btn-secondary btn-sm" (click)="resumir()" [disabled]="trabajando()"
            [attr.aria-label]="'Resumir con IA (prueba): ' + doc().nombreArchivo">
            <i-lucide name="sparkles" [size]="15"></i-lucide>
            <span>Resumir con IA (prueba)</span>
          </button>
        </div>
        @if (trabajando()) {
          <div class="ia-estado text-muted" role="status" aria-live="polite">
            <div class="spinner spinner-sm spinner-gold"></div>
            <span>{{ estado() === 'en_cola' ? 'En cola…' : 'Procesando…' }}</span>
          </div>
        }
        @if (bloqueo(); as b) {
          <div class="alert alert-warning" role="alert">
            <i-lucide name="alert-triangle" [size]="16"></i-lucide>
            <span>{{ b }}</span>
            <button type="button" class="btn btn-secondary btn-sm" (click)="irARevision()">Ir a la revisión</button>
          </div>
        }
        @if (error(); as e) {
          <div class="alert alert-danger" role="alert">
            <i-lucide name="alert-circle" [size]="16"></i-lucide>
            <span>{{ e }}</span>
          </div>
        }
        @if (resumen(); as r) {
          <div class="ia-panel" aria-live="polite">
            <p class="ia-aviso text-muted">Borrador generado por IA (proveedor de prueba). Verifica antes de usarlo.</p>
            @for (a of advertencias(); track $index) {
              <div class="alert alert-warning" role="alert"><i-lucide name="alert-triangle" [size]="16"></i-lucide><span>{{ a }}</span></div>
            }
            <h4>Hechos</h4>
            <ul>@for (h of r.hechos; track $index) {<li>{{ h }}</li>}</ul>
            <h4>Partes</h4>
            <ul>@for (p of r.partes; track $index) {<li><strong>{{ p.rol }}:</strong> {{ p.nombre }}</li>}</ul>
            <h4>Pretensión</h4>
            <p>{{ r.pretension }}</p>
            <h4>Fechas clave</h4>
            <ul>@for (f of r.fechasClave; track $index) {<li><strong>{{ f.fecha }}:</strong> {{ f.descripcion }}</li>}</ul>
          </div>
        }
      </div>
    }
  `
})
export class ResumirDocumentoIaComponent {
  private ia = inject(IaService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  readonly casoId = input.required<string>();
  readonly doc = input.required<DocumentoResumen>();
  readonly desdeAdmision = input(false);

  readonly estado = signal<TareaIa['estado'] | null>(null);
  readonly resumen = signal<ResultadoResumen | null>(null);
  readonly bloqueo = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly advertencias = signal<string[]>([]);
  readonly trabajando = computed(() => this.estado() === 'en_cola' || this.estado() === 'procesando');

  private seguimiento: Subscription | null = null;

  resumir(): void {
    if (this.trabajando()) return;
    this.resumen.set(null);
    this.bloqueo.set(null);
    this.error.set(null);
    this.advertencias.set([]);
    this.estado.set('en_cola');
    this.ia.crearTarea(this.casoId(), 'resumen', [this.doc().id]).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (tarea) => this.seguir(tarea),
      error: (err: HttpErrorResponse) => {
        this.estado.set(null);
        const b = bloqueoDeGuardia(err);
        if (b) this.bloqueo.set(b.mensaje);
        else this.error.set(mensajeErrorIa(err));
      }
    });
  }

  private seguir(inicial: TareaIa): void {
    this.seguimiento?.unsubscribe();
    this.estado.set(inicial.estado);
    this.seguimiento = this.ia.seguirTarea(this.casoId(), inicial.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (t) => {
        this.estado.set(t.estado);
        if (t.estado === 'completada') {
          const r = comoResumen(t.resultado);
          this.advertencias.set(t.advertencias ?? []);
          if (r) this.resumen.set(r);
          else this.error.set(mensajeErrorTarea('salida_invalida'));
        } else if (t.estado === 'fallida') {
          this.error.set(mensajeErrorTarea(t.errorCodigo));
        }
      },
      error: (err: unknown) => {
        this.estado.set(null);
        this.error.set(err instanceof HttpErrorResponse
          ? mensajeErrorIa(err)
          : 'La tarea tarda demasiado. Revisa más tarde.');
      }
    });
  }

  irARevision(): void {
    this.router.navigate(
      ['/casos', this.casoId(), 'documentos', this.doc().id, 'anonimizacion'],
      this.desdeAdmision() ? { queryParams: { volver: 'admision' } } : {}
    );
  }
}
