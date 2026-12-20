import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EtapaControl } from '../../../core/models/control-procesal.model';
import { SerieGrafica, TonoGrafica } from '../../../core/utils/graficas';
import { GraficaComponent } from '../../../shared/grafica/grafica.component';

/** Barras horizontales con los días que lleva (o llevó) cada etapa; la actual va en dorado. */
@Component({
  standalone: true,
  selector: 'app-duracion-etapas',
  imports: [GraficaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (conDatos().length === 0) {
      <p class="text-muted vacio">Todavía no hay etapas con días registrados.</p>
    } @else {
      <app-grafica tipo="barras-horizontales" [etiquetas]="etiquetas()" [series]="series()"
        [tamano]="conDatos().length > 5 ? 'lg' : 'md'" descripcion="Días por etapa procesal" />
    }
  `,
  styles: [`.vacio { margin: 0; padding: 1rem 0; }`]
})
export class DuracionEtapasComponent {
  readonly etapas = input.required<EtapaControl[]>();

  readonly conDatos = computed(() => this.etapas().filter(e => (e.estado === 'completada' || e.estado === 'actual') && e.dias !== null));
  readonly etiquetas = computed(() => this.conDatos().map(e => e.nombre));
  readonly series = computed<SerieGrafica[]>(() => {
    const tonos: TonoGrafica[] = this.conDatos().map(e => (e.estado === 'actual' ? 'dorado' : 'marino'));
    return [{ nombre: 'Días', datos: this.conDatos().map(e => e.dias ?? 0), tonosPuntos: tonos }];
  });
}
