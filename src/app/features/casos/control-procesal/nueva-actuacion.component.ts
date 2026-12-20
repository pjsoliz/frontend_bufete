import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AmbitoActuacion, NuevaActuacion } from '../../../core/models/control-procesal.model';
import { hoyIso } from '../../../core/utils/fechas';

/** Formulario «Nueva actuación»: título, descripción, ámbito (juzgado o despacho) y fecha. */
@Component({
  standalone: true,
  selector: 'app-nueva-actuacion',
  imports: [FormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .formulario { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 0.85rem 1rem; align-items: start; }
    .ancho { grid-column: 1 / -1; }
    .acciones { display: flex; justify-content: flex-end; }
    .form-group { margin: 0; }
    @media (max-width: 720px) { .formulario { grid-template-columns: 1fr; } }
  `],
  template: `
    <form class="formulario" (ngSubmit)="enviar()">
      <div class="form-group">
        <label class="form-label" for="na-titulo"><i-lucide name="pen-line" [size]="16"></i-lucide><span>Título *</span></label>
        <input id="na-titulo" name="titulo" type="text" class="form-control" maxlength="200" placeholder="Ej.: Se presentó memorial de réplica"
          [ngModel]="titulo()" (ngModelChange)="titulo.set($event)" />
      </div>
      <div class="form-group">
        <label class="form-label" for="na-ambito"><i-lucide name="scale" [size]="16"></i-lucide><span>Ámbito</span></label>
        <select id="na-ambito" name="ambito" class="form-control" [ngModel]="ambito()" (ngModelChange)="ambito.set($event)">
          <option value="juzgado">Juzgado</option>
          <option value="despacho">Despacho</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" for="na-fecha"><i-lucide name="calendar" [size]="16"></i-lucide><span>Fecha</span></label>
        <input id="na-fecha" name="fecha" type="date" class="form-control" [max]="hoy" [ngModel]="fecha()" (ngModelChange)="fecha.set($event)" />
      </div>
      <div class="form-group ancho">
        <label class="form-label" for="na-desc"><i-lucide name="file-text" [size]="16"></i-lucide><span>Descripción (opcional)</span></label>
        <textarea id="na-desc" name="descripcion" rows="2" class="form-control" placeholder="Detalle de la actuación..."
          [ngModel]="descripcion()" (ngModelChange)="descripcion.set($event)"></textarea>
      </div>
      <div class="acciones ancho">
        <button type="submit" class="btn btn-primary btn-sm" [disabled]="!titulo().trim() || !fecha() || fecha() > hoy || guardando()">
          <i-lucide name="plus" [size]="15"></i-lucide>
          <span>Registrar actuación</span>
        </button>
      </div>
    </form>
  `
})
export class NuevaActuacionComponent {
  readonly guardando = input(false);
  readonly registrar = output<NuevaActuacion>();

  readonly hoy = hoyIso();
  readonly titulo = signal('');
  readonly descripcion = signal('');
  readonly ambito = signal<AmbitoActuacion>('juzgado');
  readonly fecha = signal(hoyIso());

  enviar(): void {
    const titulo = this.titulo().trim();
    if (!titulo || !this.fecha() || this.fecha() > this.hoy) return;
    this.registrar.emit({ titulo, descripcion: this.descripcion().trim() || undefined, ambito: this.ambito(), fecha: this.fecha() });
  }

  /** Lo llama el padre cuando la actuación se guardó. */
  limpiar(): void {
    this.titulo.set('');
    this.descripcion.set('');
    this.fecha.set(hoyIso());
  }
}
