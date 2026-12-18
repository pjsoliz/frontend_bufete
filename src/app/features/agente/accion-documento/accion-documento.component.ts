import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideAngularModule } from 'lucide-angular';
import { AnalisisService } from '../../../core/services/analisis.service';
import { TipoVinculo } from '../../../core/models/agente.model';
import { DocumentoResumen } from '../../../core/models/documento.model';
import { bloqueoDeGuardia } from '../../../core/utils/ia-errores';
import { AnalisisDocumentoComponent } from '../../casos/analisis-documento/analisis-documento.component';
import { BorradorDetalleComponent } from '../../casos/borrador-detalle/borrador-detalle.component';
import { AnonimizacionRevisionComponent } from '../../casos/anonimizacion-revision/anonimizacion-revision.component';
import { SelectorCasoComponent } from '../compartido/selector-caso.component';
import { SubidaDocumentosComponent } from '../compartido/subida-documentos.component';

/** Panel «Analizar o responder un documento»: elige caso y documento, y lanza el análisis (Fase 8). */
@Component({
  standalone: true,
  selector: 'app-accion-documento',
  imports: [LucideAngularModule, SelectorCasoComponent, SubidaDocumentosComponent, AnalisisDocumentoComponent, BorradorDetalleComponent, AnonimizacionRevisionComponent],
  templateUrl: './accion-documento.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AccionDocumentoComponent implements OnInit {
  private analisis = inject(AnalisisService);
  private destroyRef = inject(DestroyRef);

  readonly casoInicial = input('');
  readonly vinculo = output<{ tipo: TipoVinculo; id: string }>();
  readonly cerrar = output<void>();

  readonly casoId = signal('');
  readonly documentos = signal<DocumentoResumen[]>([]);
  readonly elegido = signal<string | null>(null);
  readonly recarga = signal(0);
  readonly revisando = signal<string | null>(null);
  readonly analisisId = signal<string | null>(null);
  readonly borradorId = signal<string | null>(null);
  readonly trabajando = signal(false);
  readonly error = signal<string | null>(null);

  readonly documento = computed(() => this.documentos().find((d) => d.id === this.elegido()) ?? null);
  readonly listoParaAnalizar = computed(() => this.documento()?.estadoAnonimizacion === 'revisado');

  ngOnInit(): void {
    this.casoId.set(this.casoInicial());
  }

  analizar(proponerRespuesta: boolean): void {
    const doc = this.documento();
    if (!doc || this.trabajando() || !this.listoParaAnalizar()) return;
    this.trabajando.set(true);
    this.error.set(null);
    this.analisis.crear(this.casoId(), doc.id, proponerRespuesta).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (a) => {
        this.trabajando.set(false);
        this.vinculo.emit({ tipo: 'analisis', id: a.id });
        this.analisisId.set(a.id);
      },
      error: (err: HttpErrorResponse) => {
        this.trabajando.set(false);
        this.error.set(this.mensaje(err));
      }
    });
  }

  private mensaje(err: HttpErrorResponse): string {
    const guardia = bloqueoDeGuardia(err);
    if (guardia) return guardia.mensaje;
    const codigo = (err.error as { codigo?: string } | null)?.codigo;
    if (err.status === 413) return 'El documento es demasiado largo para analizarlo.';
    if (err.status === 429) return codigo === 'analisis_en_curso' ? 'Este documento ya se está analizando.' : 'Tienes demasiadas tareas de IA en curso. Espera a que terminen.';
    if (err.status === 404) return 'El caso o el documento ya no existe.';
    return 'No se pudo iniciar el análisis. Inténtalo de nuevo.';
  }

  alVolverDeRevision(): void {
    this.revisando.set(null);
    this.recarga.update((v) => v + 1);
  }
}
