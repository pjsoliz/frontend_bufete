import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { CuentaSuscripcion, Plan } from '../../../core/models/suscripcion.model';
import { SuscripcionesService, mensajeErrorSuscripcion } from '../../../core/services/suscripciones.service';
import { hoyBolivia } from '../../../core/utils/fechas';

/** Cambia plan o vencimiento sin registrar un pago (cortesía, más días de prueba, corrección). */
@Component({
  standalone: true,
  selector: 'app-ajuste-form',
  imports: [ReactiveFormsModule, LucideAngularModule],
  templateUrl: './ajuste-form.component.html',
  styleUrl: '../formularios.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AjusteFormComponent implements OnInit {
  private readonly servicio = inject(SuscripcionesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly cuenta = input.required<CuentaSuscripcion>();
  readonly planes = input.required<Plan[]>();
  readonly cerrar = output<void>();
  readonly guardado = output<CuentaSuscripcion>();

  readonly enviando = signal(false);
  readonly error = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    planId: ['', Validators.required],
    venceEl: ['', Validators.required],
    enPrueba: [false]
  });

  ngOnInit(): void {
    const c = this.cuenta();
    this.form.setValue({ planId: c.plan?.id ?? this.planes()[0]?.id ?? '', venceEl: c.venceEl ?? hoyBolivia(), enPrueba: c.enPrueba });
  }

  enviar(): void {
    if (this.enviando()) return;
    if (this.form.invalid) { this.error.set('Elige el plan y la fecha.'); return; }
    this.enviando.set(true);
    this.error.set('');
    this.servicio.ajustar(this.cuenta().usuarioId, this.form.getRawValue()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: c => this.guardado.emit(c),
      error: (e: HttpErrorResponse) => { this.enviando.set(false); this.error.set(mensajeErrorSuscripcion(e)); }
    });
  }
}
