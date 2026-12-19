import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, map, of, switchMap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { RedaccionService } from '../../../core/services/redaccion.service';
import { SwalService } from '../../../core/services/swal.service';
import { PASO_FLUJO_ETIQUETA } from '../../../core/models/analisis.model';
import { BorradorDetalle, ESCRITOS_JUDICIALES, FlujoRedaccion, etiquetaEscrito } from '../../../core/models/redaccion.model';
import { descargarBlob } from '../../../core/utils/descargar';
import { mensajeErrorTarea } from '../../../core/utils/ia-errores';
import { ESTADO_BORRADOR, RIESGO, mensajeDelServidor } from '../../../core/utils/redaccion';
import { AgenteUiService } from '../agente-ui.service';

interface Seguimiento {
  flujo: FlujoRedaccion | null;
  borradorId: string | null;
}

/** Tarjeta del hilo con un borrador: tipo, versión y riesgo, con «Abrir» y «Descargar Word». Sigue el flujo si aún se redacta. */
@Component({
  standalone: true,
  selector: 'app-tarjeta-borrador',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './tarjeta.css',
  template: `
    <article class="ta-tarjeta" aria-label="Borrador">
      <header class="ta-cabecera">
        <h4 class="ta-titulo"><i-lucide name="pen-line" [size]="17"></i-lucide> {{ titulo() }}</h4>
        @if (borrador(); as b) {
          <span class="badge badge-secondary">Versión {{ b.version }}</span>
          <span class="badge" [class]="estados[b.estado].clase">{{ estados[b.estado].etiqueta }}</span>
          @if (riesgo(); as r) { <span class="badge" [class]="r.clase">{{ r.etiqueta }}</span> }
        }
      </header>
      @if (error(); as e) {
        <div class="alert alert-danger" role="alert"><i-lucide name="alert-circle" [size]="16"></i-lucide><span>{{ e }}</span></div>
      } @else if (!borrador()) {
        <div class="ta-estado" role="status" aria-live="polite"><div class="spinner spinner-sm spinner-gold"></div><span>{{ progreso() }}</span></div>
      } @else {
        <p class="ta-vacia"><i-lucide name="info" [size]="14"></i-lucide> Borrador generado por IA: revísalo íntegramente antes de usarlo.</p>
        <div class="ta-acciones">
          <button type="button" class="btn btn-primary btn-sm" (click)="abrir()"><i-lucide name="eye" [size]="15"></i-lucide><span>Abrir</span></button>
          <button type="button" class="btn btn-secondary btn-sm" (click)="descargar()" [disabled]="descargando()"><i-lucide name="download" [size]="15"></i-lucide><span>Descargar Word</span></button>
        </div>
      }
    </article>
  `
})
export class TarjetaBorradorComponent {
  private redaccion = inject(RedaccionService);
  private swal = inject(SwalService);
  private ui = inject(AgenteUiService);
  private destroyRef = inject(DestroyRef);

  readonly casoId = input.required<string>();
  /** Se informa uno de los dos: el flujo (aún puede estar redactándose) o el borrador ya hecho. */
  readonly flujoId = input<string | null>(null);
  readonly borradorId = input<string | null>(null);
  readonly estados = ESTADO_BORRADOR;
  readonly flujo = signal<FlujoRedaccion | null>(null);
  readonly borrador = signal<BorradorDetalle | null>(null);
  readonly error = signal<string | null>(null);
  readonly descargando = signal(false);

  readonly titulo = computed(() => {
    const b = this.borrador();
    return b ? b.contenido?.titulo || etiquetaEscrito(b.tipoEscrito) : etiquetaEscrito(this.flujo()?.tipoEscrito ?? 'otro');
  });
  readonly riesgo = computed(() => {
    const r = this.borrador()?.evaluacionJuez?.riesgo ?? this.borrador()?.riesgo;
    return r ? RIESGO[r] : null;
  });
  readonly progreso = computed(() => {
    const f = this.flujo();
    return f ? `${PASO_FLUJO_ETIQUETA[f.pasoActual]} (vuelta ${f.vuelta + 1} de ${f.maxVueltas + 1})…` : 'Preparando el borrador…';
  });

  constructor() {
    toObservable(computed(() => ({ caso: this.casoId(), flujo: this.flujoId(), borrador: this.borradorId() }))).pipe(
      switchMap(({ caso, flujo, borrador }): Observable<Seguimiento> => (flujo
        ? this.redaccion.seguirFlujo(caso, flujo).pipe(map((f) => ({ flujo: f, borradorId: f.borradorId })))
        : of({ flujo: null, borradorId: borrador }))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (s) => {
        this.flujo.set(s.flujo);
        if (s.flujo?.estado === 'fallido') this.error.set(mensajeErrorTarea(s.flujo.errorCodigo));
        else if (s.flujo?.estado !== 'en_curso' && s.borradorId) this.cargarBorrador(s.borradorId);
      },
      error: (err: unknown) => this.error.set(err instanceof HttpErrorResponse && err.status === 404 ? 'El borrador ya no existe.' : 'El borrador tarda demasiado. Ábrelo más tarde desde el caso.')
    });
  }

  private cargarBorrador(id: string): void {
    this.redaccion.obtenerBorrador(this.casoId(), id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (b) => this.borrador.set(b),
      error: () => this.error.set('No se pudo cargar el borrador.')
    });
  }

  abrir(): void {
    const b = this.borrador();
    if (b) this.ui.abrir({ tipo: 'borrador', casoId: this.casoId(), borradorId: b.id });
  }

  /** Los escritos para juzgado salen en formato forense; los documentos de trabajo, en formato simple. */
  descargar(): void {
    const b = this.borrador();
    if (!b || this.descargando()) return;
    const forense = ESCRITOS_JUDICIALES.includes(b.tipoEscrito);
    this.descargando.set(true);
    this.redaccion.descargarDocx(this.casoId(), b.id, forense ? 'forense' : undefined).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (blob) => {
        this.descargando.set(false);
        descargarBlob(blob, `${forense ? 'escrito-juzgado' : 'borrador'}-v${b.version}.docx`);
      },
      error: (err: HttpErrorResponse) => {
        this.descargando.set(false);
        this.swal.error('No se pudo descargar', mensajeDelServidor(err, 'Inténtalo de nuevo.'));
      }
    });
  }
}
