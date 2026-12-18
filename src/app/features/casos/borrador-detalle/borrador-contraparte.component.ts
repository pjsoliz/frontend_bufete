import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { InformeContraparte } from '../../../core/models/redaccion.model';

/** Pestaña «Contraparte»: argumentos, excepciones, pruebas contrarias y debilidades. */
@Component({
  standalone: true,
  selector: 'app-borrador-contraparte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./borrador-detalle.component.css'],
  template: `
    @if (grupos().length === 0) {
      <p class="text-muted">No hay informe de la contraparte para esta versión.</p>
    }
    @for (g of grupos(); track g.titulo) {
      <h3 class="bd-sub">{{ g.titulo }}</h3>
      @if (g.items.length === 0) {
        <p class="text-muted">Sin elementos.</p>
      } @else {
        <ul class="bd-ul">@for (i of g.items; track $index) {<li>{{ i }}</li>}</ul>
      }
    }
  `
})
export class BorradorContraparteComponent {
  readonly informe = input<InformeContraparte | null | undefined>(null);

  readonly grupos = computed(() => {
    const i = this.informe();
    if (!i) return [];
    return [
      { titulo: 'Argumentos', items: i.argumentos ?? [] },
      { titulo: 'Excepciones', items: i.excepciones ?? [] },
      { titulo: 'Pruebas contrarias', items: i.pruebasContrarias ?? [] },
      { titulo: 'Debilidades de nuestro escrito', items: i.debilidades ?? [] }
    ];
  });
}
