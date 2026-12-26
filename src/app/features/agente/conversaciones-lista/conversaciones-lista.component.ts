import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideAngularModule } from 'lucide-angular';
import { AgenteService } from '../../../core/services/agente.service';
import { ActividadAgenteService } from '../../../core/services/actividad-agente.service';
import { SwalService } from '../../../core/services/swal.service';
import { ConversacionResumen } from '../../../core/models/agente.model';
import { fechaParaMostrar } from '../../../core/utils/fechas';

/** Lista de conversaciones del abogado (las 50 más recientes). El plegado y el cajón móvil los resuelve la pantalla. */
@Component({
  standalone: true,
  selector: 'app-conversaciones-lista',
  imports: [LucideAngularModule],
  styleUrl: './conversaciones-lista.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cl-cabecera">
      <h2 class="ag-titulo-seccion">Conversaciones</h2>
      <button type="button" class="btn btn-secondary btn-sm" (click)="nueva.emit()">
        <i-lucide name="plus" [size]="15"></i-lucide><span>Nueva</span>
      </button>
    </div>
    @if (cargando()) {
      <div class="ag-centro" role="status"><div class="spinner spinner-gold"></div></div>
    } @else if (error()) {
      <div class="ag-centro"><p>No se pudieron cargar las conversaciones.</p>
        <button type="button" class="btn btn-secondary btn-sm" (click)="recargar()">Reintentar</button></div>
    } @else if (conversaciones().length === 0) {
      <div class="ag-centro"><i-lucide name="inbox" [size]="26"></i-lucide><p>Aún no hay conversaciones.</p></div>
    } @else {
      <ul class="ag-lista cl-lista">
        @for (c of conversaciones(); track c.id) {
          <li class="cl-item" [class.cl-activa]="c.id === seleccionada()">
            <button type="button" class="cl-abrir" (click)="seleccionar.emit(c.id)" [attr.aria-current]="c.id === seleccionada() ? 'true' : null">
              <strong class="cl-titulo">{{ c.titulo }}</strong>
              <span class="ag-muted">
                @if (c.casoCodigo) { {{ c.casoCodigo }} · } @else { Consulta general · }
                {{ fecha(c.ultimoMensajeEn) }}
              </span>
              @if (c.procesando) {
                <span class="cl-estado"><span class="spinner cl-giro" aria-hidden="true"></span>Trabajando…</span>
              } @else if (actividad.listas().has(c.id)) {
                <span class="cl-estado cl-lista-ok"><i-lucide name="check-circle" [size]="13"></i-lucide>Terminó, sin leer</span>
              }
            </button>
            <button type="button" class="btn btn-secondary btn-icon-only cl-borrar" (click)="borrar(c)" [attr.aria-label]="'Borrar ' + c.titulo" title="Borrar">
              <i-lucide name="trash-2" [size]="15"></i-lucide>
            </button>
          </li>
        }
      </ul>
    }
  `
})
export class ConversacionesListaComponent {
  private agente = inject(AgenteService);
  private swal = inject(SwalService);
  private destroyRef = inject(DestroyRef);

  readonly seleccionada = input<string | null>(null);
  /** Sube de valor para pedir una recarga de la lista. */
  readonly recarga = input(0);
  readonly seleccionar = output<string>();
  readonly nueva = output<void>();
  readonly borrada = output<string>();

  readonly actividad = inject(ActividadAgenteService);
  readonly conversaciones = this.actividad.conversaciones;
  readonly cargando = computed(() => !this.actividad.cargado());
  readonly error = this.actividad.error;

  constructor() {
    effect(() => {
      this.recarga();
      untracked(() => this.actividad.refrescar());
    });
    effect(() => {
      const id = this.seleccionada();
      untracked(() => this.actividad.ver(id));
    });
    // Al salir de la pantalla no hay ninguna abierta: lo que termine se avisa.
    this.destroyRef.onDestroy(() => this.actividad.ver(null));
  }

  recargar(): void {
    this.actividad.refrescar();
  }

  fecha(valor: string | null): string {
    return valor ? fechaParaMostrar(valor).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '';
  }

  async borrar(c: ConversacionResumen): Promise<void> {
    const ok = await this.swal.confirmDelete('¿Borrar conversación?', 'Se borrarán sus mensajes. No se puede deshacer.');
    if (!ok) return;
    this.agente.borrarConversacion(c.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.swal.toast('Conversación borrada');
        this.borrada.emit(c.id);
        this.recargar();
      },
      error: (err: HttpErrorResponse) => {
        const enCurso = (err.error as { codigo?: string } | null)?.codigo === 'mensaje_en_curso';
        this.swal.error('No se pudo borrar', enCurso ? 'Espera a que termine la respuesta en curso.' : 'Inténtalo de nuevo.');
      }
    });
  }
}
