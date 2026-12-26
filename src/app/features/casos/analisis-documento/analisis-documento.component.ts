import { AvisoIaComponent } from '../../../shared/aviso-ia/aviso-ia.component';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Subscription, of, switchMap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AnalisisService } from '../../../core/services/analisis.service';
import { AnalisisResumen, AnalisisVista, PASO_FLUJO_ETIQUETA, TIPO_DOCUMENTO, URGENCIA, mensajeRespuestaCodigo } from '../../../core/models/analisis.model';
import { PasoFlujo } from '../../../core/models/redaccion.model';
import { mensajeErrorTarea } from '../../../core/utils/ia-errores';
import { fechaParaMostrar } from '../../../core/utils/fechas';
import { AnalisisHallazgosComponent } from './analisis-hallazgos.component';
import { AnalisisPerspectivasComponent } from './analisis-perspectivas.component';
import { AnalisisRespuestaComponent } from './analisis-respuesta.component';

const PASOS: ReadonlyArray<{ clave: 'analisis' | PasoFlujo; etiqueta: string }> = [
  { clave: 'analisis', etiqueta: 'Analizando documento' },
  { clave: 'redactor', etiqueta: PASO_FLUJO_ETIQUETA.redactor },
  { clave: 'contraparte', etiqueta: PASO_FLUJO_ETIQUETA.contraparte },
  { clave: 'juez', etiqueta: PASO_FLUJO_ETIQUETA.juez }
];

/** Pantalla del análisis de un documento recibido (Fase 8). */
@Component({
  standalone: true,
  selector: 'app-analisis-documento',
  imports: [AvisoIaComponent, LucideAngularModule, AnalisisHallazgosComponent, AnalisisPerspectivasComponent, AnalisisRespuestaComponent],
  templateUrl: './analisis-documento.component.html',
  styleUrl: './analisis-documento.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AnalisisDocumentoComponent {
  private router = inject(Router);
  private service = inject(AnalisisService);
  private destroyRef = inject(DestroyRef);

  /** Enlazados desde la ruta (`withComponentInputBinding`) o pasados por el panel lateral. */
  readonly casoId = input('');
  readonly documentoId = input('');
  readonly analisisId = input<string | undefined>(undefined);
  /** En el panel lateral no se navega: «volver» y «ver borrador» se emiten. */
  readonly enPanel = input(false);
  /** Documento de una admisión (sin caso): no hay respuesta propuesta que mostrar. */
  readonly esAdmision = input(false);
  readonly cerrar = output<void>();
  readonly abrirBorrador = output<string>();
  private readonly elegido = signal<string | null>(null);
  readonly historial = signal<AnalisisResumen[]>([]);
  readonly analisis = signal<AnalisisVista | null>(null);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  private seguimiento: Subscription | null = null;

  readonly enCurso = computed(() => this.analisis()?.estado === 'en_curso');
  readonly flujo = computed(() => this.analisis()?.progreso.flujo ?? null);
  readonly resultado = computed(() => this.analisis()?.resultado ?? null);
  readonly urgencia = computed(() => {
    const u = this.analisis()?.urgencia ?? this.resultado()?.urgencia;
    return u ? URGENCIA[u] : null;
  });
  readonly tipoDocumento = computed(() => {
    const t = this.resultado()?.tipoDocumento;
    return t ? TIPO_DOCUMENTO[t] : 'Documento';
  });
  readonly pasos = computed(() => (this.analisis()?.proponerRespuesta === false ? PASOS.slice(0, 1) : PASOS));
  readonly respondiendo = computed(() => this.analisis()?.progreso.etapa === 'respondiendo');
  readonly indicePaso = computed(() => {
    if (!this.respondiendo()) return 0;
    const i = PASOS.findIndex((p) => p.clave === this.flujo()?.pasoActual);
    return i > 0 ? i : 1;
  });
  readonly vuelta = computed(() => (this.flujo()?.vuelta ?? 0) + 1);
  readonly totalVueltas = computed(() => (this.flujo()?.maxVueltas ?? 0) + 1);
  readonly mensajeFallo = computed(() => mensajeErrorTarea(this.analisis()?.errorCodigo ?? null));
  readonly hayRespuesta = computed(() => {
    const a = this.analisis();
    const t = a?.resultado?.respuestaSugerida.tipoEscrito;
    return !this.esAdmision() && !!a && ((!!t && t !== 'ninguna') || mensajeRespuestaCodigo(a.respuestaCodigo) !== null || !!a.borradorId);
  });

  constructor() {
    toObservable(computed(() => ({ caso: this.casoId(), doc: this.documentoId(), pedido: this.elegido() ?? this.analisisId() ?? null }))).pipe(
      switchMap(({ caso, doc, pedido }) => {
        this.cargando.set(true);
        this.error.set(null);
        this.seguimiento?.unsubscribe();
        if (!caso || !doc) return of({ pedido: null, lista: null });
        return pedido ? of({ pedido, lista: null }) : this.service.listarDelDocumento(caso, doc).pipe(
          switchMap((lista) => of({ pedido: null, lista }))
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: ({ pedido, lista }) => {
        if (lista) {
          const ordenada = [...lista].sort((a, b) => fechaParaMostrar(b.createdAt).getTime() - fechaParaMostrar(a.createdAt).getTime());
          this.historial.set(ordenada);
          if (ordenada.length === 0) {
            this.analisis.set(null);
            this.cargando.set(false);
            return;
          }
          this.seguir(ordenada[0].id);
        } else if (pedido) {
          this.seguir(pedido);
          this.cargarHistorial();
        }
      },
      error: (err: HttpErrorResponse) => this.fallar(err)
    });
  }

  private cargarHistorial(): void {
    this.service.listarDelDocumento(this.casoId(), this.documentoId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (l) => this.historial.set([...l].sort((a, b) => fechaParaMostrar(b.createdAt).getTime() - fechaParaMostrar(a.createdAt).getTime())),
      error: () => this.historial.set([])
    });
  }

  private seguir(id: string): void {
    this.seguimiento?.unsubscribe();
    this.analisis.set(null);
    this.seguimiento = this.service.seguir(this.casoId(), id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (a) => {
        this.analisis.set(a);
        this.cargando.set(false);
      },
      error: (err: unknown) => this.fallar(err)
    });
  }

  private fallar(err: unknown): void {
    this.cargando.set(false);
    if (err instanceof HttpErrorResponse) {
      this.error.set(err.status === 404 ? 'El análisis o el documento ya no existe.' : 'No se pudo cargar el análisis.');
    } else {
      this.error.set('El análisis tarda demasiado. Vuelve a abrirlo más tarde.');
    }
  }

  elegir(evento: Event): void {
    const id = (evento.target as HTMLSelectElement).value;
    if (!id) return;
    if (this.enPanel()) this.elegido.set(id);
    else this.router.navigate([], { queryParams: { analisisId: id } });
  }

  estadoPaso(i: number): 'hecho' | 'activo' | 'pendiente' {
    const a = this.analisis();
    if (a?.estado === 'completado') return 'hecho';
    if (a?.estado === 'fallido') return i < this.indicePaso() ? 'hecho' : 'pendiente';
    const actual = this.indicePaso();
    if (i < actual) return 'hecho';
    return i === actual ? 'activo' : 'pendiente';
  }

  pasoEtiqueta(paso: PasoFlujo): string {
    return PASO_FLUJO_ETIQUETA[paso];
  }

  fecha(valor: string): string {
    return fechaParaMostrar(valor).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  etiquetaHistorial(h: AnalisisResumen): string {
    const estado = h.estado === 'completado' ? 'completado' : h.estado === 'fallido' ? 'fallido' : 'en curso';
    return `${this.fecha(h.createdAt)} · ${estado}${h.urgencia ? ' · urgencia ' + h.urgencia : ''}`;
  }

  volver(): void {
    if (this.enPanel()) this.cerrar.emit();
    else this.router.navigate(['/casos', this.casoId()]);
  }

  verBorrador(id: string): void {
    if (this.enPanel()) this.abrirBorrador.emit(id);
    else this.router.navigate(['/casos', this.casoId(), 'borradores', id]);
  }
}
