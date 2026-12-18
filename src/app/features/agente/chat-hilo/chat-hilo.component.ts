import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, of, switchMap, timer } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AgenteService } from '../../../core/services/agente.service';
import { AVISO_IA, AccionSugerida, ConversacionVista } from '../../../core/models/agente.model';
import { ChatEntradaComponent } from '../chat-entrada/chat-entrada.component';
import { ChatMensajeComponent } from '../chat-mensaje/chat-mensaje.component';

const SONDEO_MS = 1500;

export interface AccionPedida {
  accion: AccionSugerida;
  conversacionId: string;
  casoId: string | null;
}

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

  /** null = conversación nueva (se crea al enviar el primer mensaje). */
  readonly conversacionId = input<string | null>(null);
  /** Sube de valor para pedir una recarga (p. ej. tras vincular una acción). */
  readonly recarga = input(0);
  readonly conversacionCreada = output<string>();
  readonly accionPedida = output<AccionPedida>();
  readonly cambio = output<void>();

  readonly aviso = AVISO_IA;
  readonly conversacion = signal<ConversacionVista | null>(null);
  readonly cargando = signal(false);
  readonly error = signal(false);
  private readonly version = signal(0);
  readonly mensajes = computed(() => this.conversacion()?.mensajes ?? []);
  readonly hayProcesando = computed(() => this.mensajes().some((m) => m.estado === 'procesando'));
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');
  private readonly entrada = viewChild(ChatEntradaComponent);

  enfocar(): void {
    this.entrada()?.enfocar();
  }

  constructor() {
    toObservable(computed(() => ({ id: this.conversacionId(), v: this.version(), r: this.recarga() }))).pipe(
      switchMap(({ id }) => {
        if (!id) {
          this.conversacion.set(null);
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

    afterRenderEffect(() => {
      this.mensajes();
      const el = this.lista()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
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

  alElegirAccion(accion: AccionSugerida): void {
    const c = this.conversacion();
    if (c) this.accionPedida.emit({ accion, conversacionId: c.id, casoId: c.casoId });
  }
}
