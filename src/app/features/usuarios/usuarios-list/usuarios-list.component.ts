import { Component, OnInit, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { UsuariosService, Usuario } from '../../../core/services/usuarios.service';
import { SwalService } from '../../../core/services/swal.service';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { EnlaceAccesoComponent } from '../enlace-acceso/enlace-acceso.component';
import { LucideAngularModule } from 'lucide-angular';

interface UsuarioStats {
  total: number;
  administradores: number;
  activos: number;
}

const ROL_TEXTOS: Record<string, string> = {
  admin: 'Administrador',
  abogado: 'Abogado'
};

const ROL_ICONS: Record<string, string> = {
  admin: 'shield',
  abogado: 'scale'
};

@Component({
  standalone: true,
  selector: 'app-usuarios-list',
  imports: [CommonModule, RouterModule, FormsModule, LucideAngularModule, ModalComponent, EnlaceAccesoComponent],
  templateUrl: './usuarios-list.component.html',
  styleUrls: ['./usuarios-list.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UsuariosListComponent implements OnInit {
  private usuariosService = inject(UsuariosService);
  private router = inject(Router);
  private swal = inject(SwalService);

  readonly loading = signal(true);
  /** Cuenta para la que se pide un enlace de acceso. */
  readonly enlaceDe = signal<Usuario | null>(null);

  // Reactive data
  private readonly _usuarios = signal<Usuario[]>([]);

  // Filtros como propiedades planas (compatibles con ngModel)
  filtroRol = 'todos';
  filtroEstado = 'todos';
  filtroBusqueda = '';

  readonly stats = computed<UsuarioStats>(() => {
    const list = this._usuarios();
    return {
      total: list.length,
      administradores: list.filter(u => u.rol === 'admin').length,
      activos: list.filter(u => u.activo).length
    };
  });

  readonly usuariosFiltrados = computed(() => {
    const busqueda = this.filtroBusqueda.toLowerCase();
    return this._usuarios().filter(u => {
      const cumpleRol = this.filtroRol === 'todos' || u.rol === this.filtroRol;
      const cumpleEstado = this.filtroEstado === 'todos' ||
        (this.filtroEstado === 'activo' && u.activo) ||
        (this.filtroEstado === 'inactivo' && !u.activo);
      const cumpleBusqueda = !busqueda ||
        u.nombreCompleto.toLowerCase().includes(busqueda) ||
        u.email.toLowerCase().includes(busqueda);
      return cumpleRol && cumpleEstado && cumpleBusqueda;
    });
  });

  // Exponer para template
  get usuarios() { return this._usuarios(); }

  ngOnInit(): void { this.cargarUsuarios(); }

  cargarUsuarios(): void {
    this.loading.set(true);
    this.usuariosService.getUsuarios().subscribe({
      next: (data) => { this._usuarios.set(data); this.loading.set(false); },
      error: () => { this.loading.set(false); this.swal.error('Error de carga', 'Verifica la conexión con el servidor.'); }
    });
  }

  onFiltroChange(): void {
    // Signal computed re-evaluates automatically; just trigger change detection
    this._usuarios.update(list => [...list]);
  }

  nuevoUsuario(): void { this.router.navigate(['/usuarios/nuevo']); }
  verDetalle(id: string): void { this.router.navigate(['/usuarios', id]); }
  editarUsuario(id: string, event: Event): void { event.stopPropagation(); this.router.navigate(['/usuarios/editar', id]); }

  eliminarUsuario(usuario: Usuario, event: Event): void {
    event.stopPropagation();
    if (usuario.rol === 'admin') {
      this.swal.warning('Acción no permitida', 'No se puede eliminar un usuario Administrador.');
      return;
    }
    this.swal.confirmDelete('¿Eliminar usuario?', `Esta acción eliminará a "${usuario.nombreCompleto}" de forma permanente.`)
      .then(confirmado => {
        if (confirmado) {
          this.usuariosService.deleteUsuario(usuario.id).subscribe({
            next: () => { this.swal.toast('Usuario eliminado exitosamente'); this.cargarUsuarios(); },
            error: (e: HttpErrorResponse) => this.swal.error('No se pudo eliminar', e.error?.message ?? 'Inténtalo de nuevo.')
          });
        }
      });
  }

  cambiarEstado(usuario: Usuario, activar: boolean, event: Event): void {
    event.stopPropagation();
    if (usuario.rol === 'admin') {
      this.swal.warning('Acción no permitida', 'No se puede cambiar el estado de un Administrador.');
      return;
    }
    const accion = activar ? 'reactivar' : 'suspender';
    this.swal.confirm(
      `¿${accion.charAt(0).toUpperCase() + accion.slice(1)} la cuenta?`,
      activar ? `${usuario.nombreCompleto} podrá volver a entrar.` : `${usuario.nombreCompleto} pierde el acceso al momento. No se borra ninguno de sus datos.`,
      `Sí, ${accion}`
    ).then(confirmado => {
      if (confirmado) {
        this.usuariosService.cambiarEstadoUsuario(usuario.id, activar).subscribe({
          next: () => { this.swal.toast(activar ? 'Cuenta reactivada' : 'Cuenta suspendida'); this.cargarUsuarios(); },
          error: () => this.swal.error('Error', 'No se pudo cambiar el estado del usuario.')
        });
      }
    });
  }

  esAdmin(usuario: Usuario): boolean { return usuario.rol === 'admin'; }
  getRolTexto(rol: string): string { return ROL_TEXTOS[rol] ?? rol; }
  getRolIconName(rol: string): string { return ROL_ICONS[rol] ?? 'user'; }
  getEstadoClass(activo: boolean): string { return activo ? 'estado-activo' : 'estado-inactivo'; }
  getEstadoTexto(activo: boolean): string { return activo ? 'Activo' : 'Inactivo'; }

  formatearFecha(fecha: Date | string): string {
    return new Date(fecha).toLocaleDateString('es-ES', { year: 'numeric', month: 'short', day: 'numeric' });
  }
}
