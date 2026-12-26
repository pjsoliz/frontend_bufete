import { Component, DestroyRef, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, debounce, switchMap, timer } from 'rxjs';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { EstadoFicha, tituloFicha, tamanoFicha } from '../../../shared/modal/estado-ficha';
import { ClienteDetalleComponent } from '../cliente-detalle/cliente-detalle.component';
import { ClienteFormComponent } from '../cliente-form/cliente-form.component';
import { FormsModule } from '@angular/forms';
import { ClientesService, Cliente } from '../../../core/services/clientes.service';
import { ArchivoService } from '../../../core/services/archivo.service';
import { POR_PAGINA } from '../../../core/models/listado.model';
import { PaginadorComponent } from '../../../shared/paginador/paginador.component';
import { SwalService } from '../../../core/services/swal.service';
import { LucideAngularModule } from 'lucide-angular';
import { FiltroEstadoCliente } from '../../../core/models/cliente.model';
import { fechaRelativa } from '../../../core/utils/fechas';

@Component({
  standalone: true,
  selector: 'app-clientes-list',
  imports: [CommonModule, RouterModule, FormsModule, LucideAngularModule, ModalComponent, ClienteDetalleComponent, ClienteFormComponent, PaginadorComponent],
  templateUrl: './clientes-list.component.html',
  styleUrls: ['./clientes-list.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ClientesListComponent {
  private clientesService = inject(ClientesService);
  private router = inject(Router);
  readonly ficha = signal<EstadoFicha | null>(null);
  readonly tituloModal = computed(() => tituloFicha(this.ficha(), 'cliente', 'el'));
  readonly tamanoModal = computed(() => tamanoFicha(this.ficha()));
  private swal = inject(SwalService);
  private archivo = inject(ArchivoService);
  private destroyRef = inject(DestroyRef);

  readonly clientes = signal<Cliente[]>([]);
  readonly loading = signal(true);
  readonly filtroBusqueda = signal('');
  readonly filtroEstado = signal<FiltroEstadoCliente>('todos');
  readonly estados: ReadonlyArray<{ valor: FiltroEstadoCliente; etiqueta: string }> = [
    { valor: 'todos', etiqueta: 'Todos' },
    { valor: 'activos', etiqueta: 'Activos' },
    { valor: 'inactivos', etiqueta: 'Inactivos' },
    { valor: 'archivados', etiqueta: 'Archivados' }
  ];

  readonly pagina = signal(1);
  readonly total = signal(0);
  readonly porPagina = POR_PAGINA;
  private readonly version = signal(0);

  constructor() {
    // El servidor busca, filtra, ordena (activos primero) y pagina. Al teclear se espera un momento.
    toObservable(computed(() => ({ pagina: this.pagina(), estado: this.filtroEstado(), busqueda: this.filtroBusqueda(), v: this.version() }))).pipe(
      debounce((f) => timer(f.busqueda ? 250 : 0)),
      switchMap((f) => this.clientesService.getPagina(f).pipe(catchError(() => {
        this.loading.set(false);
        this.swal.error('Error de carga', 'Verifica la conexión con el servidor.');
        return EMPTY;
      }))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(({ filas, total }) => {
      this.clientes.set(filas);
      this.total.set(total);
      this.loading.set(false);
      if (filas.length === 0 && this.pagina() > 1) this.pagina.update((p) => p - 1);
    });
  }

  cargarClientes(): void { this.version.update((v) => v + 1); }
  onFiltroBusquedaChange(valor: string): void { this.filtroBusqueda.set(valor); this.pagina.set(1); }
  onFiltroEstadoChange(valor: FiltroEstadoCliente): void { this.filtroEstado.set(valor); this.pagina.set(1); }

  esActivo(c: Cliente): boolean {
    return c.activo ?? (this.filtroEstado() === 'activos' || (c.casosActivos ?? 0) > 0);
  }

  actividad(c: Cliente): string {
    return fechaRelativa(c.ultimaActividad);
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

  async archivar(cliente: Cliente): Promise<void> {
    const hecho = cliente.archivadoEn ? await this.archivo.restaurarCliente(cliente) : await this.archivo.archivarCliente(cliente);
    if (hecho) this.cargarClientes();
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
