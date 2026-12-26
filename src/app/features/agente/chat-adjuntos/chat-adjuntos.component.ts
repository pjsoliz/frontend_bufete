import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, switchMap, take, timer } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AnonimizacionService } from '../../../core/services/anonimizacion.service';
import { DocumentosService } from '../../../core/services/documentos.service';
import { DocumentoResumen } from '../../../core/models/documento.model';
import { MAX_SONDEOS, SONDEO_DOCUMENTOS_MS, anonimizando, procesando } from '../../../core/utils/documento-anonimizacion';
import { AgenteUiService } from '../agente-ui.service';

const MAX_BYTES = 15 * 1024 * 1024;
const EXTENSIONES = ['pdf', 'docx', 'txt'];

type EstadoChip = { etiqueta: string; clase: string };

/**
 * Botón de clip de la caja de mensaje: sube documentos al caso (o a la admisión) y los muestra como chips con
 * su estado de anonimización («Anonimizando…», «Listo», «Revisar»). También permite elegir documentos ya subidos.
 */
@Component({
  standalone: true,
  selector: 'app-chat-adjuntos',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './chat-adjuntos.component.css',
  template: `
    <div class="ca-barra">
      <button type="button" class="chip" (click)="abierto.set(!abierto())" [disabled]="!habilitado()" [attr.title]="habilitado() ? 'Adjuntar documento' : motivo()"
        [attr.aria-expanded]="abierto()" aria-haspopup="true" aria-label="Adjuntar documento">
        <i-lucide name="paperclip" [size]="15"></i-lucide><span>Adjuntar</span>
      </button>
      @for (d of seleccionados(); track d.id) {
        <span class="chip ca-doc" [class]="estado(d).clase">
          <i-lucide name="file-text" [size]="14"></i-lucide>
          <span class="ca-nombre" [attr.title]="d.nombreArchivo">{{ d.nombreArchivo }}</span>
          @if (estado(d).etiqueta === 'Revisar') {
            <button type="button" class="ca-accion" (click)="revisar(d)" [disabled]="ocupado()">Revisar</button>
          } @else {
            <strong class="ca-estado">{{ estado(d).etiqueta }}</strong>
          }
          <button type="button" class="ca-quitar" (click)="quitar(d.id)" [attr.aria-label]="'Quitar ' + d.nombreArchivo"><i-lucide name="x" [size]="13"></i-lucide></button>
        </span>
      }
    </div>
    @if (subiendo()) { <small class="ag-muted" role="status">Subiendo… {{ progreso() }}%</small> }
    @if (mensaje(); as m) { <small class="ag-peligro" role="alert">{{ m }}</small> }
    @if (abierto() && habilitado()) {
      <div class="ca-menu" role="menu" aria-label="Documentos">
        <label class="btn btn-secondary btn-sm ca-subir" [class.disabled]="subiendo()">
          <i-lucide name="upload" [size]="14"></i-lucide><span>Subir un archivo (PDF, Word o TXT, máx. 15 MB)</span>
          <input type="file" class="ag-oculto" accept=".pdf,.docx,.txt" [disabled]="subiendo()" (change)="alElegir($event)" />
        </label>
        @if (documentos().length > 0) {
          <p class="ag-muted">O elige uno que ya está aquí:</p>
          <ul class="ag-lista">
            @for (d of documentos(); track d.id) {
              <li>
                <button type="button" class="ca-fila" role="menuitemcheckbox" [attr.aria-checked]="elegidos().includes(d.id)" (click)="alternar(d.id)">
                  <i-lucide [name]="elegidos().includes(d.id) ? 'check-circle' : 'file-text'" [size]="15"></i-lucide>
                  <span class="ca-nombre">{{ d.nombreArchivo }}</span>
                  <span class="badge" [class]="insignia(d)">{{ estado(d).etiqueta }}</span>
                </button>
              </li>
            }
          </ul>
        } @else if (!cargando()) {
          <p class="ag-muted">Aún no hay documentos aquí.</p>
        }
      </div>
    }
  `
})
export class ChatAdjuntosComponent {
  private documentosService = inject(DocumentosService);
  private anonService = inject(AnonimizacionService);
  private ui = inject(AgenteUiService);
  private destroyRef = inject(DestroyRef);

  /** Caso (o admisión) al que se suben y de donde se leen los documentos. Vacío = sin destino. */
  readonly ambito = input('');
  readonly habilitado = input(true);
  readonly motivo = input('');
  /** Cuántos documentos se pueden dejar adjuntos a la vez. */
  readonly max = input(3);
  readonly esAdmision = input(false);
  readonly seleccionCambio = output<DocumentoResumen[]>();
  readonly documentosCambio = output<DocumentoResumen[]>();

  readonly abierto = signal(false);
  readonly documentos = signal<DocumentoResumen[]>([]);
  readonly elegidos = signal<string[]>([]);
  readonly cargando = signal(false);
  readonly subiendo = signal(false);
  readonly ocupado = signal(false);
  readonly progreso = signal(0);
  readonly mensaje = signal<string | null>(null);
  private readonly version = signal(0);
  readonly seleccionados = computed(() => this.elegidos().map((id) => this.documentos().find((d) => d.id === id)).filter((d): d is DocumentoResumen => !!d));
  private readonly pendiente = computed(() => this.documentos().some(procesando));

  constructor() {
    toObservable(computed(() => ({ id: this.ambito(), v: this.version(), r: this.ui.refrescoDocumentos() }))).pipe(
      switchMap(({ id }) => {
        if (!id) {
          this.documentos.set([]);
          return EMPTY;
        }
        this.cargando.set(true);
        return this.documentosService.listar(id).pipe(catchError(() => {
          this.cargando.set(false);
          this.mensaje.set('No se pudieron cargar los documentos.');
          return EMPTY;
        }));
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((d) => this.aplicar(d));
    toObservable(this.pendiente).pipe(
      switchMap((p) => (p ? timer(SONDEO_DOCUMENTOS_MS, SONDEO_DOCUMENTOS_MS).pipe(take(MAX_SONDEOS)) : EMPTY)),
      switchMap(() => this.documentosService.listar(this.ambito()).pipe(catchError(() => EMPTY))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((d) => this.aplicar(d));
    // Al cambiar de caso se vacía la selección.
    toObservable(this.ambito).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.elegidos.set([]));
    effect(() => this.seleccionCambio.emit(this.seleccionados()));
  }

  /** Vacía la selección (los documentos siguen en el caso). */
  limpiar(): void {
    this.elegidos.set([]);
  }

  /** Quita el documento de la selección (no lo borra del caso). */
  quitar(id: string): void {
    this.elegidos.update((l) => l.filter((x) => x !== id));
  }

  alternar(id: string): void {
    if (this.elegidos().includes(id)) return this.quitar(id);
    this.agregar(id);
    this.abierto.set(false);
  }

  private agregar(id: string): void {
    this.elegidos.update((l) => [...l, id].slice(-this.max()));
  }

  private aplicar(docs: DocumentoResumen[]): void {
    this.documentos.set(docs);
    this.cargando.set(false);
    this.elegidos.update((l) => l.filter((id) => docs.some((d) => d.id === id)));
    this.documentosCambio.emit(docs);
  }

  estado(d: DocumentoResumen): EstadoChip {
    if (d.estadoTexto === 'pendiente' || anonimizando(d)) return { etiqueta: 'Anonimizando…', clase: '' };
    if (d.estadoTexto !== 'extraido') return { etiqueta: 'Sin texto legible', clase: 'chip-error' };
    if (d.estadoAnonimizacion === 'revisado') return { etiqueta: 'Listo', clase: 'chip-ok' };
    return { etiqueta: 'Revisar', clase: 'chip-aviso' };
  }

  insignia(d: DocumentoResumen): string {
    const e = this.estado(d).etiqueta;
    return e === 'Listo' ? 'badge-success' : e === 'Revisar' ? 'badge-warning' : e === 'Anonimizando…' ? 'badge-neutral' : 'badge-danger';
  }

  /** Genera la anonimización si falta y abre la revisión (solo puntos dudosos en rojo). */
  revisar(d: DocumentoResumen): void {
    const abrir = (): void => this.ui.abrir({ tipo: 'anonimizacion', casoId: this.ambito(), documentoId: d.id, ...(this.esAdmision() ? { volver: 'admision' as const } : {}) });
    if (d.estadoAnonimizacion !== 'sin_anonimizar') return abrir();
    this.ocupado.set(true);
    this.anonService.generar(this.ambito(), d.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.ocupado.set(false);
        abrir();
      },
      error: () => {
        this.ocupado.set(false);
        this.mensaje.set('No se pudo anonimizar el documento. Inténtalo de nuevo.');
      }
    });
  }

  alElegir(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = '';
    if (!archivo || !this.ambito()) return;
    const extension = archivo.name.split('.').pop()?.toLowerCase() ?? '';
    if (!EXTENSIONES.includes(extension)) return this.mensaje.set('Tipo de archivo no permitido. Usa PDF, DOCX o TXT.');
    if (archivo.size === 0 || archivo.size > MAX_BYTES) return this.mensaje.set('El archivo está vacío o supera los 15 MB.');
    this.mensaje.set(null);
    this.subiendo.set(true);
    this.progreso.set(0);
    this.documentosService.subir(this.ambito(), archivo, 'otro').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (e) => {
        if (e.type === HttpEventType.UploadProgress && e.total) this.progreso.set(Math.round((e.loaded / e.total) * 100));
        else if (e.type === HttpEventType.Response) {
          this.subiendo.set(false);
          this.abierto.set(false);
          if (e.body) this.agregar(e.body.id);
          this.version.update((v) => v + 1);
        }
      },
      error: (err: HttpErrorResponse) => {
        this.subiendo.set(false);
        const m = (err.error as { message?: unknown } | null)?.message;
        this.mensaje.set(err.status === 409 ? (typeof m === 'string' ? m : 'Ese documento ya está en el caso.') : err.status === 413 ? 'El archivo es demasiado grande.' : 'No se pudo subir el documento.');
      }
    });
  }
}
