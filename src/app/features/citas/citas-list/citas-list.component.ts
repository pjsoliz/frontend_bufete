import { Component, OnInit, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { EstadoFicha, tituloFicha, tamanoFicha } from '../../../shared/modal/estado-ficha';
import { CitaDetalleComponent } from '../cita-detalle/cita-detalle.component';
import { CitaFormComponent } from '../cita-form/cita-form.component';
import { FormsModule } from '@angular/forms';
import { CitasService, Cita } from '../../../core/services/citas.service';
import { SwalService } from '../../../core/services/swal.service';
import { hoyIso, normalizarFecha, parsearFecha } from '../../../core/utils/fechas';
import { LucideAngularModule } from 'lucide-angular';

interface CitasStats {
  total: number;
  pendientes: number;
  confirmadas: number;
  completadas: number;
  canceladas: number;
}

const ESTADO_CLASES: Record<string, string> = {
  pendiente: 'estado-pendiente',
  confirmada: 'estado-confirmada',
  completada: 'estado-completada',
  cancelada: 'estado-cancelada'
};

const ESTADO_TEXTOS: Record<string, string> = {
  pendiente: 'Pendiente',
  confirmada: 'Confirmada',
  completada: 'Completada',
  cancelada: 'Cancelada'
};

const URGENCIA_CLASES: Record<string, string> = {
  alta: 'urgencia-alta',
  media: 'urgencia-media',
  baja: 'urgencia-baja'
};

const URGENCIA_TEXTOS: Record<string, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja'
};

@Component({
  standalone: true,
  selector: 'app-citas-list',
  imports: [CommonModule, RouterModule, FormsModule, LucideAngularModule, ModalComponent, CitaDetalleComponent, CitaFormComponent],
  templateUrl: './citas-list.component.html',
  styleUrls: ['./citas-list.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CitasListComponent implements OnInit {
  private citasService = inject(CitasService);
  private router = inject(Router);
  readonly ficha = signal<EstadoFicha | null>(null);
  readonly tituloModal = computed(() => tituloFicha(this.ficha(), 'cita', 'la'));
  readonly tamanoModal = computed(() => tamanoFicha(this.ficha()));
  private swal = inject(SwalService);

  readonly citas = signal<Cita[]>([]);
  readonly loading = signal(true);
  readonly filtroEstado = signal('todos');
  readonly filtroFecha = signal('');
  readonly filtroUrgencia = signal('todos');
  readonly filtroBusqueda = signal('');

  readonly stats = computed<CitasStats>(() => {
    const list = this.citas();
    return {
      total: list.length,
      pendientes: list.filter(c => c.estado === 'pendiente').length,
      confirmadas: list.filter(c => c.estado === 'confirmada').length,
      completadas: list.filter(c => c.estado === 'completada').length,
      canceladas: list.filter(c => c.estado === 'cancelada').length
    };
  });

  readonly citasFiltradas = computed(() => {
    const estado = this.filtroEstado();
    const fecha = this.filtroFecha();
    const urgencia = this.filtroUrgencia();
    const busqueda = this.filtroBusqueda().toLowerCase().trim();

    return this.citas()
      .filter(cita => {
        const cumpleEstado = estado === 'todos' || cita.estado === estado;
        const cumpleUrgencia = urgencia === 'todos' || cita.urgencia === urgencia;

        let cumpleFecha = true;
        if (fecha) {
          cumpleFecha = normalizarFecha(cita.fecha) === fecha;
        }

        const cumpleBusqueda = !busqueda || [
          cita.cliente?.nombreCompleto ?? '',
          cita.abogado?.nombreCompleto ?? '',
          cita.descripcion ?? '',
          cita.tipoCita?.nombre ?? '',
          cita.areaDerecho?.nombre ?? ''
        ].some(val => val.toLowerCase().includes(busqueda));

        return cumpleEstado && cumpleUrgencia && cumpleFecha && cumpleBusqueda;
      })
      .sort((a, b) => {
        const fechaA = new Date(`${a.fecha}T${a.hora}`);
        const fechaB = new Date(`${b.fecha}T${b.hora}`);
        return fechaB.getTime() - fechaA.getTime();
      });
  });

  ngOnInit(): void { this.cargarCitas(); }

  cargarCitas(): void {
    this.loading.set(true);
    this.citasService.getCitas().subscribe({
      next: (data) => { this.citas.set(data); this.loading.set(false); },
      error: () => { this.loading.set(false); this.swal.error('Error de carga', 'Verifica la conexión con el servidor.'); }
    });
  }

  onFiltroEstadoChange(v: string): void { this.filtroEstado.set(v); }
  onFiltroFechaChange(v: string): void { this.filtroFecha.set(v); }
  onFiltroUrgenciaChange(v: string): void { this.filtroUrgencia.set(v); }
  onFiltroBusquedaChange(v: string): void { this.filtroBusqueda.set(v); }

  nuevaCita(): void { this.ficha.set({ modo: 'nuevo' }); }
  cerrarFicha(): void { this.ficha.set(null); }
  /** Tras guardar o cancelar desde el modal: se cierra y se recarga la lista. */
  alCambiar(): void {
    this.ficha.set(null);
    this.cargarCitas();
  }
  editarCita(id: string, event: Event): void { event.stopPropagation(); this.ficha.set({ modo: 'editar', id }); }
  verDetalle(id: string): void { this.ficha.set({ modo: 'ver', id }); }

  confirmarCita(id: string, event: Event): void {
    event.stopPropagation();
    this.swal.confirm('¿Confirmar cita?', 'La cita quedará marcada como confirmada.', 'Sí, confirmar')
      .then(confirmado => {
        if (confirmado) {
          this.citasService.confirmarCita(id).subscribe({
            next: () => { this.swal.success('Cita confirmada'); this.cargarCitas(); },
            error: () => this.swal.error('Error', 'No se pudo confirmar la cita')
          });
        }
      });
  }

  async cancelarCita(id: string, event: Event): Promise<void> {
    event.stopPropagation();
    const { value: motivo } = await import('sweetalert2').then(swal => swal.default.fire({
      title: 'Cancelar cita',
      input: 'text',
      inputLabel: 'Motivo de la cancelación',
      inputPlaceholder: 'Ingrese el motivo...',
      showCancelButton: true,
      confirmButtonText: 'Cancelar cita',
      cancelButtonText: 'Volver',
      confirmButtonColor: '#d32f2f',
      background: '#1a1a2e',
      color: '#e8c97e',
      inputValidator: (value) => (!value?.trim() ? 'Debe proporcionar un motivo' : null)
    }));

    if (motivo) {
      this.citasService.cancelarCita(id, motivo.trim()).subscribe({
        next: () => { this.swal.success('Cita cancelada'); this.cargarCitas(); },
        error: (error: { error?: { message?: string }; message?: string }) => {
          this.swal.error('Error al cancelar', error.error?.message ?? error.message ?? 'Error desconocido');
        }
      });
    }
  }

  completarCita(id: string, event: Event): void {
    event.stopPropagation();
    this.swal.confirm('¿Marcar como completada?', 'La cita se marcará como finalizada.')
      .then(confirmado => {
        if (confirmado) {
          this.citasService.completarCita(id).subscribe({
            next: () => { this.swal.toast('Cita completada'); this.cargarCitas(); },
            error: () => this.swal.error('Error', 'No se pudo completar la cita')
          });
        }
      });
  }

  eliminarCita(id: string, event: Event): void {
    event.stopPropagation();
    this.swal.confirmDelete('¿Eliminar cita?', 'Esta acción no se puede deshacer.')
      .then(confirmado => {
        if (confirmado) {
          this.citasService.deleteCita(id).subscribe({
            next: () => { this.swal.toast('Cita eliminada exitosamente'); this.cargarCitas(); },
            error: () => this.swal.error('Error', 'No se pudo eliminar la cita')
          });
        }
      });
  }

  getEstadoClass(estado: string): string { return ESTADO_CLASES[estado] ?? ''; }
  getEstadoTexto(estado: string): string { return ESTADO_TEXTOS[estado] ?? estado; }
  getUrgenciaClass(urgencia: string): string { return URGENCIA_CLASES[urgencia] ?? ''; }
  getUrgenciaTexto(urgencia: string): string { return URGENCIA_TEXTOS[urgencia] ?? urgencia; }

  formatearFecha(fecha: Date | string): string {
    return parsearFecha(fecha).toLocaleDateString('es-ES', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
  }

  formatearHora(hora: string): string {
    const [hours, minutes] = hora.split(':');
    const hour = parseInt(hours);
    return `${hour % 12 || 12}:${minutes} ${hour >= 12 ? 'PM' : 'AM'}`;
  }

  esCitaDeHoy(fecha: string | Date): boolean {
    return normalizarFecha(fecha) === hoyIso();
  }

  esCitaProxima(fecha: string | Date, hora: string): boolean {
    const diffHours = (parsearFecha(fecha, hora).getTime() - Date.now()) / 3_600_000;
    return diffHours > 0 && diffHours <= 24;
  }
}
