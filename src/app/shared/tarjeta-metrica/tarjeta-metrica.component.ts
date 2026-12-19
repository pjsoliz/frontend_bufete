import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';

export type TonoMetrica = 'marino' | 'dorado' | 'exito' | 'info' | 'alerta' | 'peligro';

/** Tarjeta de indicador: icono en recuadro tenue, valor grande, etiqueta y, si se pide, insignia o variación. */
@Component({
  standalone: true,
  selector: 'app-tarjeta-metrica',
  imports: [LucideAngularModule],
  templateUrl: './tarjeta-metrica.component.html',
  styleUrl: './tarjeta-metrica.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TarjetaMetricaComponent {
  readonly icono = input.required<string>();
  readonly valor = input.required<string | number>();
  readonly etiqueta = input.required<string>();
  readonly tono = input<TonoMetrica>('marino');
  readonly insignia = input<string | null>(null);
  /** Texto de apoyo bajo la etiqueta (p. ej. «12 de 40 citas»). */
  readonly detalle = input<string | null>(null);
  /** Variación porcentual frente al periodo anterior; null o ausente = no se muestra. */
  readonly variacion = input<number | null>(null);

  readonly sube = computed(() => (this.variacion() ?? 0) >= 0);
}
