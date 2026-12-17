import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { Observable, forkJoin, switchMap } from 'rxjs';
import { AnonimizacionService } from '../../../core/services/anonimizacion.service';
import { validarAgregado } from '../../../core/utils/anonimizacion-validacion';
import { mensajeErrorAnonimizacion } from '../../../core/utils/anonimizacion-errores';
import { DocumentosService } from '../../../core/services/documentos.service';
import { SwalService } from '../../../core/services/swal.service';
import {
  AjusteAgregar,
  AjustesAnonimizacion,
  Anonimizacion,
  CATEGORIAS_ANONIMIZACION,
  CategoriaAnonimizacion,
  EstadoAnonimizacion,
  infoCategoria
} from '../../../core/models/anonimizacion.model';
import {
  SegmentoOriginal,
  posicionEnOriginal,
  segmentarAnonimo,
  segmentarOriginal,
  seudonimoLegible
} from '../../../core/utils/anonimizacion-segmentos';

interface Seleccion {
  inicio: number;
  fin: number;
  vista: string;
}

@Component({
  standalone: true,
  selector: 'app-anonimizacion-revision',
  imports: [FormsModule, LucideAngularModule],
  templateUrl: './anonimizacion-revision.component.html',
  styleUrls: ['./anonimizacion-revision.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AnonimizacionRevisionComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private anonService = inject(AnonimizacionService);
  private documentosService = inject(DocumentosService);
  private swal = inject(SwalService);

  readonly categorias = CATEGORIAS_ANONIMIZACION;
  readonly casoId = signal('');
  readonly docId = signal('');

  readonly cargando = signal(true);
  readonly error = signal('');
  readonly nombreDocumento = signal('Documento');
  readonly textoOriginal = signal('');
  readonly anon = signal<Anonimizacion | null>(null);
  readonly trabajando = signal(false);

  readonly seleccion = signal<Seleccion | null>(null);
  readonly categoriaNueva = signal<CategoriaAnonimizacion>('PERSONA');
  /** Índice del segmento resaltado que el usuario pulsó (para «No es dato personal»). */
  readonly segmentoActivo = signal<number | null>(null);

  readonly segmentosOriginal = computed(() => segmentarOriginal(this.textoOriginal(), this.anon()?.entidades ?? []));
  readonly segmentosAnonimo = computed(() => segmentarAnonimo(this.anon()?.textoAnonimo ?? ''));

  readonly entidadActiva = computed<SegmentoOriginal | null>(() => {
    const i = this.segmentoActivo();
    return i === null ? null : this.segmentosOriginal()[i] ?? null;
  });

  readonly leyenda = computed(() => {
    const cobertura = this.anon()?.cobertura ?? {};
    const conocidas = CATEGORIAS_ANONIMIZACION.map((c) => c.valor as string);
    const extra = Object.keys(cobertura).filter((k) => !conocidas.includes(k));
    return [...conocidas, ...extra]
      .filter((k) => (cobertura[k] ?? 0) > 0)
      .map((k) => ({ categoria: k, ...infoCategoria(k), total: cobertura[k] }));
  });
  readonly totalDatos = computed(() => this.leyenda().reduce((suma, l) => suma + l.total, 0));

  ngOnInit(): void {
    this.casoId.set(this.route.snapshot.paramMap.get('id') ?? '');
    this.docId.set(this.route.snapshot.paramMap.get('docId') ?? '');
    this.desdeAdmision.set(this.route.snapshot.queryParamMap.get('volver') === 'admision');
    this.cargar();
  }

  /** Con `?volver=admision` el «caso» es una admisión en curso y se vuelve a su asistente. */
  readonly desdeAdmision = signal(false);

  volver(): void {
    if (this.desdeAdmision()) {
      this.router.navigate(['/casos/admision', this.casoId()], { queryParams: { paso: 2 } });
      return;
    }
    this.router.navigate(['/casos', this.casoId()]);
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    const casoId = this.casoId();
    const docId = this.docId();
    this.documentosService.listar(casoId).pipe(
      switchMap((documentos) => {
        const doc = documentos.find((d) => d.id === docId);
        if (!doc) throw new HttpErrorResponse({ status: 404 });
        return forkJoin({
          doc: [doc],
          texto: this.documentosService.obtenerTexto(casoId, docId),
          anon: this.obtenerOGenerar(doc.estadoAnonimizacion)
        });
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: ({ doc, texto, anon }) => {
        this.nombreDocumento.set(doc.nombreArchivo);
        this.textoOriginal.set(texto.texto ?? '');
        this.anon.set(anon);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => this.alFallar(err)
    });
  }

  /** Según el estado de la lista: si aún no hay anonimización se genera, si no se obtiene (sin GET que dé 404). */
  private obtenerOGenerar(estado: EstadoAnonimizacion): Observable<Anonimizacion> {
    const casoId = this.casoId();
    const docId = this.docId();
    return estado === 'sin_anonimizar'
      ? this.anonService.generar(casoId, docId).pipe(switchMap(() => this.anonService.obtener(casoId, docId)))
      : this.anonService.obtener(casoId, docId);
  }

  private recargarAnonimizacion(): void {
    this.anonService.obtener(this.casoId(), this.docId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (anon) => {
        this.anon.set(anon);
        this.trabajando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.trabajando.set(false);
        this.alFallar(err);
      }
    });
  }

  private documentoInexistente(): void {
    this.swal.toast('El documento ya no existe', 'error');
    this.volver();
  }

  private alFallar(err: HttpErrorResponse): void {
    if (err.status === 404) {
      this.documentoInexistente();
      return;
    }
    this.cargando.set(false);
    this.error.set(mensajeErrorAnonimizacion(err));
  }

  // --- Selección en el texto original ---

  alSoltarEnOriginal(): void {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      this.seleccion.set(null);
      return;
    }
    const rango = sel.getRangeAt(0);
    const a = posicionEnOriginal(rango.startContainer, rango.startOffset);
    const b = posicionEnOriginal(rango.endContainer, rango.endOffset);
    if (a === null || b === null) {
      this.seleccion.set(null);
      return;
    }
    let inicio = Math.min(a, b);
    let fin = Math.max(a, b);
    const texto = this.textoOriginal();
    while (inicio < fin && /\s/.test(texto[inicio])) inicio++;
    while (fin > inicio && /\s/.test(texto[fin - 1])) fin--;
    if (fin <= inicio) {
      this.seleccion.set(null);
      return;
    }
    this.segmentoActivo.set(null);
    const vista = texto.slice(inicio, fin).replace(/\s+/g, ' ');
    this.seleccion.set({ inicio, fin, vista: vista.length > 60 ? `${vista.slice(0, 57)}…` : vista });
  }

  cancelarSeleccion(): void {
    this.seleccion.set(null);
    window.getSelection()?.removeAllRanges();
  }

  anonimizarTambien(): void {
    const sel = this.seleccion();
    if (!sel) return;
    const agregado: AjusteAgregar = { inicio: sel.inicio, fin: sel.fin, categoria: this.categoriaNueva() };
    const problema = validarAgregado(this.textoOriginal(), agregado);
    if (problema) {
      this.swal.error('Selección no válida', problema);
      return;
    }
    this.aplicar({ agregar: [agregado], quitar: [] });
  }

  elegirSegmento(indice: number): void {
    if (window.getSelection()?.isCollapsed === false) return; // fue un arrastre de selección, no una pulsación
    this.seleccion.set(null);
    this.segmentoActivo.set(this.segmentoActivo() === indice ? null : indice);
  }

  noEsDatoPersonal(): void {
    const seg = this.entidadActiva();
    if (!seg) return;
    this.aplicar({ agregar: [], quitar: [{ inicio: seg.inicio, fin: seg.fin }] });
  }

  private aplicar(ajustes: AjustesAnonimizacion): void {
    if (this.trabajando()) return;
    const eraRevisado = this.anon()?.estado === 'revisado';
    this.trabajando.set(true);
    this.anonService.ajustar(this.casoId(), this.docId(), ajustes).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (anon) => {
        this.seleccion.set(null);
        this.segmentoActivo.set(null);
        window.getSelection()?.removeAllRanges();
        if (eraRevisado && anon.estado === 'borrador') {
          this.swal.toast('El documento volvió a borrador: hay que revisarlo de nuevo', 'info');
        }
        this.anon.set(anon);
        this.trabajando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.trabajando.set(false);
        if (err.status === 404) {
          this.documentoInexistente();
          return;
        }
        this.swal.error('No se pudo guardar el ajuste', mensajeErrorAnonimizacion(err));
      }
    });
  }

  async marcarRevisado(): Promise<void> {
    if (this.trabajando()) return;
    const ok = await this.swal.confirm(
      '¿Marcar como revisado?',
      'Confirmas que leíste todo el texto y que no queda ningún dato personal sin anonimizar.',
      'Sí, lo revisé'
    );
    if (!ok) return;
    this.trabajando.set(true);
    this.anonService.revisar(this.casoId(), this.docId(), this.anon()?.version).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (anon) => {
        this.swal.toast('Documento marcado como revisado');
        this.anon.set(anon);
        this.trabajando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.trabajando.set(false);
        if (err.status === 404) {
          this.documentoInexistente();
          return;
        }
        this.swal.error('No se pudo marcar como revisado', mensajeErrorAnonimizacion(err));
        if (err.status === 409) this.recargarAnonimizacion(); // el documento cambió: mostrar la versión actual
      }
    });
  }

  // --- Apoyo de la plantilla ---

  etiqueta(categoria: string): string {
    return infoCategoria(categoria).etiqueta;
  }

  matiz(categoria: string): number {
    return infoCategoria(categoria).matiz;
  }

  etiquetaAria(categoria: string, seudonimo: string): string {
    return `${infoCategoria(categoria).etiqueta}, seudónimo ${seudonimoLegible(seudonimo)}`;
  }

  fechaHora(valor: string | null): string {
    if (!valor) return '';
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime())
      ? ''
      : fecha.toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
  }
}
