import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { ReferenciaMensaje, TipoVinculo } from '../../../core/models/agente.model';
import { TarjetaAnalisisComponent } from './tarjeta-analisis.component';
import { TarjetaAdmisionComponent } from './tarjeta-admision.component';
import { TarjetaBorradorComponent } from './tarjeta-borrador.component';
import { TarjetaRevisionComponent } from './tarjeta-revision.component';

const ETIQUETA: Record<TipoVinculo, string> = {
  analisis: 'Análisis de un documento',
  flujo: 'Borrador',
  borrador: 'Borrador',
  admision: 'Documento sin caso',
  revision: 'Revisión crítica'
};

/** Resultado de una acción dentro del hilo: elige la tarjeta según lo que enlaza el vínculo. */
@Component({
  standalone: true,
  selector: 'app-tarjeta-accion',
  imports: [LucideAngularModule, TarjetaAnalisisComponent, TarjetaAdmisionComponent, TarjetaBorradorComponent, TarjetaRevisionComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './tarjeta.css',
  template: `
    @let r = referencia();
    @if (!r) {
      <p class="ta-vacia"><i-lucide name="check-circle" [size]="15"></i-lucide> Acción realizada</p>
    } @else if (r.estado === 'eliminado') {
      <p class="ta-vacia"><i-lucide name="info" [size]="15"></i-lucide> {{ etiqueta[r.tipo] }}: ya no existe.</p>
    } @else {
      @switch (r.tipo) {
        @case ('analisis') { <app-tarjeta-analisis [casoId]="casoId() ?? ''" [analisisId]="r.id" /> }
        @case ('flujo') { <app-tarjeta-borrador [casoId]="casoId() ?? ''" [flujoId]="r.id" /> }
        @case ('borrador') { <app-tarjeta-borrador [casoId]="casoId() ?? ''" [borradorId]="r.id" /> }
        @case ('admision') { <app-tarjeta-admision [admisionId]="r.id" [estado]="r.estado" /> }
        @case ('revision') { <app-tarjeta-revision [casoId]="casoId() ?? ''" [revisionId]="r.id" /> }
      }
    }
  `
})
export class TarjetaAccionComponent {
  readonly referencia = input<ReferenciaMensaje | null>(null);
  /** Caso de la conversación (los análisis, borradores y revisiones son de un caso). */
  readonly casoId = input<string | null>(null);
  readonly etiqueta = ETIQUETA;
}
