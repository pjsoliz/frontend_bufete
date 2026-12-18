import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { IaService } from '../../../../core/services/ia.service';
import { DocumentoResumen } from '../../../../core/models/documento.model';
import { TareaIa } from '../../../../core/models/ia.model';
import { BloqueoGuardia, bloqueoDeGuardia, mensajeErrorTarea } from '../../../../core/utils/ia-errores';
import { mensajeErrorAdmision } from '../../../../core/utils/admision-errores';

/** Paso 3: lanza la tarea `admision`, muestra el progreso y los bloqueos de la guardia. */
@Component({
  standalone: true,
  selector: 'app-admision-paso-analisis',
  imports: [LucideAngularModule],
  styleUrls: ['../admision.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card">
      <div class="panel-cuerpo">
        <h2 class="card-title">Analizar con IA</h2>
        <p class="text-muted">Se analizan solo los textos anonimizados y revisados.</p>

        @if (!todosRevisados()) {
          <div class="alert alert-warning" role="note">
            <i-lucide name="alert-triangle" [size]="16"></i-lucide>
            <span>
              {{ documentos().length === 0 ? 'Sube al menos un documento.' : 'Todos los documentos deben estar revisados (paso 2).' }}
            </span>
          </div>
        }

        <div class="fila-acciones">
          <button type="button" class="btn btn-primary" (click)="analizar()" [disabled]="!todosRevisados() || trabajando()">
            <i-lucide name="sparkles" [size]="16"></i-lucide>
            <span>Analizar con IA</span>
          </button>
        </div>

        @if (trabajando()) {
          <div class="fila-acciones text-muted" role="status" aria-live="polite">
            <div class="spinner spinner-sm spinner-gold"></div>
            <span>{{ estado() === 'en_cola' ? 'En cola…' : 'Analizando…' }}</span>
          </div>
        }
        @if (bloqueo(); as b) {
          <div class="alert alert-warning" role="alert">
            <i-lucide name="alert-triangle" [size]="16"></i-lucide>
            <span>{{ b.mensaje }}</span>
            <button type="button" class="btn btn-secondary btn-sm" (click)="irARevision(b.documentoId)">Ir a la revisión</button>
          </div>
        }
        @if (error(); as e) {
          <div class="alert alert-danger" role="alert">
            <i-lucide name="alert-circle" [size]="16"></i-lucide>
            <span>{{ e }}</span>
          </div>
        }
        @for (a of advertencias(); track $index) {
          <div class="alert alert-warning" role="alert"><i-lucide name="alert-triangle" [size]="16"></i-lucide><span>{{ a }}</span></div>
        }
        @if (listo()) {
          <div class="alert alert-success" role="status">
            <i-lucide name="check-circle" [size]="16"></i-lucide>
            <span>Análisis completado.</span>
            <button type="button" class="btn btn-primary btn-sm" (click)="verPropuesta.emit()">Ver propuesta</button>
          </div>
        }
      </div>
    </div>
  `
})
export class PasoAnalisisComponent implements OnInit {
  private ia = inject(IaService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  readonly admisionId = input.required<string>();
  readonly documentos = input.required<DocumentoResumen[]>();
  /** True si ya hay una tarea `admision` completada en el servidor. */
  readonly yaAnalizada = input(false);
  /** Última tarea de la admisión: si sigue en curso al entrar, se reanuda su seguimiento. */
  readonly ultimaTarea = input<Pick<TareaIa, 'id' | 'estado'> | null>(null);
  /** En el panel lateral «ir a la revisión» se emite en vez de navegar. */
  readonly enPanel = input(false);
  readonly revisar = output<string>();
  readonly verPropuesta = output<void>();
  readonly terminado = output<void>();

  readonly estado = signal<TareaIa['estado'] | null>(null);
  readonly bloqueo = signal<BloqueoGuardia | null>(null);
  readonly error = signal<string | null>(null);
  readonly advertencias = signal<string[]>([]);
  readonly completadaAhora = signal(false);

  readonly trabajando = computed(() => this.estado() === 'en_cola' || this.estado() === 'procesando');
  readonly listo = computed(() => this.completadaAhora() || (this.yaAnalizada() && !this.trabajando() && !this.error()));
  readonly todosRevisados = computed(() => {
    const docs = this.documentos();
    return docs.length > 0 && docs.every((d) => d.estadoAnonimizacion === 'revisado');
  });

  private seguimiento: Subscription | null = null;

  ngOnInit(): void {
    const t = this.ultimaTarea();
    if (t && (t.estado === 'en_cola' || t.estado === 'procesando')) {
      this.error.set(null);
      this.seguir(t);
    }
  }

  analizar(): void {
    if (!this.todosRevisados() || this.trabajando()) return;
    this.bloqueo.set(null);
    this.error.set(null);
    this.advertencias.set([]);
    this.completadaAhora.set(false);
    this.estado.set('en_cola');
    const ids = this.documentos().map((d) => d.id);
    this.ia.crearTarea(this.admisionId(), 'admision', ids).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (tarea) => this.seguir(tarea),
      error: (err: HttpErrorResponse) => {
        this.estado.set(null);
        const b = bloqueoDeGuardia(err);
        if (b) this.bloqueo.set(b);
        else this.error.set(mensajeErrorAdmision(err));
      }
    });
  }

  private seguir(inicial: Pick<TareaIa, 'id' | 'estado'>): void {
    this.seguimiento?.unsubscribe();
    this.estado.set(inicial.estado);
    this.seguimiento = this.ia.seguirTarea(this.admisionId(), inicial.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (t) => {
        this.estado.set(t.estado);
        if (t.estado === 'completada') {
          this.advertencias.set(t.advertencias ?? []);
          this.completadaAhora.set(true);
          this.terminado.emit();
        } else if (t.estado === 'fallida') {
          this.error.set(mensajeErrorTarea(t.errorCodigo));
        }
      },
      error: (err: unknown) => {
        this.estado.set(null);
        this.error.set(err instanceof HttpErrorResponse
          ? mensajeErrorAdmision(err)
          : 'La tarea tarda demasiado. Revisa más tarde.');
      }
    });
  }

  irARevision(documentoId: string | null): void {
    const doc = documentoId ?? this.documentos()[0]?.id;
    if (!doc) return;
    if (this.enPanel()) {
      this.revisar.emit(doc);
      return;
    }
    this.router.navigate(
      ['/casos', this.admisionId(), 'documentos', doc, 'anonimizacion'],
      { queryParams: { volver: 'admision' } }
    );
  }
}
