import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { CitaVerificada, EstadoCita } from '../../../core/models/redaccion.model';
import { SalidaAnalista } from '../../../core/models/analisis.model';
import { citaLegible, motivoLegible } from '../../../core/utils/citas-legales';

const ESTADO_CITA: Record<EstadoCita, { etiqueta: string; icono: string }> = {
  verificada: { etiqueta: 'Verificada', icono: 'check-circle' },
  no_verificada: { etiqueta: 'NO VERIFICADO', icono: 'x-circle' },
  derogada: { etiqueta: 'Derogada', icono: 'alert-triangle' }
};

/** Plazos, peticiones, vicios y normas citadas del análisis. */
@Component({
  standalone: true,
  selector: 'app-analisis-hallazgos',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analisis-hallazgos.component.html',
  styleUrl: './analisis-hallazgos.component.css'
})
export class AnalisisHallazgosComponent {
  readonly resultado = input.required<SalidaAnalista>();
  readonly citas = input<CitaVerificada[]>([]);

  readonly estadosCita = ESTADO_CITA;
  readonly cita = citaLegible;
  readonly motivo = motivoLegible;
  readonly plazos = computed(() => this.resultado().plazos);
  readonly peticiones = computed(() => this.resultado().peticiones);
  readonly vicios = computed(() => this.resultado().vicios);
  readonly normasSinVerificar = computed(() => this.resultado().normasCitadas);

  /** Explicación breve de por qué aplica una norma (la trae el análisis junto a cada norma citada). */
  explicacionDe(norma: string, articulo: string): string | null {
    return this.resultado().normasCitadas.find((n) => n.norma === norma && n.articulo === articulo)?.explicacion ?? null;
  }
}
