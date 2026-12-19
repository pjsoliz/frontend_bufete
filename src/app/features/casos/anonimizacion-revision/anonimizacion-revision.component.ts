import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { RiesgosAvisoComponent } from './riesgos-aviso.component';
import { Observable, forkJoin, switchMap } from 'rxjs';
import { AnonimizacionService } from '../../../core/services/anonimizacion.service';
import { fechaHoraLegible } from '../../../core/utils/fechas';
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
  ETIQUETAS_RIESGO,
  EstadoAnonimizacion,
  RiesgoAnonimizacion,
  infoCategoria
} from '../../../core/models/anonimizacion.model';
import {
  SegmentoOriginal,
  buscarFueraDeEntidades,
  leyendaCobertura,
  rangoSeleccionadoEnOriginal,
  segmentarAnonimoConRiesgos,
  segmentarOriginal,
  seleccionarEnOriginal,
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
  imports: [FormsModule, LucideAngularModule, RiesgosAvisoComponent],
  templateUrl: './anonimizacion-revision.component.html',
  styleUrls: ['./anonimizacion-revision.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AnonimizacionRevisionComponent implements OnInit {
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private anonService = inject(AnonimizacionService);
  private documentosService = inject(DocumentosService);
  private swal = inject(SwalService);

  readonly categorias = CATEGORIAS_ANONIMIZACION;
  readonly casoIdEntrada = input('', { alias: 'casoId' });
  readonly documentoIdEntrada = input('', { alias: 'documentoId' });
  readonly volverA = input<string | undefined>(undefined, { alias: 'volver' });
  /** En el panel lateral no se navega: «volver» emite `cerrar`. */
  readonly enPanel = input(false);
  readonly cerrar = output<void>();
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
  /** Tipo elegido al cambiar la categoría de un dato ya oculto. */
  readonly categoriaCambio = signal<CategoriaAnonimizacion>('PERSONA');
  /** Índice del segmento resaltado que el usuario pulsó (para «No es dato personal»). */
  readonly segmentoActivo = signal<number | null>(null);
  /** Riesgo rojo pulsado en la columna «Anonimizado». */
  readonly riesgoActivo = signal<RiesgoAnonimizacion | null>(null);

  readonly segmentosOriginal = computed(() => segmentarOriginal(this.textoOriginal(), this.anon()?.entidades ?? []));
  readonly riesgos = computed<RiesgoAnonimizacion[]>(() => this.anon()?.riesgos ?? []);
  readonly segmentosAnonimo = computed(() => segmentarAnonimoConRiesgos(this.anon()?.textoAnonimo ?? '', this.riesgos()));
  readonly avisoBusqueda = signal('');
  private readonly cajaOriginal = viewChild<ElementRef<HTMLElement>>('cajaOriginal');

  readonly entidadActiva = computed<SegmentoOriginal | null>(() => {
    const i = this.segmentoActivo();
    return i === null ? null : this.segmentosOriginal()[i] ?? null;
  });

  readonly leyenda = computed(() => leyendaCobertura(this.anon()?.cobertura ?? {}));
  readonly totalDatos = computed(() => this.leyenda().reduce((suma, l) => suma + l.total, 0));
  ngOnInit(): void {
    this.casoId.set(this.casoIdEntrada());
    this.docId.set(this.documentoIdEntrada());
    this.desdeAdmision.set(this.volverA() === 'admision');
    this.cargar();
  }

  /** Con `?volver=admision` el «caso» es una admisión en curso y se vuelve a su asistente. */
  readonly desdeAdmision = signal(false);

  volver(): void {
    if (this.enPanel()) {
      this.cerrar.emit();
      return;
    }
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

  private documentoInexistente(): void { this.swal.toast('El documento ya no existe', 'error'); this.volver(); }

  private alFallar(err: HttpErrorResponse): void {
    if (err.status === 404) return this.documentoInexistente();
    this.cargando.set(false);
    this.error.set(mensajeErrorAnonimizacion(err));
  }

  alSoltarEnOriginal(): void {
    const rango = rangoSeleccionadoEnOriginal(this.textoOriginal());
    if (!rango) {
      this.seleccion.set(null);
      return;
    }
    this.segmentoActivo.set(null);
    const vista = this.textoOriginal().slice(rango.inicio, rango.fin).replace(/\s+/g, ' ');
    this.seleccion.set({ ...rango, vista: vista.length > 60 ? `${vista.slice(0, 57)}…` : vista });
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
    const activar = this.segmentoActivo() !== indice;
    this.segmentoActivo.set(activar ? indice : null);
    const ent = this.segmentosOriginal()[indice]?.entidad;
    if (activar && ent) this.categoriaCambio.set((this.categorias.find((c) => c.valor === ent.categoria)?.valor ?? 'PERSONA') as CategoriaAnonimizacion);
  }

  /** Cambiar tipo: la API no tiene operación propia; se quita el dato y se agrega el mismo rango con otra categoría en un solo ajuste. */
  cambiarTipo(): void {
    const seg = this.entidadActiva();
    if (!seg?.entidad || seg.entidad.categoria === this.categoriaCambio()) return;
    const rango = { inicio: seg.inicio, fin: seg.fin };
    this.aplicar({ agregar: [{ ...rango, categoria: this.categoriaCambio() }], quitar: [rango] });
  }

  noEsDatoPersonal(): void {
    const seg = this.entidadActiva();
    if (!seg) return;
    this.aplicar({ agregar: [], quitar: [{ inicio: seg.inicio, fin: seg.fin }] });
  }

  descartarRiesgos(riesgos: RiesgoAnonimizacion[]): void {
    this.aplicar({ agregar: [], quitar: [], descartarRiesgos: riesgos.map((r) => ({ inicio: r.inicio, fin: r.fin })) });
  }

  private aplicar(ajustes: AjustesAnonimizacion): void {
    if (this.trabajando()) return;
    const eraRevisado = this.anon()?.estado === 'revisado';
    this.trabajando.set(true);
    this.anonService.ajustar(this.casoId(), this.docId(), ajustes).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (anon) => {
        this.seleccion.set(null);
        this.segmentoActivo.set(null);
        this.riesgoActivo.set(null);
        window.getSelection()?.removeAllRanges();
        if (eraRevisado && anon.estado === 'borrador') {
          this.swal.toast('El documento volvió a borrador: hay que revisarlo de nuevo', 'info');
        }
        this.anon.set(anon);
        this.trabajando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.trabajando.set(false);
        if (err.status === 404) return this.documentoInexistente();
        this.swal.error('No se pudo guardar el ajuste', mensajeErrorAnonimizacion(err));
      }
    });
  }

  async marcarRevisado(): Promise<void> {
    if (this.trabajando()) return;
    const n = this.riesgos().length;
    const advertencia = n > 0 ? ` Hay ${n} posibles datos sin anonimizar; la IA bloqueará el envío mientras existan.` : '';
    const ok = await this.swal.confirm(
      '¿Marcar como revisado?',
      `Confirmas que leíste todo el texto y que no queda ningún dato personal sin anonimizar.${advertencia}`,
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
        if (err.status === 404) return this.documentoInexistente();
        this.swal.error('No se pudo marcar como revisado', mensajeErrorAnonimizacion(err));
        if (err.status === 409) this.recargarAnonimizacion(); // el documento cambió: mostrar la versión actual
      }
    });
  }

  localizarRiesgo(texto: string): void {
    const hallado = buscarFueraDeEntidades(this.textoOriginal(), texto, this.anon()?.entidades ?? []);
    const caja = this.cajaOriginal()?.nativeElement;
    if (!hallado || !caja || !seleccionarEnOriginal(caja, hallado.inicio, hallado.fin)) {
      this.avisoBusqueda.set('No se encontró ese texto en el original: búscalo a mano.');
      return;
    }
    this.avisoBusqueda.set('');
    this.alSoltarEnOriginal();
  }

  etiquetaRiesgo(categoria: string): string {
    return `Posible dato personal sin anonimizar: ${ETIQUETAS_RIESGO[categoria as keyof typeof ETIQUETAS_RIESGO] ?? categoria}`;
  }

  etiqueta = (categoria: string): string => infoCategoria(categoria).etiqueta;
  matiz = (categoria: string): number => infoCategoria(categoria).matiz;
  etiquetaAria = (categoria: string, seudonimo: string): string => `${infoCategoria(categoria).etiqueta}, seudónimo ${seudonimoLegible(seudonimo)}`;

  readonly fechaHora = fechaHoraLegible;
}
