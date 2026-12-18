import { Component, OnInit, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { EstadoFicha, tituloFicha } from '../../../shared/modal/estado-ficha';
import { CasoDetalleComponent } from '../caso-detalle/caso-detalle.component';
import { CasoFormComponent } from '../caso-form/caso-form.component';
import { FormsModule } from '@angular/forms';
import { CasosService, Caso } from '../../../core/services/casos.service';
import { AuthService } from '../../../core/services/auth.service';
import { SwalService } from '../../../core/services/swal.service';
import { LucideAngularModule } from 'lucide-angular';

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

const PRIORIDAD_CLASES: Record<string, string> = {
  alta: 'badge-danger',
  media: 'badge-warning',
  baja: 'badge-success'
};

@Component({
  standalone: true,
  selector: 'app-casos-list',
  imports: [CommonModule, RouterModule, FormsModule, LucideAngularModule, ModalComponent, CasoDetalleComponent, CasoFormComponent],
  templateUrl: './casos-list.component.html',
  styleUrls: ['./casos-list.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CasosListComponent implements OnInit {
  private casosService = inject(CasosService);
  private router = inject(Router);
  readonly ficha = signal<EstadoFicha | null>(null);
  readonly tituloModal = computed(() => tituloFicha(this.ficha(), 'caso', 'el'));
  private swal = inject(SwalService);
  readonly esAdmin = inject(AuthService).isAdmin();

  readonly casos = signal<Caso[]>([]);
  readonly loading = signal(true);
  readonly filtroEstado = signal('todos');
  readonly filtroPrioridad = signal('todos');
  readonly filtroBusqueda = signal('');

  readonly casosFiltrados = computed(() => {
    const estado = this.filtroEstado();
    const prioridad = this.filtroPrioridad();
    const q = this.filtroBusqueda().toLowerCase().trim();

    return this.casos().filter(c => {
      const okEstado = estado === 'todos' || c.estado === estado;
      const okPrioridad = prioridad === 'todos' || c.prioridad === prioridad;
      const okBusqueda = !q || [
        c.codigoCaso,
        c.titulo,
        c.nurej ?? '',
        c.cliente?.nombreCompleto ?? '',
        c.abogado?.nombre ?? ''
      ].some(v => v.toLowerCase().includes(q));
      return okEstado && okPrioridad && okBusqueda;
    });
  });

  ngOnInit(): void {
    this.cargarCasos();
  }

  cargarCasos(): void {
    this.loading.set(true);
    this.casosService.getCasos().subscribe({
      next: (data) => {
        this.casos.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.swal.error('Error de carga', 'No se pudieron obtener los casos jurídicos.');
      }
    });
  }

  nuevoCaso(): void { this.ficha.set({ modo: 'nuevo' }); }
  cerrarFicha(): void { this.ficha.set(null); }
  /** Tras guardar o eliminar desde el modal: se cierra y se recarga la lista. */
  alCambiar(): void {
    this.ficha.set(null);
    this.cargarCasos();
  }
  nuevaAdmision(): void { this.router.navigate(['/casos/admision']); }
  verDetalle(id: string): void { this.ficha.set({ modo: 'ver', id }); }
  editarCaso(id: string, event: Event): void {
    event.stopPropagation();
    this.ficha.set({ modo: 'editar', id });
  }

  eliminarCaso(caso: Caso, event: Event): void {
    event.stopPropagation();
    this.swal.confirmDelete(
      '¿Eliminar caso?',
      `Se eliminará el expediente "${caso.codigoCaso} - ${caso.titulo}" de forma permanente.`
    ).then(ok => {
      if (ok) {
        this.casosService.deleteCaso(caso.id).subscribe({
          next: () => {
            this.swal.toast('Caso eliminado exitosamente');
            this.cargarCasos();
          },
          error: () => this.swal.error('Error', 'No se pudo eliminar el caso.')
        });
      }
    });
  }

  getEstadoTexto(estado: string): string { return ESTADO_LABELS[estado] ?? estado; }
  getEstadoClass(estado: string): string { return ESTADO_CLASES[estado] ?? 'badge-neutral'; }
  getPrioridadClass(prioridad: string): string { return PRIORIDAD_CLASES[prioridad] ?? 'badge-neutral'; }

  formatearFecha(fecha?: string | null): string {
    if (!fecha) return '-';
    return new Date(fecha + 'T00:00:00').toLocaleDateString('es-ES', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  }
}
