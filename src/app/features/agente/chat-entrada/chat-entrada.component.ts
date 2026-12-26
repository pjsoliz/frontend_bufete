import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { EMPTY, Observable, catchError, map, of, switchMap, throwError } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AdmisionesService } from '../../../core/services/admisiones.service';
import { AgenteService } from '../../../core/services/agente.service';
import { AuthService } from '../../../core/services/auth.service';
import { mensajeErrorRevision } from '../../../core/services/revisiones.service';
import { AVISO_SIN_CASO, ConfirmarAnonimizacion, RequisitosEscrito } from '../../../core/models/agente.model';
import { DocumentoResumen } from '../../../core/models/documento.model';
import { NuevoFlujo, TipoEscrito } from '../../../core/models/redaccion.model';
import { bloqueoDeGuardia } from '../../../core/utils/ia-errores';
import { mensajeErrorAccion, mensajeErrorChat } from '../agente-errores';
import { AccionRapida, ES_REDACCION, Intencion, accionDe } from '../acciones-rapidas';
import { AgenteUiService } from '../agente-ui.service';
import { ChatAccionesService } from '../chat-acciones.service';
import { ChatAccionesComponent } from '../chat-acciones/chat-acciones.component';
import { ChatAdjuntosComponent } from '../chat-adjuntos/chat-adjuntos.component';
import { ChatContextoComponent } from '../chat-contexto/chat-contexto.component';
import { Contexto, Resultado } from './chat-entrada.tipos';

const MAX_TEXTO = 4000;
const MSG_RIESGO = 'Las indicaciones contienen posibles datos personales: escríbelas sin nombres ni números.';

/**
 * Caja de mensaje única del Agente: texto, clip para adjuntar, chip de caso y acciones rápidas.
 * Sin acción elegida envía un mensaje al chat; con una acción elegida, el mismo botón la lanza.
 */
@Component({
  standalone: true,
  selector: 'app-chat-entrada',
  imports: [FormsModule, LucideAngularModule, ChatAccionesComponent, ChatAdjuntosComponent, ChatContextoComponent],
  templateUrl: './chat-entrada.component.html',
  styleUrl: './chat-entrada.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChatEntradaComponent {
  private agente = inject(AgenteService);
  private acciones = inject(ChatAccionesService);
  private admisiones = inject(AdmisionesService);
  private ui = inject(AgenteUiService);
  private destroyRef = inject(DestroyRef);
  readonly esAdmin = inject(AuthService).isAdmin();
  private readonly caja = viewChild<ElementRef<HTMLTextAreaElement>>('caja');
  private readonly adjuntos = viewChild(ChatAdjuntosComponent);

  /** Conversación abierta; null = todavía no existe (se crea al enviar). */
  readonly conversacionId = input<string | null>(null);
  /** Caso de la conversación abierta (no se puede cambiar una vez creada). */
  readonly casoDeConversacion = input<string | null>(null);
  readonly ocupado = input(false);
  readonly conversacionCreada = output<string>();
  readonly enviado = output<void>();

  readonly max = MAX_TEXTO;
  readonly avisoSinCaso = AVISO_SIN_CASO;
  readonly texto = signal('');
  readonly intencion = signal<Intencion | null>(null);
  readonly tipoEscrito = signal<TipoEscrito | null>(null);
  readonly casoElegido = signal('');
  readonly abogadoElegido = signal('');
  readonly admisionId = signal('');
  readonly seleccion = signal<DocumentoResumen[]>([]);
  readonly documentosAmbito = signal<DocumentoResumen[]>([]);
  readonly requisitos = signal<RequisitosEscrito | null>(null);
  readonly enviando = signal(false);
  readonly error = signal<string | null>(null);
  /** Documento que la guardia rechazó: el aviso de error ofrece abrir su revisión. */
  readonly porRevisar = signal<string | null>(null);
  readonly confirmacion = signal<ConfirmarAnonimizacion | null>(null);
  readonly resaltado = signal(false);
  private creadaAqui: string | null = null;
  private tuvoConversacion = false;
  private creandoAdmision = false;
  private admisionUsada = false;

  readonly accion = computed<AccionRapida | null>(() => accionDe(this.intencion()));
  /** Caso al que apunta la caja: el de la conversación abierta o el que se elige en el chip. */
  readonly caso = computed(() => (this.conversacionId() ? this.casoDeConversacion() ?? '' : this.casoElegido()));
  /** Analizar sin caso: el documento va a una admisión y, tras el análisis, se decide qué guardar. */
  readonly esAdmision = computed(() => this.intencion() === 'analizar' && !this.caso());
  readonly esPregunta = computed(() => this.intencion() === 'preguntar');
  readonly tipoEfectivo = computed<TipoEscrito>(() => this.accion()?.tipoEscrito ?? this.tipoEscrito() ?? 'memorial');
  readonly ambito = computed(() => (this.esAdmision() ? this.admisionId() : this.caso()));
  readonly listos = computed(() => this.seleccion().filter((d) => d.estadoAnonimizacion === 'revisado'));
  readonly maxAdjuntos = computed(() => (this.accion()?.documentos === 'uno' ? 1 : 3));
  readonly bloqueos = computed(() => (this.requisitos()?.faltantes ?? []).filter((f) => f.gravedad === 'bloquea').map((f) => f.mensaje));
  readonly avisos = computed(() => (this.requisitos()?.faltantes ?? []).filter((f) => f.gravedad === 'aviso').map((f) => f.mensaje));
  readonly motivoAdjuntar = computed(() => (this.esAdmision() ? 'Preparando el documento…' : 'Elige un caso, o usa «Analizar documento» para adjuntar uno sin caso.'));
  readonly faltaAbogado = computed(() => !this.conversacionId() && this.esAdmin && !this.caso() && !this.abogadoElegido());

  /** Lo siguiente que debe hacer el abogado antes de enviar; null si ya puede. */
  readonly problema = computed<string | null>(() => {
    const a = this.accion();
    const sel = this.seleccion();
    const sinListos = sel.length > this.listos().length ? 'Espera a que el documento esté «Listo» (o pulsa «Revisar» en su chip).' : null;
    if (!a || this.esPregunta()) return sinListos;
    if (a.clave === 'redactar' && !this.tipoEscrito()) return 'Elige qué tipo de documento quieres redactar.';
    if (a.necesitaCaso && !this.caso()) {
      return this.conversacionId() ? 'Esta conversación es una consulta general: empieza una nueva y elige un caso.' : 'Elige un caso en el chip de abajo.';
    }
    if (this.esAdmision() && this.faltaAbogado()) return 'Elige el abogado dueño del documento en el chip de abajo.';
    if (a.documentos === 'uno' && sel.length === 0) return 'Adjunta el documento con el clip.';
    return sinListos;
  });

  readonly puedeEnviar = computed(() => {
    if (this.enviando()) return false;
    if (this.accion() && !this.esPregunta()) return !this.problema() && this.bloqueos().length === 0 && (!this.esAdmision() || !!this.admisionId());
    return this.texto().trim().length > 0 && !this.ocupado() && !this.faltaAbogado() && !this.problema();
  });

  constructor() {
    toObservable(computed(() => ({ caso: this.caso(), tipo: this.tipoEfectivo(), activo: ES_REDACCION(this.intencion()) && (this.intencion() !== 'redactar' || !!this.tipoEscrito()), r: this.ui.refrescoDocumentos(), n: this.documentosAmbito().length }))).pipe(
      switchMap(({ caso, tipo, activo }) => {
        this.requisitos.set(null);
        return activo && caso ? this.agente.requisitos(caso, tipo).pipe(catchError(() => EMPTY)) : EMPTY;
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((r) => this.requisitos.set(r));

    // Analizar sin caso: los documentos se suben a una admisión que se prepara al elegir la acción.
    // Si el abogado cambia de idea (elige un caso u otra acción), la admisión sin usar se descarta.
    effect(() => {
      if (this.esAdmision() && !this.admisionId() && !(this.esAdmin && !this.abogadoElegido())) untracked(() => this.prepararAdmision());
      else if (!this.esAdmision() && this.admisionId()) untracked(() => this.descartarAdmision(false));
    });
    // Peticiones de otras piezas (sugerencias, botón del asistente, tarjetas).
    effect(() => {
      const s = this.ui.solicitud();
      if (!s) return;
      untracked(() => {
        this.intencion.set(s.intencion);
        if (s.tipoEscrito) this.tipoEscrito.set(s.tipoEscrito);
        if (s.texto !== undefined) this.texto.set(s.texto.slice(0, MAX_TEXTO));
        this.ui.solicitud.set(null);
        this.enfocar();
      });
    });
    // Al pulsar «Nueva» (id vuelve a null) se olvida la conversación creada aquí para no reutilizarla.
    effect(() => {
      const id = this.conversacionId();
      untracked(() => {
        if (!id && this.tuvoConversacion) this.creadaAqui = null;
        // Al pasar a otra conversación no se arrastra la confirmación ni el error de la anterior.
        if (id !== this.creadaAqui) {
          this.confirmacion.set(null);
          this.error.set(null);
          this.porRevisar.set(null);
        }
        this.tuvoConversacion = !!id;
      });
    });
    this.destroyRef.onDestroy(() => this.descartarAdmision(true));
  }

  /** Pone el foco en la caja de texto con un resaltado breve. */
  enfocar(): void {
    setTimeout(() => this.caja()?.nativeElement.focus());
    this.resaltado.set(true);
    setTimeout(() => this.resaltado.set(false), 1500);
  }

  cambioTexto(valor: string): void {
    this.texto.set(valor);
    if (this.confirmacion()) this.confirmacion.set(null);
  }

  alTeclear(evento: KeyboardEvent): void {
    if (evento.key === 'Enter' && !evento.shiftKey && !evento.isComposing) {
      evento.preventDefault();
      this.enviar();
    }
  }

  abrirRevision(documentoId: string): void {
    this.error.set(null);
    this.ui.abrir({ tipo: 'anonimizacion', casoId: this.ambito(), documentoId, ...(this.esAdmision() ? { volver: 'admision' as const } : {}) });
  }

  confirmar(): void {
    const c = this.confirmacion();
    if (c) this.enviar(c.huella);
  }

  enviar(huella?: string): void {
    if (!this.puedeEnviar()) return;
    this.enviando.set(true);
    this.error.set(null);
    this.porRevisar.set(null);
    const a = this.esPregunta() ? null : this.accion();
    const ctx: Contexto = { caso: this.caso(), admision: this.admisionId(), documentoIds: this.listos().map((d) => d.id), tipo: this.tipoEfectivo(), texto: this.texto().trim() };
    this.asegurarConversacion().pipe(
      switchMap((id) => (a ? this.lanzar(id, a, ctx, huella) : this.enviarChat(id, ctx, huella))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (r) => {
        this.enviando.set(false);
        if (r === 'hecho') this.terminar();
      },
      error: (err: unknown) => this.alFallar(err, a)
    });
  }

  private enviarChat(id: string, ctx: Contexto, huella?: string): Observable<Resultado> {
    const documentoIds = ctx.documentoIds.length > 0 ? { documentoIds: ctx.documentoIds } : {};
    return this.agente.enviarMensaje(id, { texto: ctx.texto, ...(huella ? { huella } : {}), ...documentoIds }).pipe(map((): Resultado => 'hecho'));
  }

  private lanzar(id: string, a: AccionRapida, ctx: Contexto, huella?: string): Observable<Resultado> {
    const hecho = map((): Resultado => 'hecho');
    switch (a.clave) {
      case 'analizar': {
        const sinCaso = this.esAdmision();
        const lanzada = sinCaso ? this.acciones.analizarSinCaso(id, ctx.admision, ctx.documentoIds[0]) : this.acciones.analizar(id, ctx.caso, ctx.documentoIds[0]);
        return lanzada.pipe(map((): Resultado => {
          this.admisionUsada = sinCaso;
          return 'hecho';
        }));
      }
      case 'revisar': return this.acciones.revisar(id, ctx.caso, ctx.documentoIds[0]).pipe(hecho);
      default: return this.redactar(id, ctx, huella);
    }
  }

  /** Las indicaciones se anonimizan primero; si cambian, se muestran al abogado y se confirman con la huella. */
  private redactar(id: string, ctx: Contexto, huella?: string): Observable<Resultado> {
    const base: NuevoFlujo = { tipoEscrito: ctx.tipo, documentoIds: ctx.documentoIds };
    const crear = (h?: string): Observable<Resultado> =>
      this.acciones.redactar(id, ctx.caso, ctx.texto && h ? { ...base, instrucciones: ctx.texto, instruccionesHuella: h } : base).pipe(map((): Resultado => 'hecho'));
    if (!ctx.texto) return crear();
    if (huella) return crear(huella);
    return this.acciones.previsualizar(ctx.caso, ctx.texto).pipe(switchMap((p) => {
      if (p.riesgos.length > 0) return throwError(() => new Error('riesgo_instrucciones'));
      if (p.textoAnonimo.trim() === ctx.texto) return crear(p.huella);
      this.confirmacion.set({ codigo: 'confirmar_anonimizacion', textoAnonimo: p.textoAnonimo, riesgos: p.riesgos, huella: p.huella });
      return of<Resultado>('confirmar');
    }));
  }

  private terminar(): void {
    this.texto.set('');
    this.confirmacion.set(null);
    this.intencion.set(null);
    this.adjuntos()?.limpiar();
    if (this.admisionUsada) { this.admisionId.set(''); this.admisionUsada = false; }
    this.creadaAqui = null;
    this.enviado.emit();
  }

  private asegurarConversacion(): Observable<string> {
    const existente = this.conversacionId() ?? this.creadaAqui;
    if (existente) return of(existente);
    const casoId = this.caso();
    return this.agente.crearConversacion(casoId ? { casoId } : this.esAdmin ? { abogadoId: this.abogadoElegido() } : {}).pipe(
      map((c) => {
        this.creadaAqui = c.id;
        this.conversacionCreada.emit(c.id);
        return c.id;
      })
    );
  }

  private prepararAdmision(): void {
    if (this.creandoAdmision) return;
    this.creandoAdmision = true;
    this.admisiones.crear(this.esAdmin ? this.abogadoElegido() : undefined).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (a) => {
        this.creandoAdmision = false;
        this.admisionId.set(a.id);
      },
      error: () => {
        this.creandoAdmision = false;
        this.intencion.set(null);
        this.error.set('No se pudo preparar el documento sin caso. Inténtalo de nuevo.');
      }
    });
  }

  /** Elimina la admisión sin usar: al salir (solo si está vacía) o cuando el abogado deja de analizar sin caso. */
  private descartarAdmision(soloVacia: boolean): void {
    const id = this.admisionId();
    if (!id || this.admisionUsada || this.enviando() || (soloVacia && this.documentosAmbito().length > 0)) return;
    this.admisionId.set('');
    this.admisiones.descartar(id).subscribe({ error: () => undefined });
  }

  private alFallar(err: unknown, a: AccionRapida | null): void {
    this.enviando.set(false);
    if (!(err instanceof HttpErrorResponse)) {
      this.error.set(err instanceof Error && err.message === 'riesgo_instrucciones' ? MSG_RIESGO : 'No se pudo completar la acción. Inténtalo de nuevo.');
      return;
    }
    const cuerpo = err.error as Partial<ConfirmarAnonimizacion> | null;
    if (err.status === 409 && cuerpo?.codigo === 'confirmar_anonimizacion' && cuerpo.textoAnonimo && cuerpo.huella) {
      this.confirmacion.set({ codigo: 'confirmar_anonimizacion', textoAnonimo: cuerpo.textoAnonimo, riesgos: cuerpo.riesgos ?? [], huella: cuerpo.huella });
      return;
    }
    this.confirmacion.set(null);
    this.porRevisar.set(bloqueoDeGuardia(err)?.documentoId ?? null);
    this.error.set(!a ? mensajeErrorChat(err) : a.clave === 'revisar' ? mensajeErrorRevision(err) : mensajeErrorAccion(err));
  }
}
