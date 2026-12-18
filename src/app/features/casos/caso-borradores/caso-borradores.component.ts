import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { RedaccionService } from '../../../core/services/redaccion.service';
import { BorradorResumen, FlujoRedaccion, PasoFlujo } from '../../../core/models/redaccion.model';
import { mensajeErrorTarea } from '../../../core/utils/ia-errores';
import { ESTADO_BORRADOR, RIESGO } from '../../../core/utils/redaccion';
import { fechaParaMostrar } from '../../../core/utils/fechas';
import { NuevoBorradorComponent } from './nuevo-borrador.component';
import { CasoPanelService } from '../caso-panel/caso-panel.service';

const PASOS: ReadonlyArray<{ clave: PasoFlujo; etiqueta: string }> = [
  { clave: 'redactor', etiqueta: 'Redactor' },
  { clave: 'contraparte', etiqueta: 'Contraparte' },
  { clave: 'juez', etiqueta: 'Juez' }
];

/** Sección «Borradores con IA» del detalle del caso. */
@Component({
  standalone: true,
  selector: 'app-caso-borradores',
  imports: [LucideAngularModule, NuevoBorradorComponent],
  templateUrl: './caso-borradores.component.html',
  styleUrls: ['./caso-borradores.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CasoBorradoresComponent implements OnInit {
  private redaccion = inject(RedaccionService);
  private destroyRef = inject(DestroyRef);
  private panel = inject(CasoPanelService);

  readonly casoId = input.required<string>();

  readonly pasos = PASOS;
  readonly estados = ESTADO_BORRADOR;
  readonly riesgos = RIESGO;
  readonly borradores = signal<BorradorResumen[]>([]);
  readonly cargando = signal(true);
  readonly errorCarga = signal(false);
  readonly creando = signal(false);
  readonly flujo = signal<FlujoRedaccion | null>(null);
  readonly errorFlujo = signal<string | null>(null);

  readonly enCurso = computed(() => this.flujo()?.estado === 'en_curso');
  readonly indicePaso = computed(() => PASOS.findIndex((p) => p.clave === this.flujo()?.pasoActual));
  readonly vuelta = computed(() => (this.flujo()?.vuelta ?? 0) + 1);
  readonly totalVueltas = computed(() => (this.flujo()?.maxVueltas ?? 2) + 1);

  /** El borrador más reciente del flujo en curso: se está corrigiendo. */
  readonly enCorreccionId = computed(() => {
    const f = this.flujo();
    if (!f || f.estado !== 'en_curso') return null;
    const suyos = this.borradores().filter((b) => b.flujoId === f.id);
    return suyos.length ? suyos.reduce((a, b) => (b.version > a.version ? b : a)).id : null;
  });

  private seguimiento: Subscription | null = null;

  constructor() {
    // Al cerrar el panel (el borrador pudo cambiar) se recarga la lista.
    effect(() => {
      if (this.panel.cierres() > 0) untracked(() => this.cargar());
    });
  }

  abrir(id: string): void {
    this.panel.abrirBorrador(this.casoId(), id);
  }

  ngOnInit(): void {
    this.cargar();
    // Retoma un flujo que siguiera en curso (p. ej. tras recargar la página).
    this.redaccion.listarFlujos(this.casoId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (flujos) => {
        const activo = (flujos ?? []).find((f) => f.estado === 'en_curso');
        if (activo) this.seguir(activo);
      },
      error: () => undefined
    });
  }

  cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(false);
    this.redaccion.listarBorradores(this.casoId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (lista) => {
        this.borradores.set([...(lista ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        this.cargando.set(false);
      },
      error: () => {
        this.errorCarga.set(true);
        this.cargando.set(false);
      }
    });
  }

  alCrear(flujo: FlujoRedaccion): void {
    this.creando.set(false);
    this.seguir(flujo);
  }

  private seguir(inicial: FlujoRedaccion): void {
    this.seguimiento?.unsubscribe();
    this.errorFlujo.set(null);
    this.flujo.set(inicial);
    let borradorPrevio = inicial.borradorId;
    let vueltaPrevia = inicial.vuelta;
    this.seguimiento = this.redaccion.seguirFlujo(this.casoId(), inicial.id)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (f) => {
          this.flujo.set(f);
          const cambio = f.borradorId !== borradorPrevio || f.vuelta !== vueltaPrevia;
          borradorPrevio = f.borradorId;
          vueltaPrevia = f.vuelta;
          if (cambio || f.estado === 'completado') this.cargar();
          if (f.estado === 'fallido') this.errorFlujo.set(mensajeErrorTarea(f.errorCodigo));
        },
        error: (err: unknown) => {
          this.flujo.set(null);
          this.errorFlujo.set(err instanceof Error && err.message === 'tiempo_espera'
            ? 'El borrador tarda más de lo esperado. Revisa la lista en unos minutos.'
            : 'Se perdió la conexión con el servidor al seguir el borrador. Revisa la lista; si no aparece, vuelve a generarlo.');
          this.cargar();
        }
      });
  }

  estadoPaso(i: number): 'hecho' | 'activo' | 'pendiente' {
    const actual = this.indicePaso();
    if (this.flujo()?.estado === 'completado' || i < actual) return 'hecho';
    return i === actual ? 'activo' : 'pendiente';
  }

  fecha(valor: string): string {
    return fechaParaMostrar(valor).toLocaleDateString('es-ES', { year: 'numeric', month: 'short', day: 'numeric' });
  }
}
