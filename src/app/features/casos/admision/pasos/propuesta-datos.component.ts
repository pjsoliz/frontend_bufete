import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { PropuestaAdmision } from '../../../../core/models/admision.model';

/** Datos de solo lectura de la propuesta: hechos, fechas, hijos, bienes, faltantes, confianza y avisos. */
@Component({
  standalone: true,
  selector: 'app-propuesta-datos',
  imports: [LucideAngularModule],
  styleUrls: ['../admision.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (a of advertencias(); track $index) {
      <div class="alert alert-warning" role="alert">
        <i-lucide name="alert-triangle" [size]="16"></i-lucide><span>{{ a }}</span>
      </div>
    }
    @if (faltantes().length > 0) {
      <div class="alert alert-info" role="note">
        <i-lucide name="info" [size]="16"></i-lucide>
        <span>Faltan datos que no aparecen en los documentos: {{ faltantes().join(', ') }}.</span>
      </div>
    }
    <div class="rejilla">
      <section class="seccion">
        <h3>Hechos</h3>
        @if (hechos().length === 0) { <p class="text-muted">Sin hechos detectados.</p> }
        <ul class="lista-simple">@for (h of hechos(); track $index) {<li>{{ h }}</li>}</ul>
      </section>
      <section class="seccion">
        <h3>Fechas clave</h3>
        @if (fechas().length === 0) { <p class="text-muted">Sin fechas detectadas.</p> }
        <ul class="lista-simple">
          @for (f of fechas(); track $index) {<li><strong>{{ f.fecha }}:</strong> {{ f.descripcion }}</li>}
        </ul>
      </section>
      <section class="seccion">
        <h3>Hijos</h3>
        <p>
          @if (hijosCantidad() === null) { Sin dato de cantidad. } @else { Cantidad: {{ hijosCantidad() }}. }
          @if (edades().length > 0) { Edades: {{ edades().join(', ') }}. }
        </p>
      </section>
      <section class="seccion">
        <h3>Bienes</h3>
        @if (bienes().length === 0) { <p class="text-muted">Sin bienes detectados.</p> }
        <ul class="lista-simple">@for (b of bienes(); track $index) {<li>{{ b }}</li>}</ul>
      </section>
      <section class="seccion">
        <h3>Confianza de la IA</h3>
        <ul class="lista-simple">
          @for (c of confianza(); track c.etiqueta) {<li>{{ c.etiqueta }}: {{ c.porcentaje }}%</li>}
        </ul>
      </section>
    </div>
  `
})
export class PropuestaDatosComponent {
  readonly propuesta = input.required<PropuestaAdmision>();

  readonly advertencias = computed(() => this.propuesta().advertencias);
  readonly faltantes = computed(() => this.propuesta().camposFaltantes);
  readonly hechos = computed(() => this.propuesta().hechos);
  readonly fechas = computed(() => this.propuesta().fechasClave);
  readonly bienes = computed(() => this.propuesta().bienes);
  readonly hijosCantidad = computed(() => this.propuesta().hijos.cantidad);
  readonly edades = computed(() => this.propuesta().hijos.edades);
  readonly confianza = computed(() => {
    const c = this.propuesta().confianza;
    const pct = (v: number): number => Math.round(v * 100);
    return [
      { etiqueta: 'Tipo de proceso', porcentaje: pct(c.tipoProceso) },
      { etiqueta: 'Partes', porcentaje: pct(c.partes) },
      { etiqueta: 'Hechos', porcentaje: pct(c.hechos) }
    ];
  });
}
