import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AvanzarEtapaDto, EtapaControl } from '../../../core/models/control-procesal.model';
import { hoyBolivia } from '../../../core/utils/fechas';
import { ModalComponent } from '../../../shared/modal/modal.component';

/** Confirmación para avanzar de etapa: destino (solo posteriores), fecha (no futura) y nota. */
@Component({
  standalone: true,
  selector: 'app-avanzar-etapa-modal',
  imports: [FormsModule, LucideAngularModule, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .cuerpo { display: flex; flex-direction: column; gap: 1rem; }
    .form-group { margin: 0; }
    .aviso { margin: 0; }
  `],
  template: `
    <app-modal [abierto]="abierto()" titulo="Avanzar de etapa" tamano="md" (cerrado)="cancelar.emit()">
      @if (abierto()) {
        <div class="cuerpo">
          <div class="alert alert-warning aviso" role="alert">
            <i-lucide name="alert-triangle" [size]="16"></i-lucide>
            <span>Las etapas solo avanzan; no se podrá volver atrás. Si te saltas etapas, quedarán marcadas como omitidas.</span>
          </div>
          <div class="form-group">
            <label class="form-label" for="av-etapa"><i-lucide name="list" [size]="16"></i-lucide><span>Etapa de destino</span></label>
            <select id="av-etapa" class="form-control" [ngModel]="destino()" (ngModelChange)="destino.set($event)">
              @for (e of posteriores(); track e.clave) {
                <option [value]="e.clave">{{ e.nombre }}</option>
              }
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="av-fecha"><i-lucide name="calendar" [size]="16"></i-lucide><span>Fecha del cambio</span></label>
            <input id="av-fecha" type="date" class="form-control" [min]="fechaMinima() ?? null" [max]="hoy()" [ngModel]="fecha()" (ngModelChange)="fecha.set($event)" />
            @if (fechaInvalida()) {
              <small class="text-muted">La fecha debe estar entre {{ fechaMinima() ?? 'el inicio del caso' }} y hoy.</small>
            }
          </div>
          <div class="form-group">
            <label class="form-label" for="av-nota"><i-lucide name="pen-line" [size]="16"></i-lucide><span>Nota (opcional)</span></label>
            <textarea id="av-nota" rows="2" class="form-control" maxlength="500" [ngModel]="nota()" (ngModelChange)="nota.set($event)"></textarea>
          </div>
        </div>
      }
      <div modalPie>
        <button type="button" class="btn btn-secondary" (click)="cancelar.emit()">Cancelar</button>
        <button type="button" class="btn btn-primary" [disabled]="guardando() || fechaInvalida() || !destino()" (click)="confirmar()">
          <i-lucide name="arrow-right" [size]="16"></i-lucide>
          <span>Confirmar avance</span>
        </button>
      </div>
    </app-modal>
  `
})
export class AvanzarEtapaModalComponent {
  readonly abierto = input(false);
  readonly etapas = input.required<EtapaControl[]>();
  readonly sugerida = input<string | null>(null);
  readonly guardando = input(false);
  /** Fecha mínima permitida (inicio de la etapa actual o del caso). */
  readonly fechaMinima = input<string | null>(null);
  readonly confirmado = output<AvanzarEtapaDto>();
  readonly cancelar = output<void>();

  readonly hoy = signal(hoyBolivia());
  readonly destino = signal('');
  readonly fecha = signal(hoyBolivia());
  readonly nota = signal('');

  readonly posteriores = computed(() => {
    const actual = this.etapas().findIndex(e => e.estado === 'actual');
    return this.etapas().slice(actual + 1);
  });
  readonly fechaInvalida = computed(() => !this.fecha() || this.fecha() > this.hoy() || (!!this.fechaMinima() && this.fecha() < (this.fechaMinima() as string)));

  constructor() {
    effect(() => {
      if (!this.abierto()) return;
      untracked(() => {
        this.hoy.set(hoyBolivia());
        this.destino.set(this.sugerida() ?? this.posteriores()[0]?.clave ?? '');
        this.fecha.set(this.hoy());
        this.nota.set('');
      });
    });
  }

  confirmar(): void {
    if (this.fechaInvalida() || !this.destino()) return;
    this.confirmado.emit({ etapa: this.destino(), fecha: this.fecha(), nota: this.nota().trim() || undefined });
  }
}
