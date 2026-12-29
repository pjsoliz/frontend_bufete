import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideAngularModule } from 'lucide-angular';
import { EMPTY, Subject, catchError, forkJoin, startWith, switchMap } from 'rxjs';
import { ESTADOS_SUSCRIPCION, METODOS_PAGO, MiPago, RecuentoDatos, porcentajeIa, resumirDatos, textoRestante } from '../../core/models/suscripcion.model';
import { ActividadAgenteService } from '../../core/services/actividad-agente.service';
import { MiCuentaService } from '../../core/services/mi-cuenta.service';
import { SwalService } from '../../core/services/swal.service';
import { ModalComponent } from '../../shared/modal/modal.component';
import { BorrarFormComponent } from './borrar-form/borrar-form.component';
import { ExportarFormComponent } from './exportar-form/exportar-form.component';

/** El abogado y su cuenta: plan, vencimiento, cupo de IA, pagos, y llevarse o borrar sus datos. */
@Component({
  standalone: true,
  selector: 'app-mi-suscripcion',
  imports: [DatePipe, DecimalPipe, LucideAngularModule, ModalComponent, ExportarFormComponent, BorrarFormComponent],
  templateUrl: './mi-suscripcion.component.html',
  styleUrl: './mi-suscripcion.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MiSuscripcionComponent {
  private readonly cuenta = inject(MiCuentaService);
  private readonly actividad = inject(ActividadAgenteService);
  private readonly swal = inject(SwalService);
  private readonly peticion$ = new Subject<void>();

  readonly estados = ESTADOS_SUSCRIPCION;
  readonly resumir = resumirDatos;
  readonly metodos = METODOS_PAGO;
  readonly suscripcion = this.cuenta.suscripcion;
  readonly pagos = signal<MiPago[]>([]);
  readonly datos = signal<RecuentoDatos | null>(null);
  private readonly fallo = signal(false);
  readonly error = computed(() => this.fallo() || (this.cuenta.error() && !this.suscripcion()));
  readonly dialogo = signal<'exportar' | 'borrar' | null>(null);

  readonly uso = computed(() => { const s = this.suscripcion(); return s ? porcentajeIa(s) : 0; });
  readonly restante = computed(() => textoRestante(this.suscripcion()?.diasRestantes ?? null));
  readonly vacio = computed(() => { const d = this.datos(); return !d || Object.values(d).every(n => n === 0); });

  constructor() {
    this.peticion$.pipe(
      startWith(undefined),
      switchMap(() => {
        this.fallo.set(false);
        this.cuenta.cargar();
        return forkJoin([this.cuenta.pagos(), this.cuenta.datos()]).pipe(catchError(() => { this.fallo.set(true); return EMPTY; }));
      }),
      takeUntilDestroyed()
    ).subscribe(([pagos, datos]) => { this.pagos.set(pagos); this.datos.set(datos); });
  }

  cargar(): void { this.peticion$.next(); }

  alExportar(): void {
    this.dialogo.set(null);
    this.swal.toast('Copia descargada');
    this.cuenta.cargar();
  }

  alBorrar(r: RecuentoDatos): void {
    this.dialogo.set(null);
    this.actividad.olvidar();
    this.cargar();
    this.swal.success('Datos borrados', `Se eliminaron ${resumirDatos(r)}.`);
  }
}
