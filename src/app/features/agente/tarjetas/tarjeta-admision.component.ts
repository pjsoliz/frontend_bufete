import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, switchMap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AdmisionesService } from '../../../core/services/admisiones.service';
import { ConfirmarPasosRespuesta } from '../../../core/models/admision.model';
import { SwalService } from '../../../core/services/swal.service';
import { AnalisisService } from '../../../core/services/analisis.service';
import { AgenteUiService } from '../agente-ui.service';
import { TarjetaAnalisisComponent } from './tarjeta-analisis.component';
import { TarjetaPasosComponent } from './admision/tarjeta-pasos.component';

/**
 * Documento sin caso analizado desde el chat: primero la tarjeta del análisis y, al terminar, la tarjeta de pasos
 * («¿Qué hacemos con este documento?»). Si la admisión ya se consumió, solo muestra cómo terminó.
 */
@Component({
  standalone: true,
  selector: 'app-tarjeta-admision',
  imports: [LucideAngularModule, TarjetaAnalisisComponent, TarjetaPasosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./tarjeta.css', './tarjeta-admision.component.css'],
  template: `
    @switch (estado()) {
      @case ('confirmada') {
        <p class="ta-vacia"><i-lucide name="check-circle" [size]="15"></i-lucide> Documento sin caso: ya se guardó el cliente y el documento quedó en su caso (o en uno nuevo).</p>
      }
      @case ('cerrada') {
        <p class="ta-vacia"><i-lucide name="check-circle" [size]="15"></i-lucide> Documento sin caso: se guardó solo el cliente; el documento y su análisis se descartaron.</p>
      }
      @default {
        @if (error(); as e) {
          <div class="alert alert-danger" role="alert"><i-lucide name="alert-circle" [size]="16"></i-lucide><span>{{ e }}</span></div>
        } @else if (analisisId(); as a) {
          <app-tarjeta-analisis [casoId]="admisionId()" [analisisId]="a" [esAdmision]="true" [sinVerCompleto]="sinVerCompleto()" (completado)="alCompletar($event)" (fallido)="analisisFallido.set(true)" />
          @if (analisisFallido() && !descartado()) {
            <div class="ta-acciones"><button type="button" class="btn btn-secondary btn-sm" (click)="descartar()"><i-lucide name="trash-2" [size]="15"></i-lucide><span>Descartar documento</span></button></div>
          }
          @if (descartado()) { <p class="ta-vacia"><i-lucide name="info" [size]="15"></i-lucide> Se descartó el documento. No se guardó nada.</p> }
          @if (analisisListo()) { <app-tarjeta-pasos [admisionId]="admisionId()" [crearAuto]="sesionNueva()" (consumida)="alConsumir($event)" /> }
        } @else {
          <div class="ta-estado" role="status"><div class="spinner spinner-sm spinner-gold"></div><span>Preparando el análisis…</span></div>
        }
      }
    }
  `
})
export class TarjetaAdmisionComponent implements OnInit {
  private admisiones = inject(AdmisionesService);
  private analisis = inject(AnalisisService);
  private ui = inject(AgenteUiService);
  private anfitrion = inject<ElementRef<HTMLElement>>(ElementRef);
  private swal = inject(SwalService);
  private destroyRef = inject(DestroyRef);

  readonly admisionId = input.required<string>();
  /** `pendiente`, `confirmada` o `cerrada` (`eliminado` lo resuelve la tarjeta de acción). */
  readonly estado = input('pendiente');

  readonly analisisId = signal<string | null>(null);
  readonly analisisListo = signal(false);
  readonly consumida = signal(false);
  readonly analisisFallido = signal(false);
  readonly descartado = signal(false);
  /** Se vio el análisis en curso: es la sesión en que se analizó, así que se puede preparar el guardado solo. */
  readonly sesionNueva = signal(false);
  private readonly resultado = signal<ConfirmarPasosRespuesta | null>(null);
  /** Si el documento pasó a un caso existente o se descartó, el análisis ya no existe. */
  readonly sinVerCompleto = computed(() => {
    const r = this.resultado();
    return this.consumida() && (!r || !r.caso || !r.caso.nuevo);
  });
  readonly error = signal<string | null>(null);
  private readonly activa = computed(() => this.estado() === 'pendiente' && !this.consumida());

  constructor() {
    // Mientras la tarjeta de pasos espera al abogado, «Crear asunto» del chat la enfoca en vez de abrir otra.
    effect(() => {
      const id = this.admisionId();
      if (!this.activa()) {
        untracked(() => { if (this.ui.admisionPendiente() === id) this.ui.admisionPendiente.set(null); });
        return;
      }
      untracked(() => this.ui.admisionPendiente.set(id));
    });
    effect(() => {
      const n = this.ui.enfocarAdmision();
      if (n > 0 && this.activa() && this.ui.admisionPendiente() === this.admisionId()) {
        untracked(() => this.anfitrion.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      }
    });
    this.destroyRef.onDestroy(() => {
      if (this.ui.admisionPendiente() === this.admisionId()) this.ui.admisionPendiente.set(null);
    });
  }

  alCompletar(visto: boolean): void {
    this.sesionNueva.set(visto);
    this.analisisListo.set(true);
  }

  alConsumir(r: ConfirmarPasosRespuesta | null): void {
    this.resultado.set(r);
    this.consumida.set(true);
  }

  async descartar(): Promise<void> {
    const ok = await this.swal.confirm('¿Descartar este documento?', 'Se eliminará el documento sin guardar nada.', 'Sí, descartar');
    if (!ok) return;
    this.admisiones.descartar(this.admisionId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.descartado.set(true),
      error: () => this.error.set('No se pudo descartar. Puede que ya no exista.')
    });
  }

  ngOnInit(): void {
    if (this.estado() !== 'pendiente') return;
    const id = this.admisionId();
    this.admisiones.obtener(id).pipe(
      switchMap((d) => {
        const doc = d.documentos.find((x) => x.estadoAnonimizacion === 'revisado');
        if (doc) return this.analisis.listarDelDocumento(id, doc.id);
        this.error.set('Este documento no tiene la anonimización revisada: revísala antes de analizarlo.');
        return EMPTY;
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (lista) => {
        const ultimo = [...lista].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
        if (ultimo) this.analisisId.set(ultimo.id);
        else this.error.set('No se encontró el análisis de este documento.');
      },
      error: () => this.error.set('Esta admisión ya no existe o no se pudo cargar.')
    });
  }
}
