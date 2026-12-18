import { ChangeDetectionStrategy, Component, DestroyRef, computed, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable, catchError, of, switchMap, tap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AgenteService } from '../../../core/services/agente.service';
import { DocumentosService } from '../../../core/services/documentos.service';
import { AVISO_SIN_CASO, ConfirmarAnonimizacion } from '../../../core/models/agente.model';
import { DocumentoResumen } from '../../../core/models/documento.model';
import { mensajeErrorChat } from '../agente-errores';
import { AuthService } from '../../../core/services/auth.service';
import { SelectorAbogadoComponent } from '../compartido/selector-abogado.component';
import { SelectorCasoComponent } from '../compartido/selector-caso.component';

const MAX_TEXTO = 4000;
const MAX_DOCS = 3;

/** Caja de escritura del chat: caso opcional, documentos revisados y confirmación de anonimización. */
@Component({
  standalone: true,
  selector: 'app-chat-entrada',
  imports: [FormsModule, LucideAngularModule, SelectorCasoComponent, SelectorAbogadoComponent],
  templateUrl: './chat-entrada.component.html',
  styleUrl: './chat-entrada.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChatEntradaComponent {
  private agente = inject(AgenteService);
  private documentosService = inject(DocumentosService);
  private destroyRef = inject(DestroyRef);
  readonly esAdmin = inject(AuthService).isAdmin();
  readonly abogadoElegido = signal('');
  readonly resaltado = signal(false);
  private readonly caja = viewChild<ElementRef<HTMLTextAreaElement>>('caja');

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
  readonly casoElegido = signal('');
  readonly documentos = signal<DocumentoResumen[]>([]);
  readonly adjuntos = signal<ReadonlySet<string>>(new Set());
  readonly enviando = signal(false);
  readonly error = signal<string | null>(null);
  readonly confirmacion = signal<ConfirmarAnonimizacion | null>(null);
  private creadaAqui: string | null = null;

  readonly caso = computed(() => (this.conversacionId() ? this.casoDeConversacion() ?? '' : this.casoElegido()));
  readonly revisados = computed(() => this.documentos().filter((d) => d.estadoAnonimizacion === 'revisado'));
  /** El admin necesita indicar el abogado cuando la conversación nueva no tiene caso. */
  readonly falta = computed(() => !this.conversacionId() && this.esAdmin && !this.casoElegido() && !this.abogadoElegido());
  readonly puedeEnviar = computed(() => this.texto().trim().length > 0 && !this.enviando() && !this.ocupado() && !this.falta());

  /** Pone el foco en la caja de texto con un resaltado breve. */
  enfocar(): void {
    this.caja()?.nativeElement.focus();
    this.resaltado.set(true);
    setTimeout(() => this.resaltado.set(false), 1500);
  }

  constructor() {
    toObservable(this.caso).pipe(
      tap(() => {
        this.adjuntos.set(new Set());
        this.documentos.set([]);
      }),
      switchMap((caso) => (caso ? this.documentosService.listar(caso).pipe(catchError(() => of([] as DocumentoResumen[]))) : of([] as DocumentoResumen[]))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((d) => this.documentos.set(d));
  }

  alternar(id: string): void {
    this.adjuntos.update((s) => {
      const copia = new Set(s);
      if (!copia.delete(id) && copia.size < MAX_DOCS) copia.add(id);
      return copia;
    });
  }

  cambioTexto(valor: string): void {
    this.texto.set(valor);
    if (this.confirmacion()) this.confirmacion.set(null);
  }

  alTeclear(evento: KeyboardEvent): void {
    if (evento.key === 'Enter' && (evento.ctrlKey || evento.metaKey)) {
      evento.preventDefault();
      this.enviar();
    }
  }

  enviar(huella?: string): void {
    if (!this.puedeEnviar()) return;
    this.enviando.set(true);
    this.error.set(null);
    const documentoIds = [...this.adjuntos()];
    this.asegurarConversacion().pipe(
      switchMap((id) => this.agente.enviarMensaje(id, {
        texto: this.texto().trim(),
        ...(huella ? { huella } : {}),
        ...(documentoIds.length > 0 ? { documentoIds } : {})
      })),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: () => {
        this.enviando.set(false);
        this.texto.set('');
        this.confirmacion.set(null);
        this.creadaAqui = null;
        this.enviado.emit();
      },
      error: (err: HttpErrorResponse) => this.alFallar(err)
    });
  }

  confirmar(): void {
    const c = this.confirmacion();
    if (c) this.enviar(c.huella);
  }

  private asegurarConversacion(): Observable<string> {
    const existente = this.conversacionId() ?? this.creadaAqui;
    if (existente) return of(existente);
    const casoId = this.casoElegido();
    return this.agente.crearConversacion(casoId ? { casoId } : this.esAdmin ? { abogadoId: this.abogadoElegido() } : {}).pipe(
      switchMap((c) => {
        this.creadaAqui = c.id;
        this.conversacionCreada.emit(c.id);
        return of(c.id);
      })
    );
  }

  private alFallar(err: HttpErrorResponse): void {
    this.enviando.set(false);
    const cuerpo = err.error as Partial<ConfirmarAnonimizacion> & { codigo?: string } | null;
    if (err.status === 409 && cuerpo?.codigo === 'confirmar_anonimizacion' && cuerpo.textoAnonimo && cuerpo.huella) {
      this.confirmacion.set({ codigo: 'confirmar_anonimizacion', textoAnonimo: cuerpo.textoAnonimo, riesgos: cuerpo.riesgos ?? [], huella: cuerpo.huella });
      return;
    }
    this.confirmacion.set(null);
    this.error.set(mensajeErrorChat(err));
  }
}
