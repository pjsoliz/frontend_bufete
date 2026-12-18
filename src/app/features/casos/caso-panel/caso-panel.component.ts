import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { PanelLateralComponent } from '../../../shared/panel-lateral/panel-lateral.component';
import { AnalisisDocumentoComponent } from '../analisis-documento/analisis-documento.component';
import { BorradorDetalleComponent } from '../borrador-detalle/borrador-detalle.component';
import { CasoPanelService } from './caso-panel.service';

/** Panel lateral de la pantalla del caso: muestra el análisis de un documento o un borrador. */
@Component({
  standalone: true,
  selector: 'app-caso-panel',
  imports: [PanelLateralComponent, AnalisisDocumentoComponent, BorradorDetalleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-panel-lateral [abierto]="panel.contenido() !== null" [titulo]="titulo()" ancho="lg" (cerrado)="panel.cerrar()">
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
    </app-panel-lateral>
  `
})
export class CasoPanelComponent {
  readonly panel = inject(CasoPanelService);
  readonly titulo = computed(() => (this.panel.contenido()?.tipo === 'borrador' ? 'Borrador' : 'Análisis del documento'));
}
