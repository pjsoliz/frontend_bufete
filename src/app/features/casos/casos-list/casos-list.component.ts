import { Component, OnInit, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { EstadoFicha, tituloFicha } from '../../../shared/modal/estado-ficha';
import { CasoDetalleComponent } from '../caso-detalle/caso-detalle.component';
import { CasoFormComponent } from '../caso-form/caso-form.component';
import { FormsModule } from '@angular/forms';
import { CasosService, Caso } from '../../../core/services/casos.service';
import { AuthService } from '../../../core/services/auth.service';
import { SwalService } from '../../../core/services/swal.service';
import { LucideAngularModule } from 'lucide-angular';
import { diasHasta, fechaParaMostrar } from '../../../core/utils/fechas';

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
  selector: 'app-casos-list',
  imports: [CommonModule, RouterModule, FormsModule, LucideAngularModule, ModalComponent, CasoDetalleComponent, CasoFormComponent],
  templateUrl: './casos-list.component.html',
  styleUrls: ['./casos-list.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CasosListComponent implements OnInit {
  private casosService = inject(CasosService);
  readonly ficha = signal<EstadoFicha | null>(null);
  readonly tituloModal = computed(() => tituloFicha(this.ficha(), 'caso', 'el'));
  private swal = inject(SwalService);
  readonly esAdmin = inject(AuthService).isAdmin();

  readonly casos = signal<Caso[]>([]);
  readonly loading = signal(true);
  readonly filtroEstado = signal('todos');
  readonly filtroBusqueda = signal('');
  readonly orden = signal<'reciente' | 'vencimiento'>('reciente');

  readonly casosFiltrados = computed(() => {
    const estado = this.filtroEstado();
    const q = this.filtroBusqueda().toLowerCase().trim();

    return this.casos().filter(c => {
      const okEstado = estado === 'todos' || c.estado === estado;
      const okBusqueda = !q || [
        c.codigoCaso,
        c.titulo,
        c.nurej ?? '',
        c.cliente?.nombreCompleto ?? '',
        c.abogado?.nombre ?? ''
      ].some(v => v.toLowerCase().includes(q));
      return okEstado && okBusqueda;
    });
  });

  ngOnInit(): void {
    this.cargarCasos();
  }

  cargarCasos(): void {
    this.loading.set(true);
    this.casosService.getCasos(this.orden() === 'vencimiento' ? { orden: 'vencimiento' } : undefined).subscribe({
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

  cambiarOrden(valor: 'reciente' | 'vencimiento'): void {
    this.orden.set(valor);
    this.cargarCasos();
  }

  /** Vencimiento del caso: rojo si ya pasó, ámbar si faltan 7 días o menos. Los casos cerrados o archivados no se marcan. */
  vence(caso: Caso): { texto: string; clase: string } | null {
    if (!caso.fechaProximoVencimiento) return null;
    const texto = fechaParaMostrar(caso.fechaProximoVencimiento).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
    if (caso.estado === 'cerrado' || caso.estado === 'archivado') return { texto, clase: '' };
    const dias = diasHasta(caso.fechaProximoVencimiento);
    return { texto, clase: dias < 0 ? 'badge badge-danger' : dias <= 7 ? 'badge badge-warning' : '' };
  }

  nuevoCaso(): void { this.ficha.set({ modo: 'nuevo' }); }
  cerrarFicha(): void { this.ficha.set(null); }
  /** Tras guardar o eliminar desde el modal: se cierra y se recarga la lista. */
  alCambiar(): void {
    this.ficha.set(null);
    this.cargarCasos();
  }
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

  formatearFecha(fecha?: string | null): string {
    if (!fecha) return '-';
    return new Date(fecha + 'T00:00:00').toLocaleDateString('es-ES', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  }
}
