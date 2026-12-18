import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { FlujoProgreso, PASO_FLUJO_ETIQUETA, SalidaAnalista, mensajeRespuestaCodigo } from '../../../core/models/analisis.model';

const ETIQUETA_ESCRITO: Record<string, string> = {
  contestacion: 'Contestación',
  memorial: 'Memorial',
  recurso: 'Recurso',
  otro: 'Otro escrito',
  ninguna: 'No hace falta responder'
};

/** Respuesta propuesta: tipo de escrito, puntos clave, progreso del borrador y enlace al mismo. */
@Component({
  standalone: true,
  selector: 'app-analisis-respuesta',
  imports: [RouterLink, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analisis-respuesta.component.html',
  styleUrl: './analisis-respuesta.component.css'
})
export class AnalisisRespuestaComponent {
  readonly casoId = input.required<string>();
  readonly resultado = input.required<SalidaAnalista>();
  readonly borradorId = input<string | null>(null);
  readonly flujo = input<FlujoProgreso | null>(null);
  readonly respuestaCodigo = input<string | null>(null);
  readonly respondiendo = input(false);

  readonly tipo = computed(() => ETIQUETA_ESCRITO[this.resultado().respuestaSugerida.tipoEscrito] ?? 'Escrito');
  readonly puntos = computed(() => this.resultado().respuestaSugerida.puntosClave);
  readonly sinRespuesta = computed(() => mensajeRespuestaCodigo(this.respuestaCodigo()));
  readonly pasoFlujo = computed(() => {
    const f = this.flujo();
    return f ? `${PASO_FLUJO_ETIQUETA[f.pasoActual]} (vuelta ${f.vuelta + 1} de ${f.maxVueltas + 1})…` : 'Preparando borrador…';
  });
}
