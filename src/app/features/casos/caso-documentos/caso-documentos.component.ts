import { AvisoIaComponent } from '../../../shared/aviso-ia/aviso-ia.component';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal, viewChild, ElementRef } from '@angular/core';
import { HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subscription, timer, switchMap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { DocumentosService } from '../../../core/services/documentos.service';
import { SwalService } from '../../../core/services/swal.service';
import { fechaParaMostrar } from '../../../core/utils/fechas';
import { MAX_SONDEOS, SONDEO_DOCUMENTOS_MS, anonimizando, procesando } from '../../../core/utils/documento-anonimizacion';
import {
  DocumentoResumen,
  DocumentoTexto,
  EstadoTexto,
  TIPOS_DOCUMENTO,
  TipoDocumento
} from '../../../core/models/documento.model';
import { AnonimizarDocumentoBotonComponent, ESTADO_ANON } from './anonimizar-documento-boton.component';
import { ResumirDocumentoIaComponent } from './resumir-documento-ia.component';
import { AnalizarDocumentoBotonComponent } from './analizar-documento-boton.component';

const MAX_BYTES = 15 * 1024 * 1024;
const EXTENSIONES = ['pdf', 'docx', 'txt'];

const ESTADO_TEXTO: Record<EstadoTexto, { etiqueta: string; clase: string }> = {
  extraido: { etiqueta: 'Texto extraído', clase: 'badge-success' },
  sin_texto: { etiqueta: 'Sin texto: parece escaneado', clase: 'badge-warning' },
  error: { etiqueta: 'Error al leer', clase: 'badge-danger' },
  pendiente: { etiqueta: 'Procesando', clase: 'badge-neutral' }
};

@Component({
  standalone: true,
  selector: 'app-caso-documentos',
  imports: [AvisoIaComponent, FormsModule, LucideAngularModule, AnonimizarDocumentoBotonComponent, ResumirDocumentoIaComponent, AnalizarDocumentoBotonComponent],
  templateUrl: './caso-documentos.component.html',
  styleUrls: ['./caso-documentos.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CasoDocumentosComponent implements OnInit {
  private documentosService = inject(DocumentosService);
  private swal = inject(SwalService);
  private destroyRef = inject(DestroyRef);

  readonly casoId = input.required<string>();
  /** True cuando `casoId` es el de una admisión en curso. */
  readonly desdeAdmision = input(false);
  readonly documentosCambiaron = output<void>();

  private selectorArchivo = viewChild<ElementRef<HTMLInputElement>>('selectorArchivo');

  readonly tipos = TIPOS_DOCUMENTO;
  readonly estadoAnon = ESTADO_ANON;
  readonly extensionesAceptadas = '.pdf,.docx,.txt';

  readonly documentos = signal<DocumentoResumen[]>([]);
  readonly cargando = signal(true);
  readonly errorCarga = signal(false);

  readonly tipoSeleccionado = signal<TipoDocumento>('otro');
  readonly subiendo = signal(false);
  readonly progreso = signal(0);
  readonly mensajeSubida = signal('');
  readonly arrastrando = signal(false);

  readonly textoAbiertoId = signal<string | null>(null);
  readonly textoCargando = signal(false);
  readonly texto = signal<DocumentoTexto | null>(null);
  readonly textoError = signal(false);
  readonly eliminando = signal<ReadonlySet<string>>(new Set());

  private subidaEnCurso: Subscription | null = null;
  private cargaEnCurso: Subscription | null = null;
  private sondeo: Subscription | null = null;
  private sondeos = 0;
  readonly enAnonimizacion = anonimizando;

  readonly hayDocumentos = computed(() => this.documentos().length > 0);

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(false);
    this.cargaEnCurso?.unsubscribe();
    this.cargaEnCurso = this.documentosService.listar(this.casoId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (docs) => {
        this.documentos.set(docs);
        this.cargando.set(false);
        this.sondeos = 0;
        this.programarSondeo(docs);
      },
      error: () => {
        this.errorCarga.set(true);
        this.cargando.set(false);
      }
    });
  }

  /** La extracción y la anonimización automática corren en segundo plano: se consulta cada 2 s (con tope). */
  private programarSondeo(docs: DocumentoResumen[]): void {
    this.sondeo?.unsubscribe();
    if (!docs.some(procesando) || this.sondeos >= MAX_SONDEOS) return;
    this.sondeo = timer(SONDEO_DOCUMENTOS_MS).pipe(switchMap(() => this.documentosService.listar(this.casoId())), takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (nuevos) => { this.sondeos++; this.documentos.set(nuevos); this.programarSondeo(nuevos); }, error: () => undefined });
  }

  abrirSelector(): void {
    this.selectorArchivo()?.nativeElement.click();
  }

  alElegirArchivo(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (archivo) this.subir(archivo);
  }

  alArrastrarSobre(evento: DragEvent): void {
    evento.preventDefault();
    if (!this.subiendo()) this.arrastrando.set(true);
  }

  alSalirArrastre(): void {
    this.arrastrando.set(false);
  }

  alSoltar(evento: DragEvent): void {
    evento.preventDefault();
    this.arrastrando.set(false);
    if (this.subiendo()) return;
    const archivos = evento.dataTransfer?.files;
    if (!archivos || archivos.length === 0) return;
    if (archivos.length > 1) {
      this.mensajeSubida.set('Sube un archivo a la vez.');
      return;
    }
    this.subir(archivos[0]);
  }

  private validar(archivo: File): string | null {
    const extension = archivo.name.split('.').pop()?.toLowerCase() ?? '';
    if (!EXTENSIONES.includes(extension)) return 'Tipo de archivo no permitido. Usa PDF, DOCX o TXT.';
    if (archivo.size > MAX_BYTES) return 'El archivo supera el máximo de 15 MB.';
    if (archivo.size === 0) return 'El archivo está vacío.';
    return null;
  }

  private subir(archivo: File): void {
    const problema = this.validar(archivo);
    if (problema) {
      this.mensajeSubida.set(problema);
      return;
    }
    this.mensajeSubida.set('');
    this.subiendo.set(true);
    this.progreso.set(0);

    this.subidaEnCurso = this.documentosService.subir(this.casoId(), archivo, this.tipoSeleccionado())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (evento) => {
          if (evento.type === HttpEventType.UploadProgress && evento.total) {
            this.progreso.set(Math.round((evento.loaded / evento.total) * 100));
          } else if (evento.type === HttpEventType.Response && evento.body) {
            this.subidaEnCurso = null;
            this.subiendo.set(false);
            this.swal.toast('Documento subido');
            this.cargar(); // la lista del servidor manda: evita carreras con una carga anterior
            this.documentosCambiaron.emit();
          }
        },
        error: (err: HttpErrorResponse) => {
          this.subidaEnCurso = null;
          this.subiendo.set(false);
          this.mensajeSubida.set(this.mensajeError(err, 'subir'));
        }
      });
  }

  cancelarSubida(): void {
    this.subidaEnCurso?.unsubscribe();
    this.subidaEnCurso = null;
    this.subiendo.set(false);
    this.progreso.set(0);
    this.mensajeSubida.set('Subida cancelada.');
  }

  private mensajeError(err: HttpErrorResponse, accion: 'subir' | 'otra'): string {
    switch (err.status) {
      case 400: return 'El archivo no es válido: solo se aceptan PDF, DOCX o TXT con contenido legible.';
      case 404: return 'El documento o el caso ya no existe.';
      case 409: return 'Este archivo ya fue subido a este caso.';
      case 413: return 'El archivo es demasiado grande (máximo 15 MB).';
      default: return accion === 'subir'
        ? 'No se pudo subir el documento. Inténtalo de nuevo.'
        : 'No se pudo completar la operación. Inténtalo de nuevo.';
    }
  }

  descargar(doc: DocumentoResumen): void {
    this.documentosService.descargar(this.casoId(), doc.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = doc.nombreArchivo;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (err: HttpErrorResponse) => this.swal.error('No se pudo descargar', this.mensajeError(err, 'otra'))
    });
  }

  alternarTexto(doc: DocumentoResumen): void {
    if (this.textoAbiertoId() === doc.id) {
      this.textoAbiertoId.set(null);
      return;
    }
    this.textoAbiertoId.set(doc.id);
    this.texto.set(null);
    this.textoError.set(false);
    this.textoCargando.set(true);
    this.documentosService.obtenerTexto(this.casoId(), doc.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (resultado) => {
        if (this.textoAbiertoId() !== doc.id) return; // respuesta tardía de otro documento
        this.texto.set(resultado);
        this.textoCargando.set(false);
      },
      error: () => {
        if (this.textoAbiertoId() !== doc.id) return;
        this.textoError.set(true);
        this.textoCargando.set(false);
      }
    });
  }

  async eliminar(doc: DocumentoResumen): Promise<void> {
    if (this.eliminando().has(doc.id)) return;
    const ok = await this.swal.confirmDelete('¿Eliminar documento?', 'Se borrará el archivo y su texto del servidor. No se puede deshacer.');
    if (!ok || this.eliminando().has(doc.id)) return;
    this.eliminando.update((ids) => new Set(ids).add(doc.id));
    const quitar = (): void => {
      this.documentos.update((lista) => lista.filter((d) => d.id !== doc.id));
      if (this.textoAbiertoId() === doc.id) this.textoAbiertoId.set(null);
      this.documentosCambiaron.emit();
    };
    const terminar = (): void => this.eliminando.update((ids) => {
      const copia = new Set(ids);
      copia.delete(doc.id);
      return copia;
    });
    this.documentosService.eliminar(this.casoId(), doc.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        terminar();
        quitar();
        this.swal.toast('Documento eliminado');
      },
      error: (err: HttpErrorResponse) => {
        terminar();
        if (err.status === 404) {
          quitar(); // ya no existía: el resultado es el mismo
          return;
        }
        this.swal.error('No se pudo eliminar', this.mensajeError(err, 'otra'));
      }
    });
  }

  etiquetaTipo(tipo: string): string {
    return this.tipos.find((t) => t.valor === tipo)?.etiqueta ?? tipo;
  }

  estado(estado: EstadoTexto): { etiqueta: string; clase: string } {
    return ESTADO_TEXTO[estado] ?? ESTADO_TEXTO.pendiente;
  }

  icono(nombre: string): string {
    return nombre.toLowerCase().endsWith('.txt') ? 'file-text' : 'file-type';
  }

  tamano(bytes: number | null): string {
    if (bytes === null || bytes === undefined) return '-';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  fecha(valor: string): string {
    return fechaParaMostrar(valor).toLocaleDateString('es-ES', { year: 'numeric', month: 'short', day: 'numeric' });
  }
}
