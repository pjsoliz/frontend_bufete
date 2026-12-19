import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ControlContainer, ReactiveFormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';

/**
 * Campos «Fecha» y «Horario» de la cita. Se usa dentro del `<form>` de `cita-form` y comparte su grupo
 * (controles `fecha` y `hora`); el contenedor `.form-grid` lo pone el padre.
 */
@Component({
  standalone: true,
  selector: 'app-cita-horario',
  imports: [ReactiveFormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host { display: contents; }'],
  viewProviders: [{ provide: ControlContainer, useFactory: () => inject(ControlContainer, { skipSelf: true }) }],
  template: `
    <div class="form-group">
      <label class="form-label" for="fecha">
        <i-lucide name="calendar" [size]="14"></i-lucide>
        <span>Fecha Hábil *</span>
      </label>
      <input type="date" id="fecha" formControlName="fecha" [min]="min()" [max]="max()" class="form-control"
        [class.is-invalid]="fecha?.invalid && fecha?.touched" />
      @if (fecha?.errors?.['required'] && fecha?.touched) {
        <div class="invalid-feedback">
          <i-lucide name="alert-circle" [size]="13"></i-lucide>
          <span>La fecha es obligatoria</span>
        </div>
      }
      @if (fecha?.errors?.['finDeSemana'] && fecha?.touched) {
        <div class="invalid-feedback">
          <i-lucide name="alert-circle" [size]="13"></i-lucide>
          <span>Seleccione un día hábil (lunes a viernes)</span>
        </div>
      }
    </div>

    <div class="form-group">
      <label class="form-label" for="hora">
        <i-lucide name="clock" [size]="14"></i-lucide>
        <span>Horario Disponible *</span>
      </label>
      <select id="hora" formControlName="hora" class="form-control" [class.is-invalid]="hora?.invalid && hora?.touched">
        <option value="">Seleccione un turno</option>
        <optgroup label="Turno Mañana">
          <option value="08:00">08:00 AM</option>
          <option value="09:00">09:00 AM</option>
          <option value="10:00">10:00 AM</option>
          <option value="11:00">11:00 AM</option>
        </optgroup>
        <optgroup label="Turno Tarde">
          <option value="14:00">02:00 PM</option>
          <option value="15:00">03:00 PM</option>
          <option value="16:00">04:00 PM</option>
        </optgroup>
      </select>
      @if (hora?.invalid && hora?.touched) {
        <div class="invalid-feedback">
          <i-lucide name="alert-circle" [size]="13"></i-lucide>
          <span>Seleccione un horario válido</span>
        </div>
      }
    </div>
  `
})
export class CitaHorarioComponent {
  private readonly contenedor = inject(ControlContainer);
  readonly min = input.required<string>();
  readonly max = input.required<string>();
  readonly fecha = this.contenedor.control?.get('fecha');
  readonly hora = this.contenedor.control?.get('hora');
}
