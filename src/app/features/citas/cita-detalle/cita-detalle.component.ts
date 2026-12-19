import { Component, OnInit, inject, input, output, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { CitasService, Cita } from '../../../core/services/citas.service';
import { Caso, CasosService } from '../../../core/services/casos.service';
import { SwalService } from '../../../core/services/swal.service';
import { hoyIso, normalizarFecha, parsearFecha } from '../../../core/utils/fechas';
import { LucideAngularModule } from 'lucide-angular';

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

const TIPO_CLASES: Record<string, string> = {
  consulta: 'tipo-consulta',
  audiencia: 'tipo-audiencia',
  reunion: 'tipo-reunion',
  firma: 'tipo-firma',
  otro: 'tipo-otro'
};

const TIPO_TEXTOS: Record<string, string> = {
  consulta: 'Consulta',
  audiencia: 'Audiencia',
  reunion: 'Reunión',
  firma: 'Firma de Documentos',
  otro: 'Otro'
};

@Component({
  standalone: true,
  selector: 'app-cita-detalle',
  imports: [CommonModule, RouterModule, LucideAngularModule],
  templateUrl: './cita-detalle.component.html',
  styleUrls: ['./cita-detalle.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CitaDetalleComponent implements OnInit {
  readonly router = inject(Router);
  private citasService = inject(CitasService);
  private swal = inject(SwalService);
  private casosService = inject(CasosService);

  /** Enlazado desde la ruta (`withComponentInputBinding`) o pasado por el modal de la lista. */
  readonly id = input<string | undefined>(undefined);
  /** En un modal no se navega: se emiten `cerrar` y `guardado`. */
  readonly enModal = input(false);
  readonly cerrar = output<void>();
  readonly guardado = output<void>();
  readonly editar = output<string>();

  readonly cita = signal<Cita | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  /** Caso vinculado a la cita (si tiene y se pudo leer). */
  readonly caso = signal<Caso | null>(null);

  readonly esPasada = computed(() => {
    const c = this.cita();
    if (!c) return false;
    return parsearFecha(c.fecha, c.hora) < new Date();
  });

  readonly esHoy = computed(() => {
    const c = this.cita();
    if (!c) return false;
    return normalizarFecha(c.fecha) === hoyIso();
  });

  readonly tieneNotas = computed(() => {
    const notas = this.cita()?.notasAdicionales;
    return !!(notas && notas.trim() !== '');
  });

  ngOnInit(): void {
    const id = this.id();
    if (id) this.cargarCita(id);
  }

  cargarCita(id: string): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.citasService.getCitaById(id).subscribe({
      next: (cita) => {
        this.cita.set(cita ?? null);
        this.cargarCaso(cita?.casoId);
        if (!cita) this.errorMessage.set('Cita no encontrada');
        this.loading.set(false);
      },
      error: () => { this.errorMessage.set('Error al cargar la cita'); this.loading.set(false); }
    });
  }

  private cargarCaso(casoId: string | null | undefined): void {
    this.caso.set(null);
    if (!casoId) return;
    this.casosService.getCasoById(casoId).subscribe({ next: (c) => this.caso.set(c), error: () => this.caso.set(null) });
  }

  volver(): void {
    if (this.enModal()) this.cerrar.emit();
    else this.router.navigate(['/citas']);
  }

  editarCita(): void {
    const c = this.cita();
    if (!c) return;
    if (this.enModal()) this.editar.emit(c.id);
    else this.router.navigate(['/citas/editar', c.id]);
  }

  eliminarCita(): void {
    const c = this.cita();
    if (!c) return;
    this.swal.confirmDelete('¿Cancelar cita?', 'Esta acción no se puede deshacer.')
      .then(confirmado => {
        if (confirmado) {
          this.citasService.deleteCita(c.id).subscribe({
            next: () => { this.swal.toast('Cita cancelada exitosamente'); if (this.enModal()) this.guardado.emit(); else this.router.navigate(['/citas']); },
            error: () => this.swal.error('Error', 'No se pudo cancelar la cita')
          });
        }
      });
  }

  confirmarCita(): void {
    const c = this.cita();
    if (!c) return;
    this.citasService.confirmarCita(c.id).subscribe({
      next: (actualizada) => { this.cita.set(actualizada); this.swal.toast('Cita confirmada exitosamente'); },
      error: () => this.swal.error('Error', 'No se pudo confirmar la cita')
    });
  }

  cancelarCita(): void {
    const c = this.cita();
    if (!c) return;
    this.swal.confirm('¿Cancelar cita?', '¿Está seguro de cancelar esta cita?')
      .then(confirmado => {
        if (confirmado) {
          this.citasService.cancelarCita(c.id).subscribe({
            next: (actualizada) => { this.cita.set(actualizada); this.swal.toast('Cita cancelada'); },
            error: () => this.swal.error('Error', 'No se pudo cancelar la cita')
          });
        }
      });
  }

  completarCita(): void {
    const c = this.cita();
    if (!c) return;
    this.swal.confirm('¿Marcar como completada?', 'La cita se marcará como finalizada.')
      .then(confirmado => {
        if (confirmado) {
          this.citasService.completarCita(c.id).subscribe({
            next: (actualizada) => { this.cita.set(actualizada); this.swal.toast('Cita completada'); },
            error: () => this.swal.error('Error', 'No se pudo completar la cita')
          });
        }
      });
  }

  getEstadoClass(estado: string): string { return ESTADO_CLASES[estado] ?? ''; }
  getEstadoTexto(estado: string): string { return ESTADO_TEXTOS[estado] ?? estado; }
  getTipoClass(tipo: string): string { return TIPO_CLASES[tipo] ?? ''; }
  getTipoTexto(tipo: string): string { return TIPO_TEXTOS[tipo] ?? tipo; }

  formatearFecha(fecha: Date | string): string {
    return parsearFecha(fecha).toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  }

  formatearHora(hora: string): string { return hora; }
}
