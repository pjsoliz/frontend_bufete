import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CRITERIOS_JUEZ, EvaluacionJuez } from '../../../core/models/redaccion.model';
import { RIESGO, totalJuez } from '../../../core/utils/redaccion';

/** Pestaña «Juez»: rúbrica con puntos sobre el máximo, hallazgos, correcciones y riesgo cualitativo. */
@Component({
  standalone: true,
  selector: 'app-borrador-juez',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./borrador-detalle.component.css'],
  template: `
    @if (!evaluacion()) {
      <p class="text-muted">No hay evaluación del juez para esta versión.</p>
    } @else {
      <div class="table-responsive">
        <table class="table">
          <caption class="visually-hidden">Rúbrica de evaluación</caption>
          <thead><tr><th scope="col">Criterio</th><th scope="col">Puntos</th><th scope="col">Avance</th></tr></thead>
          <tbody>
            @for (f of filas(); track f.etiqueta) {
              <tr>
                <th scope="row">{{ f.etiqueta }}</th>
                <td>{{ f.puntos }} / {{ f.maximo }}</td>
                <td class="bd-barra-celda">
                  <div class="bd-barra" role="img" [attr.aria-label]="f.puntos + ' de ' + f.maximo">
                    <div class="bd-barra-relleno" [style.width.%]="f.porcentaje"></div>
                  </div>
                </td>
              </tr>
            }
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td><strong>{{ total() }} / 100</strong></td>
              <td class="bd-barra-celda">
                <div class="bd-barra" role="img" [attr.aria-label]="total() + ' de 100'">
                  <div class="bd-barra-relleno" [style.width.%]="total()"></div>
                </div>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      @if (riesgo(); as r) {
        <p>Riesgo cualitativo: <span class="badge" [class]="r.clase">{{ r.etiqueta }}</span></p>
      }
      <h3 class="bd-sub">Hallazgos críticos</h3>
      @if ((evaluacion()?.hallazgosCriticos ?? []).length === 0) {
        <p class="text-muted">Ninguno.</p>
      } @else {
        <ul class="bd-ul">@for (h of evaluacion()?.hallazgosCriticos; track $index) {<li>{{ h }}</li>}</ul>
      }
      <h3 class="bd-sub">Correcciones obligatorias</h3>
      @if ((evaluacion()?.correccionesObligatorias ?? []).length === 0) {
        <p class="text-muted">Ninguna.</p>
      } @else {
        <ul class="bd-ul">@for (c of evaluacion()?.correccionesObligatorias; track $index) {<li>{{ c }}</li>}</ul>
      }
    }
  `
})
export class BorradorJuezComponent {
  readonly evaluacion = input<EvaluacionJuez | null | undefined>(null);

  readonly filas = computed(() => CRITERIOS_JUEZ.map((c) => {
    const puntos = Number(this.evaluacion()?.puntuaciones?.[c.clave]) || 0;
    return { etiqueta: c.etiqueta, maximo: c.maximo, puntos, porcentaje: Math.min(100, (puntos / c.maximo) * 100) };
  }));
  readonly total = computed(() => totalJuez(this.evaluacion()));
  readonly riesgo = computed(() => {
    const r = this.evaluacion()?.riesgo;
    return r ? RIESGO[r] ?? null : null;
  });
}
