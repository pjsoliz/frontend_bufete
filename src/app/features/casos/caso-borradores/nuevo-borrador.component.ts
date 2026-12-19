import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { DocumentosService } from '../../../core/services/documentos.service';
import { RedaccionService } from '../../../core/services/redaccion.service';
import { DocumentoResumen } from '../../../core/models/documento.model';
import { FlujoRedaccion, PrevisualizacionInstrucciones, TIPOS_ESCRITO, TipoEscrito } from '../../../core/models/redaccion.model';
import { bloqueoDeGuardia } from '../../../core/utils/ia-errores';
import { segmentarAnonimoConRiesgos } from '../../../core/utils/anonimizacion-segmentos';
import { mensajeDelServidor } from '../../../core/utils/redaccion';

const MAX_INSTRUCCIONES = 2000;

/** Formulario «Nuevo borrador»: tipo de escrito, documentos revisados e instrucciones opcionales. */
@Component({
  standalone: true,
  selector: 'app-nuevo-borrador',
  imports: [FormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./caso-borradores.component.css'],
  template: `
    <form class="nuevo-panel" (ngSubmit)="crear()">
      <div class="form-group">
        <label class="form-label" for="bd-tipo"><i-lucide name="tag" [size]="16"></i-lucide><span>Tipo de escrito</span></label>
        <select id="bd-tipo" name="tipo" class="form-control" [ngModel]="tipo()" (ngModelChange)="tipo.set($event)">
          @for (t of tipos; track t.valor) {
            <option [value]="t.valor">{{ t.etiqueta }}</option>
          }
        </select>
      </div>

      <fieldset class="form-group nuevo-docs">
        <legend class="form-label"><i-lucide name="folder-open" [size]="16"></i-lucide><span>Documentos revisados</span></legend>
        @if (cargando()) {
          <div class="spinner spinner-sm spinner-gold"></div>
        } @else if (revisados().length === 0) {
          <div class="alert alert-info" role="status">
            <i-lucide name="info" [size]="16"></i-lucide>
            <span>No hay documentos revisados. Primero abre un documento, revisa su anonimización y márcala como revisada.</span>
          </div>
        } @else {
          @for (d of revisados(); track d.id) {
            <label class="nuevo-check">
              <input type="checkbox" [name]="'doc-' + d.id" [checked]="elegidos().has(d.id)" (change)="alternar(d.id)" />
              <span>{{ d.nombreArchivo }}</span>
            </label>
          }
        }
      </fieldset>

      <div class="form-group">
        <label class="form-label" for="bd-instr"><i-lucide name="pen-line" [size]="16"></i-lucide><span>Instrucciones (opcional)</span></label>
        <textarea id="bd-instr" name="instr" class="form-control" rows="3" [maxlength]="max"
          placeholder="Por ejemplo: enfatizar el interés superior de los hijos. Sin nombres ni números personales."
          [ngModel]="instrucciones()" (ngModelChange)="instrucciones.set($event)"></textarea>
        <span class="nuevo-contador" [class.nuevo-contador-lleno]="instrucciones().length >= max">{{ instrucciones().length }} / {{ max }}</span>
      </div>

      @if (previa(); as p) {
        <div class="nuevo-previa" [attr.aria-live]="'polite'">
          <strong class="form-label"><i-lucide name="pen-line" [size]="16"></i-lucide><span>Así verá la IA tus instrucciones</span></strong>
          <div class="nuevo-previa-texto" [class.nuevo-previa-vieja]="!previaVigente()">@for (s of segmentos(); track $index) {@if (s.riesgo) {<span class="nuevo-riesgo" [attr.title]="'Posible dato personal: ' + s.riesgo">{{ s.texto }}</span>} @else if (s.categoria) {<span class="nuevo-seudo">{{ s.texto }}</span>} @else {<span>{{ s.texto }}</span>}}</div>
          @if (!previaVigente()) {
            <p class="text-muted nuevo-nota">Cambiaste el texto: vuelve a revisar las instrucciones.</p>
          } @else if (p.riesgos.length > 0) {
            <div class="alert alert-warning" role="alert">
              <i-lucide name="alert-triangle" [size]="16"></i-lucide>
              <span>Reescribe las instrucciones sin esos datos (marcados en rojo).</span>
            </div>
          } @else {
            <p class="nuevo-nota nuevo-ok">No se detectaron datos personales.</p>
          }
        </div>
      }

      @if (bloqueo(); as b) {
        <div class="alert alert-warning" role="alert">
          <i-lucide name="alert-triangle" [size]="16"></i-lucide>
          <span>{{ b.mensaje }}</span>
          @if (b.documentoId) {
            <button type="button" class="btn btn-secondary btn-sm" (click)="irARevision(b.documentoId)">Ir a la revisión</button>
          }
        </div>
      }
      @if (error(); as e) {
        <div class="alert alert-danger" role="alert">
          <i-lucide name="alert-circle" [size]="16"></i-lucide>
          <span>{{ e }}</span>
        </div>
      }

      <div class="nuevo-acciones">
        <button type="button" class="btn btn-secondary btn-sm" (click)="cancelar.emit()">Cancelar</button>
        <button type="submit" class="btn btn-primary btn-sm" [disabled]="!puedeCrear()">
          <i-lucide [name]="debeRevisar() ? 'eye' : 'sparkles'" [size]="15"></i-lucide>
          <span>{{ textoBoton() }}</span>
        </button>
      </div>
    </form>
  `
})
export class NuevoBorradorComponent implements OnInit {
  private documentosService = inject(DocumentosService);
  private redaccion = inject(RedaccionService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  readonly casoId = input.required<string>();
  /** Valores iniciales (p. ej. desde el agente): tipo, instrucciones y documentos revisados preseleccionados. */
  readonly tipoInicial = input<TipoEscrito | null>(null);
  readonly instruccionesIniciales = input('');
  /** En el panel lateral, «Ir a la revisión» se emite en vez de navegar. */
  readonly enPanel = input(false);
  readonly abrirRevision = output<string>();
  readonly creado = output<FlujoRedaccion>();
  readonly cancelar = output<void>();

  readonly tipos = TIPOS_ESCRITO;
  readonly max = MAX_INSTRUCCIONES;
  readonly tipo = signal<TipoEscrito>('demanda');
  readonly instrucciones = signal('');
  readonly documentos = signal<DocumentoResumen[]>([]);
  readonly elegidos = signal<ReadonlySet<string>>(new Set());
  readonly cargando = signal(true);
  readonly enviando = signal(false);
  readonly bloqueo = signal<{ mensaje: string; documentoId: string | null } | null>(null);
  readonly error = signal<string | null>(null);

  readonly revisados = computed(() => this.documentos().filter((d) => d.estadoAnonimizacion === 'revisado'));
  /** Vista previa de las instrucciones y el texto exacto con el que se pidió. */
  readonly previa = signal<PrevisualizacionInstrucciones | null>(null);
  private textoRevisado = '';
  readonly previaVigente = computed(() => this.previa() !== null && this.instrucciones().trim() === this.textoRevisado);
  readonly segmentos = computed(() => {
    const p = this.previa();
    return p ? segmentarAnonimoConRiesgos(p.textoAnonimo, p.riesgos) : [];
  });
  readonly debeRevisar = computed(() => this.instrucciones().trim().length > 0 && !this.previaVigente());
  readonly bloqueadoPorRiesgos = computed(() => this.previaVigente() && (this.previa()?.riesgos.length ?? 0) > 0);
  readonly puedeCrear = computed(() => !this.enviando() && this.elegidos().size > 0 && !this.bloqueadoPorRiesgos());
  readonly textoBoton = computed(() => {
    if (this.enviando()) return this.debeRevisar() ? 'Revisando…' : 'Creando…';
    return this.debeRevisar() ? 'Revisar instrucciones' : 'Generar borrador';
  });

  ngOnInit(): void {
    const inicial = this.tipoInicial();
    if (inicial) this.tipo.set(inicial);
    this.instrucciones.set(this.instruccionesIniciales().slice(0, MAX_INSTRUCCIONES));
    this.documentosService.listar(this.casoId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (docs) => {
        this.documentos.set(docs);
        if (inicial) this.elegidos.set(new Set(docs.filter((d) => d.estadoAnonimizacion === 'revisado').map((d) => d.id)));
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar los documentos del caso.');
        this.cargando.set(false);
      }
    });
  }

  alternar(id: string): void {
    this.elegidos.update((s) => {
      const copia = new Set(s);
      if (!copia.delete(id)) copia.add(id);
      return copia;
    });
  }

  irARevision(docId: string): void {
    if (this.enPanel()) {
      this.abrirRevision.emit(docId);
      return;
    }
    this.router.navigate(['/casos', this.casoId(), 'documentos', docId, 'anonimizacion']);
  }

  crear(): void {
    if (!this.puedeCrear()) return;
    if (this.debeRevisar()) {
      this.revisar();
      return;
    }
    this.enviando.set(true);
    this.bloqueo.set(null);
    this.error.set(null);
    const texto = this.instrucciones().trim();
    const huella = this.previa()?.huella;
    this.redaccion.crearFlujo(this.casoId(), {
      tipoEscrito: this.tipo(),
      documentoIds: [...this.elegidos()],
      ...(texto && huella ? { instrucciones: texto, instruccionesHuella: huella } : {})
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (flujo) => {
        this.enviando.set(false);
        this.creado.emit(flujo);
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.mostrarError(err);
      }
    });
  }

  private revisar(): void {
    const texto = this.instrucciones().trim();
    this.enviando.set(true);
    this.bloqueo.set(null);
    this.error.set(null);
    this.redaccion.previsualizarInstrucciones(this.casoId(), texto).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        this.textoRevisado = texto;
        this.previa.set(p);
        this.enviando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.error.set(mensajeDelServidor(err, 'No se pudieron revisar las instrucciones. Inténtalo de nuevo.'));
      }
    });
  }

  private mostrarError(err: HttpErrorResponse): void {
    const cuerpo = err.error as { campo?: string; codigo?: string } | null;
    if (err.status === 409 && cuerpo?.codigo === 'instrucciones_cambiaron') {
      this.textoRevisado = '';
      this.revisar();
      return;
    }
    if (err.status === 422 && cuerpo?.campo === 'instrucciones') {
      this.error.set('Las instrucciones contienen posibles datos personales: escríbelas sin nombres ni números.');
      return;
    }
    const b = bloqueoDeGuardia(err);
    if (b) {
      this.bloqueo.set({ mensaje: b.mensaje, documentoId: b.documentoId });
      return;
    }
    switch (err.status) {
      case 400: this.error.set(mensajeDelServidor(err, 'La solicitud no es válida.')); break;
      case 413: this.error.set(mensajeDelServidor(err, 'El texto es demasiado largo para enviarlo a la IA.')); break;
      case 429:
        this.error.set(cuerpo?.codigo === 'flujo_en_curso'
          ? 'Este caso ya tiene un borrador en curso. Espera a que termine.'
          : mensajeDelServidor(err, 'Tienes demasiados borradores en curso. Espera a que terminen.'));
        break;
      case 404: this.error.set('El caso no existe o todavía es una admisión: los borradores se generan desde un caso.'); break;
      default: this.error.set(mensajeDelServidor(err, 'No se pudo crear el borrador. Inténtalo de nuevo.'));
    }
  }
}
