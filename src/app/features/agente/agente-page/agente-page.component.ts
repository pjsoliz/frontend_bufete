import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AgenteService } from '../../../core/services/agente.service';
import { TipoVinculo } from '../../../core/models/agente.model';
import { TipoEscrito } from '../../../core/models/redaccion.model';
import { PanelLateralComponent } from '../../../shared/panel-lateral/panel-lateral.component';
import { AccionAdmisionComponent } from '../accion-admision/accion-admision.component';
import { AccionDocumentoComponent } from '../accion-documento/accion-documento.component';
import { AccionMemorialComponent } from '../accion-memorial/accion-memorial.component';
import { AccionPedida, ChatHiloComponent } from '../chat-hilo/chat-hilo.component';
import { ConversacionesListaComponent } from '../conversaciones-lista/conversaciones-lista.component';

type PanelAgente = 'admision' | 'documento' | 'memorial';

interface ContextoAccion {
  conversacionId: string | null;
  casoId: string;
  tipoEscrito: TipoEscrito;
  puntosClave: string[];
}

const TITULO: Record<PanelAgente, string> = {
  admision: 'Nuevo asunto desde un documento',
  documento: 'Analizar o responder un documento',
  memorial: 'Elaborar un memorial'
};

const VACIO: ContextoAccion = { conversacionId: null, casoId: '', tipoEscrito: 'memorial', puntosClave: [] };

/** Pantalla del Agente: cuatro acciones rápidas y, debajo, conversaciones y chat. Los detalles se abren en un panel lateral. */
@Component({
  standalone: true,
  selector: 'app-agente-page',
  imports: [LucideAngularModule, PanelLateralComponent, ConversacionesListaComponent, ChatHiloComponent, AccionAdmisionComponent, AccionDocumentoComponent, AccionMemorialComponent],
  templateUrl: './agente-page.component.html',
  styleUrl: './agente-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AgentePageComponent {
  private agente = inject(AgenteService);
  private destroyRef = inject(DestroyRef);

  readonly especialidades = toSignal(this.agente.especialidades().pipe(catchError(() => of([]))), { initialValue: [] });
  private readonly hilo = viewChild(ChatHiloComponent);
  readonly conversacionId = signal<string | null>(null);
  readonly recargaLista = signal(0);
  readonly recargaHilo = signal(0);
  readonly panel = signal<PanelAgente | null>(null);
  readonly contexto = signal<ContextoAccion>(VACIO);
  readonly titulo = computed(() => {
    const p = this.panel();
    return p ? TITULO[p] : '';
  });

  preguntar(): void {
    this.conversacionId.set(null);
    document.getElementById('ag-chat')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => this.hilo()?.enfocar());
  }

  abrir(panel: PanelAgente): void {
    this.contexto.set({ ...VACIO, conversacionId: this.conversacionId() });
    this.panel.set(panel);
  }

  alCrearseConversacion(id: string): void {
    this.conversacionId.set(id);
    this.recargaLista.update((v) => v + 1);
  }

  alPedirAccion(p: AccionPedida): void {
    const tipo = p.accion.tipo;
    this.contexto.set({
      conversacionId: p.conversacionId,
      casoId: p.casoId ?? '',
      tipoEscrito: p.accion.tipoEscrito ?? 'memorial',
      puntosClave: p.accion.puntosClave
    });
    this.panel.set(tipo === 'redactar' ? 'memorial' : tipo === 'analizar_documento' ? 'documento' : tipo === 'admision' ? 'admision' : null);
  }

  /** Registra en la conversación lo que se hizo desde el panel (solo el vínculo; no se envía contenido). */
  alVincular(v: { tipo: TipoVinculo; id: string }): void {
    const conv = this.contexto().conversacionId;
    if (!conv) return;
    this.agente.vincular(conv, v.tipo, v.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.recargaHilo.update((n) => n + 1);
        this.recargaLista.update((n) => n + 1);
      },
      error: () => undefined
    });
  }

  cerrarPanel(): void {
    this.panel.set(null);
  }
}
