import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { Chart } from 'chart.js';
import { SerieGrafica, TipoGrafica, construirGrafica, leerPaleta, observarTema } from '../../core/utils/graficas';

/** Gráfica con la paleta del sistema. Se redibuja al cambiar los datos o el tema claro/oscuro. */
@Component({
  standalone: true,
  selector: 'app-grafica',
  template: `<div class="grafica-caja" [class]="'grafica-caja grafica-' + tamano()"><canvas #lienzo role="img" [attr.aria-label]="descripcion()"></canvas></div>`,
  styles: [`.grafica-caja { position: relative; width: 100%; height: 260px; } .grafica-sm { height: 200px; } .grafica-lg { height: 320px; }`],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class GraficaComponent {
  readonly tipo = input.required<TipoGrafica>();
  readonly etiquetas = input.required<string[]>();
  readonly series = input.required<SerieGrafica[]>();
  readonly tamano = input<'sm' | 'md' | 'lg'>('md');
  readonly descripcion = input('Gráfica');

  private readonly lienzo = viewChild<ElementRef<HTMLCanvasElement>>('lienzo');
  private readonly version = signal(0);
  private grafica: Chart | null = null;

  constructor() {
    const dejarDeObservar = observarTema(() => this.version.update(v => v + 1));
    inject(DestroyRef).onDestroy(() => { dejarDeObservar(); this.destruir(); });

    effect(() => {
      this.version();
      const lienzo = this.lienzo();
      const config = construirGrafica(this.tipo(), this.etiquetas(), this.series(), leerPaleta());
      this.destruir();
      if (lienzo) this.grafica = new Chart(lienzo.nativeElement, config);
    });
  }

  private destruir(): void {
    this.grafica?.destroy();
    this.grafica = null;
  }
}
