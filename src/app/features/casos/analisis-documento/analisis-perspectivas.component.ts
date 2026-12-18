import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { SalidaAnalista } from '../../../core/models/analisis.model';

/** Los tres puntos de vista: nuestro abogado, la contraparte y el juez. */
@Component({
  standalone: true,
  selector: 'app-analisis-perspectivas',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analisis-perspectivas.component.html',
  styleUrl: './analisis-perspectivas.component.css'
})
export class AnalisisPerspectivasComponent {
  readonly resultado = input.required<SalidaAnalista>();

  readonly abogado = computed(() => this.resultado().perspectivas.abogado);
  readonly contraparte = computed(() => this.resultado().perspectivas.contraparte);
  readonly juez = computed(() => this.resultado().perspectivas.juez);
}
