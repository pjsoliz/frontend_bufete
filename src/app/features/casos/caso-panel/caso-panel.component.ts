import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { AnalisisDocumentoComponent } from '../analisis-documento/analisis-documento.component';
import { BorradorDetalleComponent } from '../borrador-detalle/borrador-detalle.component';
import { CasoPanelService } from './caso-panel.service';

/** Panel lateral de la pantalla del caso: muestra el análisis de un documento o un borrador. */
@Component({
  standalone: true,
  selector: 'app-caso-panel',
  imports: [ModalComponent, AnalisisDocumentoComponent, BorradorDetalleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-modal [abierto]="panel.contenido() !== null" [titulo]="titulo()" tamano="lg" (cerrado)="panel.cerrar()">
      @if (panel.contenido(); as c) {
        @switch (c.tipo) {
          @case ('analisis') {
            <app-analisis-documento [casoId]="c.casoId" [documentoId]="c.documentoId" [analisisId]="c.analisisId"
              [enPanel]="true" (cerrar)="panel.cerrar()" (abrirBorrador)="panel.abrirBorrador(c.casoId, $event)" />
          }
          @case ('borrador') {
            <app-borrador-detalle [casoId]="c.casoId" [borradorId]="c.borradorId" [enPanel]="true" (cerrar)="panel.cerrar()" />
          }
        }
      }
    </app-modal>
  `
})
export class CasoPanelComponent {
  readonly panel = inject(CasoPanelService);
  readonly titulo = computed(() => (this.panel.contenido()?.tipo === 'borrador' ? 'Borrador' : 'Análisis del documento'));
}
