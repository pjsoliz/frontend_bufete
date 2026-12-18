import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, model, output, signal } from '@angular/core';
import { HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, switchMap, take, timer } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { DocumentosService } from '../../../core/services/documentos.service';
import { AnonimizacionService } from '../../../core/services/anonimizacion.service';
import { DocumentoResumen } from '../../../core/models/documento.model';
import { MAX_SONDEOS, SONDEO_DOCUMENTOS_MS, anonimizando, procesando } from '../../../core/utils/documento-anonimizacion';

const MAX_BYTES = 15 * 1024 * 1024;
const EXTENSIONES = ['pdf', 'docx', 'txt'];

/**
 * Subida y estado de los documentos de un caso o admisión, pensada para el panel lateral.
 * Muestra el resultado de la anonimización automática y deja resolver los puntos dudosos con un clic.
 */
@Component({
  standalone: true,
  selector: 'app-subida-documentos',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ag-columna">
      <div class="ag-fila">
        <label class="btn btn-primary btn-sm" [class.disabled]="subiendo() || !casoId()">
          <i-lucide name="upload" [size]="15"></i-lucide>
          <span>{{ subiendo() ? 'Subiendo… ' + progreso() + '%' : 'Subir documento (PDF, Word o TXT)' }}</span>
          <input type="file" class="ag-oculto" accept=".pdf,.docx,.txt" [disabled]="subiendo() || !casoId()" (change)="alElegir($event)" />
        </label>
        <span class="ag-muted">Máximo 15 MB</span>
      </div>
      @if (mensaje(); as m) {
        <div class="alert alert-danger" role="alert"><i-lucide name="alert-circle" [size]="16"></i-lucide><span>{{ m }}</span></div>
      }
      @if (cargando()) {
        <div class="ag-centro"><div class="spinner spinner-gold"></div></div>
      } @else if (documentos().length === 0) {
        <p class="ag-muted">Aún no hay documentos.</p>
      } @else {
        <ul class="ag-lista">
          @for (d of documentos(); track d.id) {
            <li class="ag-caja">
              <div class="ag-fila-separada">
                @if (seleccionable()) {
                  <label class="ag-fila">
                    <input type="radio" name="doc-elegido" [checked]="seleccionado() === d.id" (change)="seleccionado.set(d.id)" />
                    <strong>{{ d.nombreArchivo }}</strong>
                  </label>
                } @else {
                  <strong>{{ d.nombreArchivo }}</strong>
                }
                <span class="badge" [class]="estado(d).clase">{{ estado(d).etiqueta }}</span>
              </div>
              @if (d.estadoTexto === 'sin_texto' || d.estadoTexto === 'error') {
                <small class="ag-muted">No se pudo leer el texto (¿documento escaneado?). No se puede analizar.</small>
              } @else if (d.estadoTexto === 'extraido' && d.estadoAnonimizacion !== 'revisado' && !enAnonimizacion(d)) {
                @if (d.anonimizacion.error) {
                  <small class="ag-peligro">La anonimización automática falló: revísalo a mano.</small>
                } @else if (d.estadoAnonimizacion === 'borrador') {
                  <small class="ag-muted">Revisa antes de usar con IA.</small>
                }
                <div class="ag-fila">
                  <button type="button" class="btn btn-secondary btn-sm" (click)="resolver(d)" [disabled]="trabajando()">
                    <i-lucide name="shield-check" [size]="15"></i-lucide>
                    <span>{{ d.estadoAnonimizacion === 'borrador' ? 'Revisar puntos dudosos' : 'Anonimizar y revisar' }}</span>
                  </button>
                </div>
              }
            </li>
          }
        </ul>
      }
    </div>
  `
})
export class SubidaDocumentosComponent {
  private documentosService = inject(DocumentosService);
  private anonService = inject(AnonimizacionService);
  private destroyRef = inject(DestroyRef);

  /** Caso (o admisión) al que pertenecen los documentos. */
  readonly casoId = input.required<string>();
  readonly seleccionable = input(false);
  /** Sube de valor para pedir una recarga (p. ej. tras resolver un punto dudoso). */
  readonly recarga = input(0);
  readonly seleccionado = model<string | null>(null);
  readonly cambio = output<DocumentoResumen[]>();
  readonly revisar = output<string>();

  readonly documentos = signal<DocumentoResumen[]>([]);
  readonly cargando = signal(true);
  readonly subiendo = signal(false);
  readonly progreso = signal(0);
  readonly mensaje = signal<string | null>(null);
  readonly trabajando = signal(false);
  private readonly version = signal(0);
  /** Hay texto por extraer: se sondea hasta que el servidor termine (extracción y anonimización automática). */
  private readonly pendiente = computed(() => this.documentos().some(procesando));

  constructor() {
    toObservable(computed(() => ({ id: this.casoId(), v: this.version(), r: this.recarga() }))).pipe(
      switchMap(({ id }) => (!id ? EMPTY : this.documentosService.listar(id)).pipe(catchError(() => {
        this.mensaje.set('No se pudieron cargar los documentos.');
        this.cargando.set(false);
        return EMPTY;
      }))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((docs) => this.aplicar(docs));
    toObservable(this.pendiente).pipe(
      switchMap((p) => (p ? timer(SONDEO_DOCUMENTOS_MS, SONDEO_DOCUMENTOS_MS).pipe(take(MAX_SONDEOS)) : EMPTY)),
      switchMap(() => this.documentosService.listar(this.casoId()).pipe(catchError(() => EMPTY))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((docs) => this.aplicar(docs));
  }

  private aplicar(docs: DocumentoResumen[]): void {
    this.documentos.set(docs);
    this.cargando.set(false);
    const sel = this.seleccionado();
    if (sel && !docs.some((d) => d.id === sel)) this.seleccionado.set(null);
    this.cambio.emit(docs);
  }

  readonly enAnonimizacion = anonimizando;

  estado(d: DocumentoResumen): { etiqueta: string; clase: string } {
    if (d.estadoTexto === 'pendiente') return { etiqueta: 'Procesando…', clase: 'badge-neutral' };
    if (anonimizando(d)) return { etiqueta: 'Anonimizando…', clase: 'badge-neutral' };
    if (d.anonimizacion.error) return { etiqueta: 'Falló la anonimización automática', clase: 'badge-danger' };
    if (d.estadoTexto !== 'extraido') return { etiqueta: 'Sin texto legible', clase: 'badge-warning' };
    if (d.estadoAnonimizacion === 'revisado') {
      return d.anonimizacion.automatica
        ? { etiqueta: 'Anonimizado automáticamente', clase: 'badge-success' }
        : { etiqueta: 'Anonimización revisada', clase: 'badge-success' };
    }
    return d.estadoAnonimizacion === 'borrador'
      ? { etiqueta: 'Hay puntos dudosos', clase: 'badge-warning' }
      : { etiqueta: 'Sin anonimizar', clase: 'badge-neutral' };
  }

  /** Genera la anonimización si no existe y pide abrir la revisión (solo puntos dudosos en rojo). */
  resolver(d: DocumentoResumen): void {
    if (!this.casoId()) return;
    if (d.estadoAnonimizacion !== 'sin_anonimizar') {
      this.revisar.emit(d.id);
      return;
    }
    this.trabajando.set(true);
    this.anonService.generar(this.casoId(), d.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.trabajando.set(false);
        this.revisar.emit(d.id);
      },
      error: () => {
        this.trabajando.set(false);
        this.mensaje.set('No se pudo anonimizar el documento. Inténtalo de nuevo.');
      }
    });
  }

  private mensajeServidor(err: HttpErrorResponse): string | null {
    const m = (err.error as { message?: unknown } | null)?.message;
    return typeof m === 'string' && m ? m : null;
  }

  alElegir(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = '';
    if (!archivo || !this.casoId()) return;
    const extension = archivo.name.split('.').pop()?.toLowerCase() ?? '';
    if (!EXTENSIONES.includes(extension)) return this.mensaje.set('Tipo de archivo no permitido. Usa PDF, DOCX o TXT.');
    if (archivo.size === 0 || archivo.size > MAX_BYTES) return this.mensaje.set('El archivo está vacío o supera los 15 MB.');
    this.mensaje.set(null);
    this.subiendo.set(true);
    this.progreso.set(0);
    this.documentosService.subir(this.casoId(), archivo, 'otro').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (e) => {
        if (e.type === HttpEventType.UploadProgress && e.total) this.progreso.set(Math.round((e.loaded / e.total) * 100));
        else if (e.type === HttpEventType.Response) {
          this.subiendo.set(false);
          this.version.update((v) => v + 1);
        }
      },
      error: (err: HttpErrorResponse) => {
        this.subiendo.set(false);
        this.mensaje.set(err.status === 409 ? this.mensajeServidor(err) ?? 'Ese documento ya está en el caso.' : err.status === 413 ? 'El archivo es demasiado grande.' : 'No se pudo subir el documento.');
      }
    });
  }
}
