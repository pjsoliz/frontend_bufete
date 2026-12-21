import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { CitasService, Cita } from '../../../core/services/citas.service';
import { SwalService } from '../../../core/services/swal.service';
import { hoyIso, normalizarFecha, parsearFecha } from '../../../core/utils/fechas';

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

const URGENCIA_CLASES: Record<string, string> = { alta: 'urgencia-alta', media: 'urgencia-media', baja: 'urgencia-baja' };
const URGENCIA_TEXTOS: Record<string, string> = { alta: 'Alta', media: 'Media', baja: 'Baja' };

/** Vista «Lista» de la agenda: la tabla de citas con sus filtros y acciones rápidas. */
@Component({
  standalone: true,
  selector: 'app-citas-tabla',
  imports: [FormsModule, LucideAngularModule],
  templateUrl: './citas-tabla.component.html',
  styleUrl: './citas-tabla.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CitasTablaComponent {
  private readonly citasService = inject(CitasService);
  private readonly swal = inject(SwalService);

  readonly citas = input.required<Cita[]>();
  readonly ver = output<string>();
  readonly editar = output<string>();
  readonly nueva = output<void>();
  /** Tras confirmar, completar o cancelar: el padre recarga las citas. */
  readonly cambio = output<void>();

  readonly filtroEstado = signal('todos');
  readonly filtroFecha = signal('');
  readonly filtroUrgencia = signal('todos');
  readonly filtroBusqueda = signal('');

  readonly citasFiltradas = computed(() => {
    const estado = this.filtroEstado();
    const fecha = this.filtroFecha();
    const urgencia = this.filtroUrgencia();
    const busqueda = this.filtroBusqueda().toLowerCase().trim();

    return this.citas()
      .filter(cita => {
        const cumpleBusqueda = !busqueda || [
          cita.cliente?.nombreCompleto ?? '',
          cita.abogado?.nombreCompleto ?? '',
          cita.descripcion ?? '',
          cita.tipoCita?.nombre ?? '',
          cita.areaDerecho?.nombre ?? ''
        ].some(val => val.toLowerCase().includes(busqueda));
        return (estado === 'todos' || cita.estado === estado)
          && (urgencia === 'todos' || cita.urgencia === urgencia)
          && (!fecha || normalizarFecha(cita.fecha) === fecha)
          && cumpleBusqueda;
      })
      .sort((a, b) => parsearFecha(b.fecha, b.hora).getTime() - parsearFecha(a.fecha, a.hora).getTime());
  });

  confirmarCita(id: string): void {
    this.swal.confirm('¿Confirmar cita?', 'La cita quedará marcada como confirmada.', 'Sí, confirmar')
      .then(confirmado => {
        if (!confirmado) return;
        this.citasService.confirmarCita(id).subscribe({
          next: () => { this.swal.success('Cita confirmada'); this.cambio.emit(); },
          error: () => this.swal.error('Error', 'No se pudo confirmar la cita')
        });
      });
  }

  async cancelarCita(id: string): Promise<void> {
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
        next: () => { this.swal.success('Cita cancelada'); this.cambio.emit(); },
        error: (error: { error?: { message?: string }; message?: string }) => {
          this.swal.error('Error al cancelar', error.error?.message ?? error.message ?? 'Error desconocido');
        }
      });
    }
  }

  completarCita(id: string): void {
    this.swal.confirm('¿Marcar como completada?', 'La cita se marcará como finalizada.')
      .then(confirmado => {
        if (!confirmado) return;
        this.citasService.completarCita(id).subscribe({
          next: () => { this.swal.toast('Cita completada'); this.cambio.emit(); },
          error: () => this.swal.error('Error', 'No se pudo completar la cita')
        });
      });
  }

  getEstadoClass(estado: string): string { return ESTADO_CLASES[estado] ?? ''; }
  getEstadoTexto(estado: string): string { return ESTADO_TEXTOS[estado] ?? estado; }
  getUrgenciaClass(urgencia: string): string { return URGENCIA_CLASES[urgencia] ?? ''; }
  getUrgenciaTexto(urgencia: string): string { return URGENCIA_TEXTOS[urgencia] ?? urgencia; }

  formatearFecha(fecha: Date | string): string {
    return parsearFecha(fecha).toLocaleDateString('es-ES', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
  }

  esCitaDeHoy(fecha: string | Date): boolean {
    return normalizarFecha(fecha) === hoyIso();
  }

  esCitaProxima(fecha: string | Date, hora: string): boolean {
    const diffHours = (parsearFecha(fecha, hora).getTime() - Date.now()) / 3_600_000;
    return diffHours > 0 && diffHours <= 24;
  }
}
