import { AvisoIaComponent } from '../../../shared/aviso-ia/aviso-ia.component';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { PreferenciasService } from '../../../core/services/preferencias.service';
import { AgenteUiService } from '../agente-ui.service';
import { AgenteModalesComponent } from '../agente-modales/agente-modales.component';
import { ChatHiloComponent } from '../chat-hilo/chat-hilo.component';
import { ConversacionesListaComponent } from '../conversaciones-lista/conversaciones-lista.component';

const MOVIL = '(max-width: 768px)';

/** Agente «chat primero»: lista de conversaciones plegable a la izquierda y el chat ocupando el resto. En móvil la lista es un cajón. */
@Component({
  standalone: true,
  selector: 'app-agente-page',
  imports: [AvisoIaComponent, ConversacionesListaComponent, ChatHiloComponent, AgenteModalesComponent],
  templateUrl: './agente-page.component.html',
  styleUrl: './agente-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AgentePageComponent {
  private ui = inject(AgenteUiService);
  readonly preferencias = inject(PreferenciasService);
  private readonly consulta = window.matchMedia(MOVIL);

  readonly conversacionId = signal<string | null>(null);
  readonly recargaLista = signal(0);
  readonly movil = signal(this.consulta.matches);
  readonly cajonAbierto = signal(false);
  private readonly alCambiarPantalla = (e: MediaQueryListEvent): void => {
    this.movil.set(e.matches);
    this.cajonAbierto.set(false);
  };

  constructor() {
    this.consulta.addEventListener('change', this.alCambiarPantalla);
    inject(DestroyRef).onDestroy(() => {
      this.consulta.removeEventListener('change', this.alCambiarPantalla);
      this.ui.reiniciar();
    });
  }

  /** La lista está a la vista: desplegada en escritorio o con el cajón abierto en móvil. */
  listaVisible(): boolean {
    return this.movil() ? this.cajonAbierto() : !this.preferencias.listaAgentePlegada();
  }

  alternarLista(): void {
    if (this.movil()) this.cajonAbierto.update((v) => !v);
    else this.preferencias.alternarListaAgente();
  }

  abrir(id: string | null): void {
    this.conversacionId.set(id);
    this.cajonAbierto.set(false);
  }

  alCrearseConversacion(id: string): void {
    this.conversacionId.set(id);
    this.recargaLista.update((v) => v + 1);
  }
}
