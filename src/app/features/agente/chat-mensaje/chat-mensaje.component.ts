import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AVISO_IA, AccionSugerida, MensajeVista, TipoAccionSugerida } from '../../../core/models/agente.model';
import { mensajeErrorTarea } from '../../../core/utils/ia-errores';
import { CitasFundamentoComponent } from '../../../shared/citas-fundamento/citas-fundamento.component';
import { AgenteUiService } from '../agente-ui.service';
import { TarjetaAccionComponent } from '../tarjetas/tarjeta-accion.component';

const ETIQUETA_ACCION: Record<TipoAccionSugerida, string> = {
  ninguna: '',
  analizar_documento: 'Analizar un documento',
  redactar: 'Preparar este escrito',
  admision: 'Analizar un documento sin caso',
  revision_critica: 'Pedir revisión crítica',
  dictamen: 'Preparar dictamen',
  informe_cliente: 'Preparar informe para el cliente',
  estrategia_probatoria: 'Preparar estrategia probatoria'
};

/** Título de apartado que pone el servidor: «2) Fundamento» en una línea propia. */
const TITULO_APARTADO = /^\d\) .{3,60}$/;

function enBloques(texto: string): { titulo: string; texto: string }[] {
  const bloques = [{ titulo: '', texto: '' }];
  for (const linea of texto.split('\n')) {
    if (TITULO_APARTADO.test(linea) && !/[.;:,]$/.test(linea)) bloques.push({ titulo: linea.replace(/^\d\) /, ''), texto: '' });
    else bloques[bloques.length - 1].texto += `${linea}\n`;
  }
  return bloques.map((b) => ({ ...b, texto: b.texto.trim() })).filter((b) => b.titulo || b.texto);
}

/** Un mensaje del hilo: pregunta del abogado, respuesta del especialista o tarjeta con el resultado de una acción. */
@Component({
  standalone: true,
  selector: 'app-chat-mensaje',
  imports: [LucideAngularModule, CitasFundamentoComponent, TarjetaAccionComponent],
  styleUrl: './chat-mensaje.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let m = mensaje();
    @switch (m.rol) {
      @case ('abogado') {
        <div class="cm-fila cm-derecha"><div class="cm-burbuja cm-abogado"><p class="ag-pre">{{ m.texto }}</p></div></div>
      }
      @case ('accion') {
        <div class="cm-fila"><app-tarjeta-accion class="cm-tarjeta" [referencia]="m.referencia" [casoId]="casoId()" /></div>
      }
      @default {
        <div class="cm-fila"><div class="cm-burbuja cm-asistente">
          @if (m.estado === 'procesando') {
            <div class="ag-fila" role="status" aria-live="polite"><div class="spinner spinner-sm spinner-gold"></div><span class="ag-muted">Consultando al especialista…</span></div>
          } @else if (m.estado === 'fallido') {
            <div class="alert alert-danger" role="alert"><i-lucide name="alert-circle" [size]="16"></i-lucide><span>{{ errorTexto() }}</span></div>
          } @else if (m.respuesta; as r) {
            @for (b of bloques(); track $index) {
              @if (b.titulo) { <h4 class="ag-titulo-seccion">{{ b.titulo }}</h4> }
              @if (b.texto) { <p class="ag-pre">{{ b.texto }}</p> }
            }
            <app-citas-fundamento [citas]="m.citas" [aCuidar]="m.citasACuidar" [otras]="r.fuentesNoVerificables" />
            @if (r.faltantes.length > 0) {
              <section aria-label="Datos que faltan">
                <h4 class="ag-titulo-seccion">Faltan datos</h4>
                <ul class="ag-lista-puntos">@for (f of r.faltantes; track $index) {<li>{{ f }}</li>}</ul>
              </section>
            }
            @for (a of m.advertencias; track $index) {
              <div class="alert alert-warning" role="alert"><i-lucide name="alert-triangle" [size]="16"></i-lucide><span>{{ a }}</span></div>
            }
            @if (accion(); as a) {
              <div class="ag-fila">
                <button type="button" class="btn btn-primary btn-sm" (click)="elegir(a)">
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
  private ui = inject(AgenteUiService);

  readonly mensaje = input.required<MensajeVista>();
  /** Caso de la conversación: los resultados de análisis, borradores y revisiones pertenecen a él. */
  readonly casoId = input<string | null>(null);
  readonly aviso = AVISO_IA;

  readonly accion = computed(() => {
    const a = this.mensaje().respuesta?.accionSugerida;
    return a && a.tipo !== 'ninguna' ? a : null;
  });
  readonly bloques = computed(() => enBloques(this.mensaje().respuesta?.texto ?? ''));
  readonly errorTexto = computed(() => mensajeErrorTarea(this.mensaje().errorCodigo));

  etiquetaAccion(a: AccionSugerida): string {
    return ETIQUETA_ACCION[a.tipo];
  }

  /** La sugerencia del especialista se lleva a la caja de mensaje: el abogado la ve y la lanza. */
  elegir(a: AccionSugerida): void {
    switch (a.tipo) {
      case 'analizar_documento': this.ui.pedir({ intencion: 'analizar' }); break;
      case 'admision':
        if (this.ui.admisionPendiente()) this.ui.enfocarAdmision.update((n) => n + 1);
        else this.ui.pedir({ intencion: 'analizar' });
        break;
      case 'redactar': this.ui.pedir({ intencion: 'redactar', tipoEscrito: a.tipoEscrito ?? 'memorial', texto: a.puntosClave.join('\n') }); break;
      case 'revision_critica': this.ui.pedir({ intencion: 'revisar' }); break;
      case 'dictamen': this.ui.pedir({ intencion: 'dictamen', texto: a.puntosClave.join('\n') }); break;
      case 'informe_cliente': this.ui.pedir({ intencion: 'informe_cliente', texto: a.puntosClave.join('\n') }); break;
      case 'estrategia_probatoria': this.ui.pedir({ intencion: 'estrategia', texto: a.puntosClave.join('\n') }); break;
      default: break;
    }
  }
}
