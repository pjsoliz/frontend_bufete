import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AnonimizacionService } from '../../../core/services/anonimizacion.service';
import { SwalService } from '../../../core/services/swal.service';
import { EstadoAnonimizacion } from '../../../core/models/anonimizacion.model';
import { DocumentoResumen } from '../../../core/models/documento.model';
import { mensajeErrorAnonimizacion } from '../../../core/utils/anonimizacion-errores';

export const ESTADO_ANON: Record<EstadoAnonimizacion, { etiqueta: string; clase: string }> = {
  sin_anonimizar: { etiqueta: 'Sin anonimizar', clase: 'badge-neutral' },
  borrador: { etiqueta: 'Anonimización: borrador', clase: 'badge-warning' },
  revisado: { etiqueta: 'Anonimización: revisada', clase: 'badge-success' }
};

/** Botón «Anonimizar» / «Revisar» de un documento: genera si hace falta y abre la pantalla de revisión. */
@Component({
  standalone: true,
  selector: 'app-anonimizar-documento-boton',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="btn btn-secondary btn-sm" (click)="anonimizar()"
      [disabled]="!puede() || trabajando()" [title]="ayuda()"
      [attr.aria-label]="ayuda() + ': ' + doc().nombreArchivo">
      <i-lucide name="shield-check" [size]="15"></i-lucide>
      <span>{{ sinAnonimizar() ? 'Anonimizar' : 'Revisar' }}</span>
    </button>
  `
})
export class AnonimizarDocumentoBotonComponent {
  private router = inject(Router);
  private service = inject(AnonimizacionService);
  private swal = inject(SwalService);
  private destroyRef = inject(DestroyRef);

  readonly casoId = input.required<string>();
  readonly doc = input.required<DocumentoResumen>();
  /** True si el «caso» es una admisión: la revisión debe volver al asistente. */
  readonly desdeAdmision = input(false);
  readonly documentoInexistente = output<void>();

  readonly trabajando = signal(false);
  readonly puede = computed(() => this.doc().estadoTexto === 'extraido');
  readonly sinAnonimizar = computed(() => this.doc().estadoAnonimizacion === 'sin_anonimizar');
  readonly ayuda = computed(() => {
    if (!this.puede()) return 'Este documento no tiene texto extraído, así que no se puede anonimizar.';
    return this.sinAnonimizar() ? 'Anonimizar y revisar' : 'Revisar la anonimización';
  });

  anonimizar(): void {
    if (!this.puede() || this.trabajando()) return;
    if (!this.sinAnonimizar()) {
      this.abrir();
      return;
    }
    this.trabajando.set(true);
    this.service.generar(this.casoId(), this.doc().id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.trabajando.set(false);
        this.abrir();
      },
      error: (err: HttpErrorResponse) => {
        this.trabajando.set(false);
        this.swal.error('No se pudo anonimizar', mensajeErrorAnonimizacion(err));
        if (err.status === 404) this.documentoInexistente.emit();
      }
    });
  }

  private abrir(): void {
    this.router.navigate(
      ['/casos', this.casoId(), 'documentos', this.doc().id, 'anonimizacion'],
      this.desdeAdmision() ? { queryParams: { volver: 'admision' } } : {}
    );
  }
}
