import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { TipoEscrito } from '../../../core/models/redaccion.model';
import { ACCIONES_RAPIDAS, Intencion, accionDe } from '../acciones-rapidas';

/** Acciones rápidas como chips sobre la caja de mensaje, con una guía breve de qué falta para lanzar la elegida. */
@Component({
  standalone: true,
  selector: 'app-chat-acciones',
  imports: [LucideAngularModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './chat-acciones.component.css',
  template: `
    <div class="cac-chips" role="group" aria-label="Acciones rápidas">
      @for (a of acciones; track a.clave) {
        <button type="button" class="chip" [class.chip-activo]="intencion() === a.clave" [attr.aria-pressed]="intencion() === a.clave" (click)="alternar(a.clave)">
          <i-lucide [name]="a.icono" [size]="14"></i-lucide><span>{{ a.etiqueta }}</span>
        </button>
      }
    </div>
    @if (accion(); as a) {
      <div class="cac-guia" role="status">
        @if (a.clave !== 'redactar' || !tipoEscrito()) { <p class="cac-ayuda"><i-lucide name="info" [size]="15"></i-lucide><span>{{ a.ayuda }}</span></p> }
        @if (a.clave === 'redactar') {
          <div class="cac-tipo" role="group" aria-labelledby="cac-tipo-pregunta">
            <p id="cac-tipo-pregunta" class="cac-pregunta label-icono"><i-lucide name="file-text" [size]="16"></i-lucide><span>¿Qué tipo de documento quieres redactar?</span></p>
            <div class="cac-chips">
              @for (t of tipos; track t.valor) {
                <button type="button" class="chip" [class.chip-activo]="tipoEscrito() === t.valor" [attr.aria-pressed]="tipoEscrito() === t.valor" (click)="tipoEscrito.set(t.valor)">{{ t.etiqueta }}</button>
              }
            </div>
          </div>
        }
        @if (bloqueos().length + avisos().length > 0) {
          <ul class="cac-requisitos" [attr.role]="bloqueos().length > 0 ? 'alert' : null">
            @for (b of bloqueos(); track $index) {
              <li class="cac-bloqueo"><i-lucide name="x-circle" [size]="15"></i-lucide><span>{{ b }} <strong>(obligatorio)</strong></span></li>
            }
            @for (v of avisos(); track $index) {
              <li><i-lucide name="alert-triangle" [size]="15"></i-lucide><span>{{ v }}</span></li>
            }
          </ul>
          @if (casoId(); as id) { <a class="btn btn-secondary btn-sm cac-completar" [routerLink]="['/casos/editar', id]">Completar datos del caso</a> }
        }
        @if (problema(); as p) { <p class="cac-problema"><i-lucide name="arrow-right" [size]="14"></i-lucide><span>{{ p }}</span></p> }
      </div>
    }
  `
})
export class ChatAccionesComponent {
  readonly acciones = ACCIONES_RAPIDAS;
  /** Respuesta o escrito inicial: los tipos que ofrece el chat al elegir «Redactar escrito». */
  readonly tipos: ReadonlyArray<{ valor: TipoEscrito; etiqueta: string }> = [
    { valor: 'demanda', etiqueta: 'Escrito inicial (demanda)' },
    { valor: 'contestacion', etiqueta: 'Respuesta (contestación)' },
    { valor: 'memorial', etiqueta: 'Memorial' },
    { valor: 'recurso', etiqueta: 'Recurso' },
    { valor: 'conciliacion', etiqueta: 'Propuesta de conciliación' },
    { valor: 'otro', etiqueta: 'Otro' }
  ];
  readonly intencion = model<Intencion | null>(null);
  readonly tipoEscrito = model<TipoEscrito | null>(null);
  /** Lo siguiente que debe hacer el abogado para poder lanzar la acción (o null si ya puede). */
  readonly problema = input<string | null>(null);
  readonly bloqueos = input<ReadonlyArray<string>>([]);
  readonly avisos = input<ReadonlyArray<string>>([]);
  /** Caso al que le faltan datos, para enlazar a su edición. */
  readonly casoId = input('');
  readonly accion = computed(() => accionDe(this.intencion()));

  alternar(clave: Intencion): void {
    this.intencion.set(this.intencion() === clave ? null : clave);
  }
}
