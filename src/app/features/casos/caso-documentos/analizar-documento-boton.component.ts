import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { CasoPanelService } from '../caso-panel/caso-panel.service';
import { AnalisisService } from '../../../core/services/analisis.service';
import { SwalService } from '../../../core/services/swal.service';
import { DocumentoResumen } from '../../../core/models/documento.model';
import { bloqueoDeGuardia } from '../../../core/utils/ia-errores';

/** Botón «Analizar y proponer respuesta» (Fase 8). Si el documento no está revisado, lleva a la revisión. */
@Component({
  standalone: true,
  selector: 'app-analizar-documento-boton',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analizar-documento-boton.component.html',
  styleUrl: './analizar-documento-boton.component.css'
})
export class AnalizarDocumentoBotonComponent {
  private router = inject(Router);
  private service = inject(AnalisisService);
  private panel = inject(CasoPanelService);
  private swal = inject(SwalService);
  private destroyRef = inject(DestroyRef);

  readonly casoId = input.required<string>();
  readonly doc = input.required<DocumentoResumen>();
  readonly desdeAdmision = input(false);

  readonly trabajando = signal(false);
  readonly bloqueo = signal<string | null>(null);

  pulsar(): void {
    if (this.trabajando()) return;
    if (this.doc().estadoAnonimizacion !== 'revisado') {
      this.irARevision();
      return;
    }
    this.trabajando.set(true);
    this.bloqueo.set(null);
    this.service.crear(this.casoId(), this.doc().id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (a) => {
        this.trabajando.set(false);
        this.panel.abrirAnalisis(this.casoId(), this.doc().id, a.id);
      },
      error: (err: HttpErrorResponse) => {
        this.trabajando.set(false);
        const b = bloqueoDeGuardia(err);
        if (b) {
          this.bloqueo.set(b.mensaje);
        } else {
          this.swal.error('No se pudo analizar', this.mensajeError(err));
        }
      }
    });
  }

  private mensajeError(err: HttpErrorResponse): string {
    const codigo = (err.error as { codigo?: unknown } | null)?.codigo;
    if (err.status === 413) return 'El documento es demasiado largo para analizarlo (texto_demasiado_largo).';
    if (err.status === 429) {
      return codigo === 'analisis_en_curso'
        ? 'Este documento ya se está analizando. Espera a que termine.'
        : 'Tienes demasiadas tareas de IA en curso. Espera a que terminen.';
    }
    if (err.status === 404) return 'El caso o el documento ya no existe.';
    return 'No se pudo iniciar el análisis. Inténtalo de nuevo.';
  }

  irARevision(): void {
    this.router.navigate(
      ['/casos', this.casoId(), 'documentos', this.doc().id, 'anonimizacion'],
      this.desdeAdmision() ? { queryParams: { volver: 'admision' } } : {}
    );
  }
}
