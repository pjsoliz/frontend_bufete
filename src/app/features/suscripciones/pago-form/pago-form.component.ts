import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { merge } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { CuentaSuscripcion, METODOS_PAGO, MetodoPago, Plan } from '../../../core/models/suscripcion.model';
import { SuscripcionesService, mensajeErrorSuscripcion } from '../../../core/services/suscripciones.service';
import { hoyBolivia } from '../../../core/utils/fechas';

/** Registra un pago ya recibido: extiende la suscripción. No cobra nada. */
@Component({
  standalone: true,
  selector: 'app-pago-form',
  imports: [DatePipe, ReactiveFormsModule, LucideAngularModule],
  templateUrl: './pago-form.component.html',
  styleUrl: '../formularios.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PagoFormComponent implements OnInit {
  private readonly servicio = inject(SuscripcionesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly cuenta = input.required<CuentaSuscripcion>();
  readonly planes = input.required<Plan[]>();
  readonly cerrar = output<void>();
  readonly guardado = output<CuentaSuscripcion>();

  readonly hoy = hoyBolivia();
  readonly metodos = Object.entries(METODOS_PAGO) as [MetodoPago, string][];
  readonly duraciones = [1, 2, 3, 6, 12];
  readonly enviando = signal(false);
  readonly error = signal('');

  readonly form = inject(FormBuilder).nonNullable.group({
    planId: ['', Validators.required],
    meses: [1],
    monto: [0, [Validators.required, Validators.min(0)]],
    metodo: ['qr' as MetodoPago],
    pagadoEl: [this.hoy, Validators.required],
    referencia: ['', Validators.maxLength(120)]
  });

  ngOnInit(): void {
    const { planId, meses } = this.form.controls;
    // El monto se propone solo; si hubo un descuento, se corrige a mano después.
    merge(planId.valueChanges, meses.valueChanges).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.proponerMonto());
    planId.setValue(this.cuenta().plan?.id ?? this.planes()[0]?.id ?? '');
  }

  private proponerMonto(): void {
    const { planId, meses, monto } = this.form.controls;
    const plan = this.planes().find(p => p.id === planId.value);
    if (plan) monto.setValue(Math.round(plan.precioMensual * Number(meses.value) * 100) / 100);
  }

  enviar(): void {
    if (this.enviando()) return;
    const v = this.form.getRawValue();
    if (this.form.invalid || v.pagadoEl > this.hoy) { this.error.set('Revisa el plan, el monto y la fecha del pago (no puede ser futura).'); return; }
    this.enviando.set(true);
    this.error.set('');
    const referencia = v.referencia.trim();
    this.servicio.registrarPago(this.cuenta().usuarioId, {
      planId: v.planId, meses: Number(v.meses), monto: v.monto, metodo: v.metodo, pagadoEl: v.pagadoEl, ...(referencia ? { referencia } : {})
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: c => this.guardado.emit(c),
      error: (e: HttpErrorResponse) => { this.enviando.set(false); this.error.set(mensajeErrorSuscripcion(e)); }
    });
  }
}
