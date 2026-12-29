import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, forkJoin, startWith, switchMap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { CuentaSuscripcion, ESTADOS_SUSCRIPCION, EstadoSuscripcion, Plan } from '../../core/models/suscripcion.model';
import { SuscripcionesService } from '../../core/services/suscripciones.service';
import { SwalService } from '../../core/services/swal.service';
import { ModalComponent } from '../../shared/modal/modal.component';
import { AjusteFormComponent } from './ajuste-form/ajuste-form.component';
import { PagoFormComponent } from './pago-form/pago-form.component';
import { PagosHistorialComponent } from './pagos-historial/pagos-historial.component';
import { PlanesComponent } from './planes/planes.component';

type Dialogo = 'pago' | 'ajuste' | 'historial' | 'planes';

/** Suscripciones de los abogados: plan, vencimiento, cupo de IA y pagos. */
@Component({
  standalone: true,
  selector: 'app-suscripciones',
  imports: [DatePipe, DecimalPipe, RouterLink, LucideAngularModule, ModalComponent, PagoFormComponent, AjusteFormComponent, PagosHistorialComponent, PlanesComponent],
  templateUrl: './suscripciones.component.html',
  styleUrl: './suscripciones.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SuscripcionesComponent {
  private readonly servicio = inject(SuscripcionesService);
  private readonly swal = inject(SwalService);
  private readonly peticion$ = new Subject<void>();

  readonly estados = ESTADOS_SUSCRIPCION;
  readonly filtros: { clave: EstadoSuscripcion | 'todas'; texto: string }[] = [
    { clave: 'todas', texto: 'Todas' },
    { clave: 'por_vencer', texto: 'Por vencer' },
    { clave: 'vencida', texto: 'Vencidas' },
    { clave: 'en_prueba', texto: 'En prueba' },
    { clave: 'al_dia', texto: 'Al día' }
  ];
  readonly filtro = signal<EstadoSuscripcion | 'todas'>('todas');
  readonly cuentas = signal<CuentaSuscripcion[] | null>(null);
  readonly planes = signal<Plan[]>([]);
  readonly error = signal(false);
  readonly dialogo = signal<Dialogo | null>(null);
  readonly elegida = signal<CuentaSuscripcion | null>(null);

  readonly visibles = computed(() => (this.cuentas() ?? []).filter(c => this.filtro() === 'todas' || c.estado === this.filtro()));
  /** Planes que se pueden asignar a la cuenta elegida: los que se ofrecen y el que ya tiene. */
  readonly elegibles = computed(() => this.planes().filter(p => p.activo || p.id === this.elegida()?.plan?.id));
  readonly titulo = computed(() => {
    switch (this.dialogo()) {
      case 'pago': return 'Registrar pago';
      case 'ajuste': return 'Ajustar suscripción';
      case 'historial': return `Pagos de ${this.elegida()?.nombre ?? ''}`;
      default: return 'Planes';
    }
  });

  constructor() {
    this.peticion$.pipe(
      startWith(undefined),
      switchMap(() => {
        this.error.set(false);
        return forkJoin([this.servicio.resumen(), this.servicio.planes()]).pipe(catchError(() => { this.error.set(true); return EMPTY; }));
      }),
      takeUntilDestroyed()
    ).subscribe(([r, planes]) => { this.cuentas.set(r.cuentas); this.planes.set(planes); });
  }

  cargar(): void { this.peticion$.next(); }
  contar(clave: EstadoSuscripcion | 'todas'): number { return (this.cuentas() ?? []).filter(c => clave === 'todas' || c.estado === clave).length; }

  abrir(dialogo: Dialogo, cuenta: CuentaSuscripcion | null = null): void { this.elegida.set(cuenta); this.dialogo.set(dialogo); }
  cerrar(): void { this.dialogo.set(null); }

  alGuardar(cuenta: CuentaSuscripcion, mensaje: string): void {
    this.cerrar();
    this.swal.toast(mensaje);
    this.alCambiar(cuenta);
  }

  alCambiar(cuenta: CuentaSuscripcion): void {
    this.cuentas.update(l => l?.map(c => (c.usuarioId === cuenta.usuarioId ? cuenta : c)) ?? null);
    this.cargar();
  }

  restante(c: CuentaSuscripcion): string {
    const d = c.diasRestantes;
    if (d === null) return 'Sin fecha';
    if (d === 0) return 'Vence hoy';
    const dias = `${Math.abs(d)} ${Math.abs(d) === 1 ? 'día' : 'días'}`;
    return d > 0 ? `Quedan ${dias}` : `Venció hace ${dias}`;
  }

  /** Porcentaje del cupo mensual de IA consumido (0 a 100). */
  uso(c: CuentaSuscripcion): number {
    if (!c.plan) return 0;
    return c.plan.tokensMes === 0 ? 100 : Math.min(100, Math.round((c.tokensUsados / c.plan.tokensMes) * 100));
  }
}
