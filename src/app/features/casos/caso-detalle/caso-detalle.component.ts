import { Component, OnInit, inject, input, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CasosService, Caso, EstadoCaso, EtapaProcesal } from '../../../core/services/casos.service';
import { AuthService } from '../../../core/services/auth.service';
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

@Component({
  standalone: true,
  selector: 'app-caso-detalle',
  imports: [CommonModule, RouterModule, FormsModule, LucideAngularModule, CasoDocumentosComponent, CasoBorradoresComponent, CasoPanelComponent],
  templateUrl: './caso-detalle.component.html',
  styleUrls: ['./caso-detalle.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CasoDetalleComponent implements OnInit {
  private router = inject(Router);
  private casosService = inject(CasosService);
  private swal = inject(SwalService);
  readonly esAdmin = inject(AuthService).isAdmin();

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

  readonly nuevoEstado = signal<EstadoCaso>('en_evaluacion');
  readonly nuevaEtapa = signal<EtapaProcesal>('inicio');
  readonly notaActuacion = signal('');
  readonly tituloActuacion = signal('');
  readonly guardando = signal(false);

  ngOnInit(): void {
    const id = this.id();
    if (id) this.cargarCaso(id);
  }

  cargarCaso(id: string): void {
    this.loading.set(true);
    this.casosService.getCasoById(id).subscribe({
      next: (data) => {
        this.caso.set(data);
        this.nuevoEstado.set(data.estado);
        this.nuevaEtapa.set(data.etapaProcesal);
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

  actualizarEstado(): void {
    const c = this.caso();
    if (!c) return;
    this.guardando.set(true);
    this.casosService.updateEstado(c.id, this.nuevoEstado(), this.nuevaEtapa()).subscribe({
      next: (actualizado) => {
        this.caso.set(actualizado);
        this.guardando.set(false);
        this.swal.toast('Estado procesal actualizado');
      },
      error: () => {
        this.guardando.set(false);
        this.swal.error('Error', 'No se pudo actualizar el estado.');
      }
    });
  }

  agregarActuacion(): void {
    const c = this.caso();
    const titulo = this.tituloActuacion().trim();
    if (!c || !titulo) return;

    this.guardando.set(true);
    this.casosService.addActuacion(c.id, 'nota', titulo, this.notaActuacion().trim() || undefined).subscribe({
      next: () => {
        this.tituloActuacion.set('');
        this.notaActuacion.set('');
        this.guardando.set(false);
        this.swal.toast('Actuación registrada en el expediente');
        this.cargarCaso(c.id);
      },
      error: () => {
        this.guardando.set(false);
        this.swal.error('Error', 'No se pudo registrar la actuación.');
      }
    });
  }

  eliminarCaso(): void {
    const c = this.caso();
    if (!c) return;
    this.swal.confirmDelete('¿Eliminar caso?', `Se eliminará "${c.codigoCaso} - ${c.titulo}" permanentemente.`)
      .then(ok => {
        if (ok) {
          this.casosService.deleteCaso(c.id).subscribe({
            next: () => {
              this.swal.toast('Caso eliminado');
              if (this.enModal()) this.guardado.emit();
              else this.router.navigate(['/casos']);
            },
            error: () => this.swal.error('Error', 'No se pudo eliminar el caso.')
          });
        }
      });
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
