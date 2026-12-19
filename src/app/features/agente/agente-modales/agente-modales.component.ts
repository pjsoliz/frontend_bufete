import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { RevisionHallazgosComponent } from '../../../shared/revision-hallazgos/revision-hallazgos.component';
import { AnalisisDocumentoComponent } from '../../casos/analisis-documento/analisis-documento.component';
import { AnonimizacionRevisionComponent } from '../../casos/anonimizacion-revision/anonimizacion-revision.component';
import { BorradorDetalleComponent } from '../../casos/borrador-detalle/borrador-detalle.component';
import { AgenteUiService, VistaModal } from '../agente-ui.service';

const TITULO: Record<VistaModal['tipo'], string> = {
  analisis: 'Análisis del documento',
  borrador: 'Borrador',
  revision: 'Revisión crítica',
  anonimizacion: 'Revisar anonimización'
};

/** Ventanas del Agente (análisis completo, borrador, revisión, anonimización). Se apilan: la última queda encima. */
@Component({
  standalone: true,
  selector: 'app-agente-modales',
  imports: [ModalComponent, AnalisisDocumentoComponent, BorradorDetalleComponent, AnonimizacionRevisionComponent, RevisionHallazgosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (v of ui.pila(); track $index) {
      <app-modal [abierto]="true" [titulo]="titulo(v)" tamano="xl" (cerrado)="ui.cerrarUltima()">
        @switch (v.tipo) {
          @case ('analisis') {
            <app-analisis-documento [casoId]="v.casoId" [documentoId]="v.documentoId" [analisisId]="v.analisisId" [esAdmision]="v.esAdmision ?? false" [enPanel]="true"
              (cerrar)="ui.cerrarUltima()" (abrirBorrador)="ui.abrir({ tipo: 'borrador', casoId: v.casoId, borradorId: $event })" />
          }
          @case ('borrador') {
            <app-borrador-detalle [casoId]="v.casoId" [borradorId]="v.borradorId" [enPanel]="true" (cerrar)="ui.cerrarUltima()" />
          }
          @case ('revision') {
            @if (v.revision.resultado; as r) { <app-revision-hallazgos [resultado]="r" /> }
          }
          @case ('anonimizacion') {
            <app-anonimizacion-revision [casoId]="v.casoId" [documentoId]="v.documentoId" [volver]="v.volver" [enPanel]="true" (cerrar)="ui.cerrarUltima()" />
          }
        }
      </app-modal>
    }
  `
})
export class AgenteModalesComponent {
  readonly ui = inject(AgenteUiService);

  titulo(v: VistaModal): string {
    return TITULO[v.tipo];
  }
}
