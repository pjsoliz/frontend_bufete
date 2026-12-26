import { Injectable, computed, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { ConversacionResumen } from '../models/agente.model';
import { AgenteService } from './agente.service';
import { SwalService } from './swal.service';

const SONDEO_MS = 4000;

/**
 * Conversaciones del Agente y lo que está trabajando en ellas. Vive fuera de la pantalla del Agente: se puede lanzar algo en
 * varias conversaciones, irse a otra parte de la aplicación y recibir el aviso cuando cada una termina.
 */
@Injectable({ providedIn: 'root' })
export class ActividadAgenteService {
  private agente = inject(AgenteService);
  private swal = inject(SwalService);
  private espera: Subscription | null = null;
  private peticion: Subscription | null = null;

  readonly conversaciones = signal<ConversacionResumen[]>([]);
  readonly cargado = signal(false);
  readonly error = signal(false);
  /** Conversación que el abogado tiene delante: de esa no se avisa. */
  readonly abierta = signal<string | null>(null);
  /** Terminaron mientras se miraba otra cosa y aún no se abrieron. */
  readonly listas = signal<ReadonlySet<string>>(new Set());
  readonly trabajando = computed(() => this.conversaciones().filter((c) => c.procesando).length);

  /** Pide la lista ahora; si algo sigue en curso, la vuelve a pedir cada 4 s hasta que termine. */
  refrescar(): void {
    this.espera?.unsubscribe();
    this.peticion?.unsubscribe();
    this.peticion = this.agente.listarConversaciones().subscribe({
      next: (lista) => this.aplicar(lista),
      error: () => {
        this.error.set(true);
        this.cargado.set(true);
      }
    });
  }

  ver(id: string | null): void {
    this.abierta.set(id);
    if (id && this.listas().has(id)) this.listas.update((s) => new Set([...s].filter((x) => x !== id)));
  }

  /** Al cerrar sesión: nada de una cuenta pasa a la siguiente. */
  olvidar(): void {
    this.espera?.unsubscribe();
    this.peticion?.unsubscribe();
    this.conversaciones.set([]);
    this.listas.set(new Set());
    this.cargado.set(false);
    this.error.set(false);
    this.abierta.set(null);
  }

  private aplicar(lista: ConversacionResumen[]): void {
    const antes = new Set(this.conversaciones().filter((c) => c.procesando).map((c) => c.id));
    const terminadas = lista.filter((c) => antes.has(c.id) && !c.procesando && c.id !== this.abierta());
    this.conversaciones.set(lista);
    this.cargado.set(true);
    this.error.set(false);
    if (terminadas.length > 0) {
      this.listas.update((s) => new Set([...s, ...terminadas.map((c) => c.id)]));
      this.swal.toast(terminadas.length === 1 ? `Agente: terminó «${terminadas[0].titulo}»` : `Agente: terminaron ${terminadas.length} conversaciones`, 'info');
    }
    if (lista.some((c) => c.procesando)) this.espera = timer(SONDEO_MS).subscribe(() => this.refrescar());
  }
}
