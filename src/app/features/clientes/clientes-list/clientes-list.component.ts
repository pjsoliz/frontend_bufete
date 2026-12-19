import { Component, OnInit, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { EstadoFicha, tituloFicha, tamanoFicha } from '../../../shared/modal/estado-ficha';
import { ClienteDetalleComponent } from '../cliente-detalle/cliente-detalle.component';
import { ClienteFormComponent } from '../cliente-form/cliente-form.component';
import { FormsModule } from '@angular/forms';
import { ClientesService, Cliente } from '../../../core/services/clientes.service';
import { AuthService } from '../../../core/services/auth.service';
import { SwalService } from '../../../core/services/swal.service';
import { LucideAngularModule } from 'lucide-angular';
import { FiltroEstadoCliente } from '../../../core/models/cliente.model';
import { fechaRelativa } from '../../../core/utils/fechas';

type Plataforma = 'whatsapp' | 'telegram' | 'panel_web';

interface ClienteStats {
  total: number;
  whatsapp: number;
  telegram: number;
  panel_web: number;
}

const PLATAFORMA_TEXTOS: Record<string, string> = {
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  panel_web: 'Panel Web'
};

const PLATAFORMA_CLASES: Record<string, string> = {
  whatsapp: 'badge-whatsapp',
  telegram: 'badge-telegram',
  panel_web: 'badge-panel'
};

@Component({
  standalone: true,
  selector: 'app-clientes-list',
  imports: [CommonModule, RouterModule, FormsModule, LucideAngularModule, ModalComponent, ClienteDetalleComponent, ClienteFormComponent],
  templateUrl: './clientes-list.component.html',
  styleUrls: ['./clientes-list.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ClientesListComponent implements OnInit {
  private clientesService = inject(ClientesService);
  private router = inject(Router);
  readonly ficha = signal<EstadoFicha | null>(null);
  readonly tituloModal = computed(() => tituloFicha(this.ficha(), 'cliente', 'el'));
  readonly tamanoModal = computed(() => tamanoFicha(this.ficha()));
  private swal = inject(SwalService);
  private carga: Subscription | null = null;
  readonly esAdmin = inject(AuthService).isAdmin();

  readonly clientes = signal<Cliente[]>([]);
  readonly loading = signal(true);
  readonly filtroBusqueda = signal('');
  readonly filtroPlatforma = signal('todos');
  readonly filtroEstado = signal<FiltroEstadoCliente>('todos');
  readonly estados: ReadonlyArray<{ valor: FiltroEstadoCliente; etiqueta: string }> = [
    { valor: 'todos', etiqueta: 'Todos' },
    { valor: 'activos', etiqueta: 'Activos' },
    { valor: 'inactivos', etiqueta: 'Inactivos' }
  ];

  readonly stats = computed<ClienteStats>(() => {
    const list = this.clientes();
    return {
      total: list.length,
      whatsapp: list.filter(c => c.plataforma === 'whatsapp').length,
      telegram: list.filter(c => c.plataforma === 'telegram').length,
      panel_web: list.filter(c => c.plataforma === 'panel_web').length
    };
  });

  readonly clientesFiltrados = computed(() => {
    const busqueda = this.filtroBusqueda().toLowerCase().trim();
    const plataforma = this.filtroPlatforma();
    return this.clientes().filter(c => {
      const cumplePlataforma = plataforma === 'todos' || c.plataforma === plataforma;
      const cumpleBusqueda = !busqueda ||
        c.nombreCompleto.toLowerCase().includes(busqueda) ||
        (c.telefono?.includes(busqueda) ?? false) ||
        (c.email?.toLowerCase().includes(busqueda) ?? false) ||
        (c.ci?.toLowerCase().includes(busqueda) ?? false);
      return cumplePlataforma && cumpleBusqueda;
    });  // El orden lo da el servidor: activos primero y, dentro de cada grupo, la actividad más reciente.
  });

  ngOnInit(): void {
    this.cargarClientes();
  }

  cargarClientes(): void {
    this.loading.set(true);
    this.carga?.unsubscribe();
    this.carga = this.clientesService.getClientes(this.filtroEstado()).subscribe({
      next: (data) => {
        this.clientes.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.swal.error('Error de carga', 'Verifica la conexión con el servidor.');
      }
    });
  }

  onFiltroBusquedaChange(value: string): void {
    this.filtroBusqueda.set(value);
  }

  /** El filtro Activos/Inactivos lo resuelve el servidor, así que se vuelve a pedir la lista. */
  onFiltroEstadoChange(valor: FiltroEstadoCliente): void {
    if (valor === this.filtroEstado()) return;
    this.filtroEstado.set(valor);
    this.cargarClientes();
  }

  esActivo(c: Cliente): boolean {
    return c.activo ?? (this.filtroEstado() === 'activos' || (c.casosActivos ?? 0) > 0);
  }

  actividad(c: Cliente): string {
    return fechaRelativa(c.ultimaActividad);
  }

  onFiltroPlatformaChange(value: string): void {
    this.filtroPlatforma.set(value);
  }

  nuevoCliente(): void {
    this.ficha.set({ modo: 'nuevo' });
  }

  cerrarFicha(): void {
    this.ficha.set(null);
  }

  /** Tras guardar o eliminar desde el modal: se cierra y se recarga la lista. */
  alCambiar(): void {
    this.ficha.set(null);
    this.cargarClientes();
  }

  verDetalle(id: string): void {
    this.ficha.set({ modo: 'ver', id });
  }

  editarCliente(id: string, event: Event): void {
    event.stopPropagation();
    this.ficha.set({ modo: 'editar', id });
  }

  eliminarCliente(id: string, event: Event): void {
    event.stopPropagation();
    const cliente = this.clientes().find(c => c.id === id);
    this.swal.confirmDelete(
      '¿Eliminar cliente?',
      `Se eliminará a "${cliente?.nombreCompleto}" permanentemente.`
    ).then(confirmado => {
      if (confirmado) {
        this.clientesService.deleteCliente(id).subscribe({
          next: () => {
            this.swal.toast('Cliente eliminado exitosamente');
            this.cargarClientes();
          },
          error: () => {
            this.swal.error('Error', 'No se pudo eliminar. Puede que tenga citas asociadas.');
          }
        });
      }
    });
  }

  getPlataformaTexto(plataforma?: string): string {
    return PLATAFORMA_TEXTOS[plataforma ?? ''] ?? 'Desconocido';
  }

  getPlataformaClass(plataforma?: string): string {
    return PLATAFORMA_CLASES[plataforma ?? ''] ?? 'badge-default';
  }

  formatearFecha(fecha?: Date): string {
    if (!fecha) return '-';
    return new Date(fecha).toLocaleDateString('es-ES', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  }

  formatearTelefono(telefono: string | null | undefined): string {
    if (!telefono) return 'Sin teléfono';
    return telefono.length === 8 ? `${telefono.slice(0, 4)}-${telefono.slice(4)}` : telefono;
  }
}
