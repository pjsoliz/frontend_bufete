import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { Plan } from '../../../core/models/suscripcion.model';
import { SuscripcionesService, mensajeErrorSuscripcion } from '../../../core/services/suscripciones.service';

/** Tokens que gasta de media una tarea de IA (medido con Gemini en diciembre de 2026): solo orienta al fijar el cupo. */
const TOKENS_POR_TAREA = 5000;

/** Lista y formulario de planes. Los cambios de precio no afectan a los pagos ya registrados. */
@Component({
  standalone: true,
  selector: 'app-planes',
  imports: [DecimalPipe, ReactiveFormsModule, LucideAngularModule],
  templateUrl: './planes.component.html',
  styleUrls: ['../formularios.css', './planes.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlanesComponent {
  private readonly servicio = inject(SuscripcionesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly planes = input.required<Plan[]>();
  readonly cambiado = output<void>();

  /** '' = lista, 'nuevo' o el id del plan que se edita. */
  readonly editando = signal('');
  readonly enviando = signal(false);
  readonly error = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
    precioMensual: [0, [Validators.required, Validators.min(0)]],
    tokensMes: [300000, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]]
  });

  tareas(tokens: number): number { return Math.floor(tokens / TOKENS_POR_TAREA); }

  editar(plan: Plan | null): void {
    this.error.set('');
    this.form.setValue({ nombre: plan?.nombre ?? '', precioMensual: plan?.precioMensual ?? 0, tokensMes: plan?.tokensMes ?? 300000 });
    this.editando.set(plan?.id ?? 'nuevo');
  }

  guardar(): void {
    if (this.form.invalid) { this.error.set('Revisa el nombre, el precio y el cupo de IA.'); return; }
    const datos = this.form.getRawValue();
    this.enviar(this.editando() === 'nuevo' ? this.servicio.crearPlan(datos) : this.servicio.actualizarPlan(this.editando(), datos));
  }

  alternar(plan: Plan): void { this.enviar(this.servicio.actualizarPlan(plan.id, { activo: !plan.activo })); }

  private enviar(peticion: Observable<Plan>): void {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.error.set('');
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.enviando.set(false); this.editando.set(''); this.cambiado.emit(); },
      error: (e: HttpErrorResponse) => { this.enviando.set(false); this.error.set(mensajeErrorSuscripcion(e)); }
    });
  }
}
