import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { ConfirmarPasosRespuesta } from '../../../../core/models/admision.model';
import { ModalComponent } from '../../../../shared/modal/modal.component';
import { CasoDetalleComponent } from '../../../casos/caso-detalle/caso-detalle.component';
import { ClienteDetalleComponent } from '../../../clientes/cliente-detalle/cliente-detalle.component';
import { CitaDetalleComponent } from '../../../citas/cita-detalle/cita-detalle.component';

interface Ficha { tipo: 'cliente' | 'caso' | 'cita'; id: string; }
const TITULO: Record<Ficha['tipo'], string> = { cliente: 'Ficha del cliente', caso: 'Ficha del caso', cita: 'Ficha de la cita' };

/** Resumen de lo guardado con enlaces que abren el cliente, el caso y la cita en una ventana. */
@Component({
  standalone: true,
  selector: 'app-resumen-admision',
  imports: [LucideAngularModule, ModalComponent, CasoDetalleComponent, ClienteDetalleComponent, CitaDetalleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './admision.css',
  template: `
    @let r = resultado();
    <div class="alert alert-success" role="status">
      <i-lucide name="check-circle" [size]="16"></i-lucide>
      <span>{{ r.admision === 'cerrada' ? 'Listo: se guardó el cliente. El documento y su análisis se descartaron.' : 'Listo: se guardó lo que elegiste.' }}</span>
    </div>
    <ul class="ag-lista-puntos">
      <li>Cliente: {{ r.cliente.nombreCompleto }} ({{ r.cliente.nuevo ? 'nuevo' : 'ya existía' }})</li>
      @if (r.caso; as c) { <li>Caso: {{ c.codigoCaso }} · {{ c.titulo }} ({{ c.nuevo ? 'nuevo' : 'documento agregado' }})</li> }
      @if (r.cita; as c) { <li>Cita: {{ c.fecha }} a las {{ c.hora }}</li> }
      @if (r.documentosMovidos > 0) { <li>Documentos pasados al caso: {{ r.documentosMovidos }}</li> }
      @if (r.documentosDescartados > 0) { <li>Documentos descartados: {{ r.documentosDescartados }}</li> }
    </ul>
    <div class="pa-enlaces">
      <button type="button" class="btn btn-secondary btn-sm" (click)="abrir('cliente', r.cliente.id)"><i-lucide name="user" [size]="15"></i-lucide><span>Ver cliente</span></button>
      @if (r.caso; as c) { <button type="button" class="btn btn-secondary btn-sm" (click)="abrir('caso', c.id)"><i-lucide name="briefcase" [size]="15"></i-lucide><span>Ver caso</span></button> }
      @if (r.cita; as c) { <button type="button" class="btn btn-secondary btn-sm" (click)="abrir('cita', c.id)"><i-lucide name="calendar" [size]="15"></i-lucide><span>Ver cita</span></button> }
    </div>

    <app-modal [abierto]="ficha() !== null" [titulo]="titulo()" tamano="xl" (cerrado)="ficha.set(null)">
      @if (ficha(); as f) {
        @switch (f.tipo) {
          @case ('cliente') { <app-cliente-detalle [id]="f.id" [enModal]="true" (cerrar)="ficha.set(null)" /> }
          @case ('caso') { <app-caso-detalle [id]="f.id" [enModal]="true" (cerrar)="ficha.set(null)" /> }
          @case ('cita') { <app-cita-detalle [id]="f.id" [enModal]="true" (cerrar)="ficha.set(null)" /> }
        }
      }
    </app-modal>
  `
})
export class ResumenAdmisionComponent {
  readonly resultado = input.required<ConfirmarPasosRespuesta>();
  readonly ficha = signal<Ficha | null>(null);

  titulo(): string {
    const f = this.ficha();
    return f ? TITULO[f.tipo] : '';
  }

  abrir(tipo: Ficha['tipo'], id: string): void {
    this.ficha.set({ tipo, id });
  }
}
