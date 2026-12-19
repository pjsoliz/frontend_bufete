import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, of, switchMap, timer } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AgenteService } from '../../../core/services/agente.service';
import { AVISO_IA, ConversacionVista } from '../../../core/models/agente.model';
import { ChatEntradaComponent } from '../chat-entrada/chat-entrada.component';
import { ChatMensajeComponent } from '../chat-mensaje/chat-mensaje.component';
import { SUGERENCIAS } from '../acciones-rapidas';
import { AgenteUiService } from '../agente-ui.service';

const SONDEO_MS = 1500;

/** Hilo de una conversación: mensajes, sondeo mientras haya respuesta en proceso y caja de escritura. */
@Component({
  standalone: true,
  selector: 'app-chat-hilo',
  imports: [LucideAngularModule, ChatMensajeComponent, ChatEntradaComponent],
  templateUrl: './chat-hilo.component.html',
  styleUrl: './chat-hilo.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChatHiloComponent {
  private agente = inject(AgenteService);
  private destroyRef = inject(DestroyRef);
  private ui = inject(AgenteUiService);

  /** null = conversación nueva (se crea al enviar el primer mensaje). */
  readonly conversacionId = input<string | null>(null);
  /** Sube de valor para pedir una recarga (p. ej. tras vincular una acción). */
  readonly recarga = input(0);
  readonly conversacionCreada = output<string>();
  /** La lista de conversaciones está a la vista (escritorio) o abierta (móvil). */
  readonly listaVisible = input(true);
  readonly alternarLista = output<void>();
  readonly nueva = output<void>();
  readonly cambio = output<void>();

  readonly aviso = AVISO_IA;
  readonly sugerencias = SUGERENCIAS;
  readonly conversacion = signal<ConversacionVista | null>(null);
  readonly cargando = signal(false);
  readonly error = signal(false);
  private readonly version = signal(0);
  readonly titulo = computed(() => this.conversacion()?.titulo ?? 'Nueva conversación');
  readonly casoDeConversacion = computed(() => this.conversacion()?.casoId ?? null);
  readonly mensajes = computed(() => this.conversacion()?.mensajes ?? []);
  readonly hayProcesando = computed(() => this.mensajes().some((m) => m.estado === 'procesando'));
  private ultimaMarca = '';
  private readonly lista =viewChild<ElementRef<HTMLElement>>('lista');

  constructor() {
    toObservable(computed(() => ({ id: this.conversacionId(), v: this.version(), r: this.recarga() }))).pipe(
      switchMap(({ id }) => {
        if (!id) {
          this.conversacion.set(null);
          this.cargando.set(false);
          return EMPTY;
        }
        this.cargando.set(this.conversacion()?.id !== id);
        this.error.set(false);
        return this.agente.obtenerConversacion(id).pipe(catchError(() => {
          this.error.set(true);
          this.cargando.set(false);
          return EMPTY;
        }));
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((c) => this.aplicar(c));

    // Sondeo cada 1,5 s mientras haya un mensaje procesando.
    toObservable(this.hayProcesando).pipe(
      switchMap((p) => (p ? timer(SONDEO_MS, SONDEO_MS) : EMPTY)),
      switchMap(() => {
        const id = this.conversacionId();
        return id ? this.agente.obtenerConversacion(id).pipe(catchError(() => EMPTY)) : of(null);
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((c) => {
      if (c) {
        const antes = this.hayProcesando();
        this.aplicar(c);
        if (antes && !this.hayProcesando()) this.cambio.emit();
      }
    });

    // Solo se baja al final cuando llega un mensaje nuevo (o cambia el último), no en cada sondeo.
    afterRenderEffect(() => {
      const m = this.mensajes();
      const marca = `${m.length}|${m[m.length - 1]?.id ?? ''}`;
      const el = this.lista()?.nativeElement;
      if (el && marca !== this.ultimaMarca) {
        this.ultimaMarca = marca;
        el.scrollTop = el.scrollHeight;
      }
    });
  }

  private aplicar(c: ConversacionVista): void {
    if (c.id !== this.conversacionId()) return;
    this.conversacion.set(c);
    this.cargando.set(false);
  }

  alEnviar(): void {
    this.version.update((v) => v + 1);
    this.cambio.emit();
  }

  /** Una sugerencia del estado vacío activa la acción correspondiente en la caja de mensaje. */
  sugerir(i: number): void {
    const s = SUGERENCIAS[i];
    this.ui.pedir(s.intencion ? { intencion: s.intencion, tipoEscrito: s.tipoEscrito } : { intencion: null, texto: s.texto });
  }
}
