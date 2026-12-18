import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AVISO_IA, AccionSugerida, CitaMensaje, MensajeVista, TipoAccionSugerida, TipoVinculo } from '../../../core/models/agente.model';
import { EstadoCita } from '../../../core/models/redaccion.model';
import { mensajeErrorTarea } from '../../../core/utils/ia-errores';

const ESTADO_CITA: Record<EstadoCita, { etiqueta: string; clase: string; icono: string }> = {
  verificada: { etiqueta: 'Verificada', clase: 'badge-success', icono: 'check-circle' },
  no_verificada: { etiqueta: 'NO VERIFICADO', clase: 'badge-danger', icono: 'x-circle' },
  derogada: { etiqueta: 'Derogada', clase: 'badge-warning', icono: 'alert-triangle' }
};

const ETIQUETA_ACCION: Record<TipoAccionSugerida, string> = {
  ninguna: '',
  analizar_documento: 'Analizar un documento',
  redactar: 'Elaborar este escrito',
  admision: 'Crear asunto desde un documento'
};

const ETIQUETA_VINCULO: Record<TipoVinculo, string> = {
  analisis: 'Se analizó un documento',
  flujo: 'Se inició un borrador',
  borrador: 'Se creó un borrador',
  admision: 'Se creó un asunto'
};

/** Un mensaje del hilo: pregunta del abogado, respuesta del especialista o acción realizada. */
@Component({
  standalone: true,
  selector: 'app-chat-mensaje',
  imports: [LucideAngularModule],
  styleUrl: './chat-mensaje.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let m = mensaje();
    @switch (m.rol) {
      @case ('abogado') {
        <div class="cm-fila cm-derecha"><div class="cm-burbuja cm-abogado"><p class="ag-pre">{{ m.texto }}</p></div></div>
      }
      @case ('accion') {
        <div class="cm-fila"><p class="cm-accion"><i-lucide name="check-circle" [size]="15"></i-lucide>
          {{ m.referencia ? etiquetaVinculo(m.referencia.tipo) : 'Acción realizada' }}
          @if (m.referencia?.estado === 'eliminado') { (ya no existe) }</p></div>
      }
      @default {
        <div class="cm-fila"><div class="cm-burbuja cm-asistente">
          @if (m.estado === 'procesando') {
            <div class="ag-fila" role="status" aria-live="polite"><div class="spinner spinner-sm spinner-gold"></div><span class="ag-muted">Consultando al especialista…</span></div>
          } @else if (m.estado === 'fallido') {
            <div class="alert alert-danger" role="alert"><i-lucide name="alert-circle" [size]="16"></i-lucide><span>{{ errorTexto() }}</span></div>
          } @else if (m.respuesta; as r) {
            <p class="ag-pre">{{ r.texto }}</p>
            @if (m.citas.length > 0) {
              <section aria-label="Citas legales">
                <h4 class="ag-titulo-seccion">Citas</h4>
                <ul class="ag-lista">
                  @for (c of m.citas; track $index) {
                    <li class="cm-cita">
                      <span class="badge" [class]="estadoCita(c).clase">{{ estadoCita(c).etiqueta }}</span>
                      <span [class.ag-peligro]="c.estado === 'no_verificada'">{{ c.cita }}</span>
                      @if (c.motivo) { <small class="ag-muted">{{ c.motivo }}</small> }
                    </li>
                  }
                </ul>
              </section>
            }
            @if (r.faltantes.length > 0) {
              <section aria-label="Datos que faltan">
                <h4 class="ag-titulo-seccion">Faltan datos</h4>
                <ul class="ag-lista-puntos">@for (f of r.faltantes; track $index) {<li>{{ f }}</li>}</ul>
              </section>
            }
            @if (r.fuentesNoVerificables.length > 0) {
              <section aria-label="Fuentes no verificables">
                <h4 class="ag-titulo-seccion"><span class="ag-peligro">NO VERIFICABLE</span> · compruébalo tú</h4>
                <ul class="ag-lista-puntos">@for (f of r.fuentesNoVerificables; track $index) {<li>{{ f }}</li>}</ul>
              </section>
            }
            @for (a of m.advertencias; track $index) {
              <div class="alert alert-warning" role="alert"><i-lucide name="alert-triangle" [size]="16"></i-lucide><span>{{ a }}</span></div>
            }
            @if (accion(); as a) {
              <div class="ag-fila">
                <button type="button" class="btn btn-primary btn-sm" (click)="accionElegida.emit(a)">
                  <i-lucide name="sparkles" [size]="15"></i-lucide><span>{{ etiquetaAccion(a) }}</span>
                </button>
              </div>
            }
            <small class="ag-muted">Confianza: {{ r.confianza }}. {{ aviso }}</small>
          }
        </div></div>
      }
    }
  `
})
export class ChatMensajeComponent {
  readonly mensaje = input.required<MensajeVista>();
  readonly accionElegida = output<AccionSugerida>();
  readonly aviso = AVISO_IA;

  readonly accion = computed(() => {
    const a = this.mensaje().respuesta?.accionSugerida;
    return a && a.tipo !== 'ninguna' ? a : null;
  });
  readonly errorTexto = computed(() => mensajeErrorTarea(this.mensaje().errorCodigo));

  estadoCita(c: CitaMensaje): { etiqueta: string; clase: string; icono: string } {
    return ESTADO_CITA[c.estado];
  }

  etiquetaAccion(a: AccionSugerida): string {
    return ETIQUETA_ACCION[a.tipo];
  }

  etiquetaVinculo(tipo: TipoVinculo): string {
    return ETIQUETA_VINCULO[tipo];
  }
}
