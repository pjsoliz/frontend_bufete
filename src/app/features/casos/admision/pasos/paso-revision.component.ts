import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DocumentoResumen } from '../../../../core/models/documento.model';
import {
  AnonimizarDocumentoBotonComponent,
  ESTADO_ANON
} from '../../caso-documentos/anonimizar-documento-boton.component';

/** Paso 2: estado de anonimización de cada documento y acceso a la revisión. */
@Component({
  standalone: true,
  selector: 'app-admision-paso-revision',
  imports: [AnonimizarDocumentoBotonComponent],
  styleUrls: ['../admision.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card">
      <div class="panel-cuerpo">
        <h2 class="card-title">Revisar la anonimización</h2>
        <p class="text-muted">
          Cada documento debe quedar <strong>revisado</strong> antes de analizarlo con IA.
        </p>
        @if (documentos().length === 0) {
          <p class="text-muted">Aún no hay documentos. Vuelve al paso 1 para subir uno.</p>
        }
        <ul class="lista-sin-vineta">
          @for (doc of documentos(); track doc.id) {
            <li class="doc-fila-simple">
              <div>
                <strong>{{ doc.nombreArchivo }}</strong>
                <div>
                  <span class="badge" [class]="estado[doc.estadoAnonimizacion]?.clase ?? 'badge-neutral'">
                    {{ estado[doc.estadoAnonimizacion]?.etiqueta ?? 'Sin anonimizar' }}
                  </span>
                </div>
              </div>
              <app-anonimizar-documento-boton [casoId]="admisionId()" [doc]="doc" [desdeAdmision]="true"
                (documentoInexistente)="cambio.emit()" />
            </li>
          }
        </ul>
      </div>
    </div>
  `
})
export class PasoRevisionComponent {
  readonly admisionId = input.required<string>();
  readonly documentos = input.required<DocumentoResumen[]>();
  readonly estado = ESTADO_ANON;
  readonly cambio = output<void>();
}
