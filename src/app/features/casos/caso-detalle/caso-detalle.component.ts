import { Component, OnInit, inject, input, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CasosService, Caso } from '../../../core/services/casos.service';
import { ControlProcesalComponent } from '../control-procesal/control-procesal.component';
import { ArchivoService } from '../../../core/services/archivo.service';
import { SwalService } from '../../../core/services/swal.service';
import { fechaParaMostrar } from '../../../core/utils/fechas';
import { LucideAngularModule } from 'lucide-angular';
import { CasoDocumentosComponent } from '../caso-documentos/caso-documentos.component';
import { CasoBorradoresComponent } from '../caso-borradores/caso-borradores.component';
import { CasoPanelComponent } from '../caso-panel/caso-panel.component';

const ESTADO_LABELS: Record<string, string> = {
  en_evaluacion: 'En Evaluación',
  en_proceso: 'En Proceso',
  audiencia: 'Audiencia',
  sentencia: 'Sentencia',
  cerrado: 'Cerrado',
  archivado: 'Archivado'
};

const ESTADO_CLASES: Record<string, string> = {
  en_evaluacion: 'badge-warning',
  en_proceso: 'badge-info',
  audiencia: 'badge-primary',
  sentencia: 'badge-secondary',
  cerrado: 'badge-success',
  archivado: 'badge-neutral'
};

import { CasoConsentimientoComponent } from './caso-consentimiento.component';

@Component({
  standalone: true,
  selector: 'app-caso-detalle',
  imports: [CommonModule, RouterModule, FormsModule, LucideAngularModule, CasoDocumentosComponent, CasoBorradoresComponent, CasoPanelComponent, ControlProcesalComponent, CasoConsentimientoComponent],
  templateUrl: './caso-detalle.component.html',
  styleUrls: ['./caso-detalle.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CasoDetalleComponent implements OnInit {
  private router = inject(Router);
  private casosService = inject(CasosService);
  private swal = inject(SwalService);
  private archivo = inject(ArchivoService);

  /** Enlazado desde la ruta (`withComponentInputBinding`) o pasado por el modal de la lista. */
  readonly id = input<string | undefined>(undefined);
  /** En un modal no se navega: se emiten `cerrar` y `guardado`. */
  readonly enModal = input(false);
  readonly cerrar = output<void>();
  readonly guardado = output<void>();
  readonly editar = output<string>();

  readonly caso = signal<Caso | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal('');

  ngOnInit(): void {
    const id = this.id();
    if (id) this.cargarCaso(id);
  }

  cargarCaso(id: string): void {
    this.loading.set(true);
    this.casosService.getCasoById(id).subscribe({
      next: (data) => {
        this.caso.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('No se pudo cargar el expediente del caso.');
        this.loading.set(false);
      }
    });
  }

  /** Recarga el caso sin mostrar el estado de carga (p. ej. tras subir un documento, que crea una actuación). */
  refrescarCaso(): void {
    const c = this.caso();
    if (!c) return;
    this.casosService.getCasoById(c.id).subscribe({ next: (data) => this.caso.set(data) });
  }

  volver(): void {
    if (this.enModal()) this.cerrar.emit();
    else this.router.navigate(['/casos']);
  }

  editarCaso(): void {
    const c = this.caso();
    if (!c) return;
    if (this.enModal()) this.editar.emit(c.id);
    else this.router.navigate(['/casos/editar', c.id]);
  }

  async archivar(): Promise<void> {
    const c = this.caso();
    if (!c) return;
    const hecho = c.estado === 'archivado' ? await this.archivo.restaurarCaso(c) : await this.archivo.archivarCaso(c);
    if (!hecho) return;
    if (this.enModal()) this.guardado.emit();
    else this.cargarCaso(c.id);
  }

  getEstadoTexto(estado: string): string { return ESTADO_LABELS[estado] ?? estado; }
  getEstadoClass(estado: string): string { return ESTADO_CLASES[estado] ?? 'badge-neutral'; }

  formatearFecha(fecha?: string | null): string {
    if (!fecha) return '-';
    return fechaParaMostrar(fecha).toLocaleDateString('es-ES', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  }
}
