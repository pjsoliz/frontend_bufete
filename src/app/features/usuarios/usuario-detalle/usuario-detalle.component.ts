import { Component, OnInit, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { UsuariosService, Usuario } from '../../../core/services/usuarios.service';
import { SwalService } from '../../../core/services/swal.service';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { EnlaceAccesoComponent } from '../enlace-acceso/enlace-acceso.component';
import { LucideAngularModule } from 'lucide-angular';

const ROL_TEXTOS: Record<string, string> = {
  admin: 'Administrador',
  abogado: 'Abogado'
};
const ROL_CLASES: Record<string, string> = { admin: 'rol-admin', abogado: 'rol-abogado' };
const ROL_ICONS: Record<string, string> = { admin: 'shield', abogado: 'scale' };

@Component({
  standalone: true,
  selector: 'app-usuario-detalle',
  imports: [CommonModule, RouterModule, LucideAngularModule, ModalComponent, EnlaceAccesoComponent],
  templateUrl: './usuario-detalle.component.html',
  styleUrls: ['./usuario-detalle.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UsuarioDetalleComponent implements OnInit {
  private route = inject(ActivatedRoute);
  readonly router = inject(Router);
  private usuariosService = inject(UsuariosService);
  private swal = inject(SwalService);

  readonly usuario = signal<Usuario | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly pidiendoEnlace = signal(false);

  readonly esAdmin = computed(() => this.usuario()?.rol === 'admin');

  readonly diasDesdeAcceso = computed(() => {
    const ult = this.usuario()?.ultimoAcceso;
    if (!ult) return null;
    return Math.floor((Date.now() - new Date(ult).getTime()) / 86_400_000);
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) this.cargarUsuario(id);
  }

  cargarUsuario(id: string): void {
    this.loading.set(true);
    this.usuariosService.getUsuarioById(id).subscribe({
      next: (usuario) => {
        this.usuario.set(usuario ?? null);
        if (!usuario) this.errorMessage.set('Usuario no encontrado');
        this.loading.set(false);
      },
      error: () => { this.errorMessage.set('Error al cargar el usuario'); this.loading.set(false); }
    });
  }

  volver(): void { this.router.navigate(['/usuarios']); }

  editarUsuario(): void {
    const u = this.usuario();
    if (u) this.router.navigate(['/usuarios/editar', u.id]);
  }

  eliminarUsuario(): void {
    const u = this.usuario();
    if (!u) return;
    if (this.esAdmin()) { this.swal.warning('Acción no permitida', 'No se puede eliminar un usuario Administrador.'); return; }
    this.swal.confirmDelete('¿Eliminar usuario?', `Esta acción eliminará a "${u.nombreCompleto}" de forma permanente.`)
      .then(confirmado => {
        if (confirmado) {
          this.usuariosService.deleteUsuario(u.id).subscribe({
            next: () => { this.swal.toast('Usuario eliminado exitosamente'); this.router.navigate(['/usuarios']); },
            error: (e: HttpErrorResponse) => this.swal.error('No se pudo eliminar', e.error?.message ?? 'Inténtalo de nuevo.')
          });
        }
      });
  }

  cambiarEstado(): void {
    const u = this.usuario();
    if (!u) return;
    if (this.esAdmin()) { this.swal.warning('Acción no permitida', 'No se puede cambiar el estado de un Administrador.'); return; }
    const nuevoEstado = !u.activo;
    const accion = nuevoEstado ? 'reactivar' : 'suspender';
    this.swal.confirm(
      `¿${accion.charAt(0).toUpperCase() + accion.slice(1)} la cuenta?`,
      nuevoEstado ? `${u.nombreCompleto} podrá volver a entrar.` : `${u.nombreCompleto} pierde el acceso al momento. No se borra ninguno de sus datos.`,
      `Sí, ${accion}`
    ).then(confirmado => {
      if (confirmado) {
        this.usuariosService.cambiarEstadoUsuario(u.id, nuevoEstado).subscribe({
          next: (actualizado) => { this.usuario.set(actualizado); this.swal.toast(nuevoEstado ? 'Cuenta reactivada' : 'Cuenta suspendida'); },
          error: () => this.swal.error('Error', 'No se pudo cambiar el estado del usuario.')
        });
      }
    });
  }

  getRolClass(rol: string): string { return ROL_CLASES[rol] ?? ''; }
  getRolTexto(rol: string): string { return ROL_TEXTOS[rol] ?? rol; }
  getRolIconName(rol: string): string { return ROL_ICONS[rol] ?? 'user'; }
  getEstadoClass(activo: boolean): string { return activo ? 'estado-activo' : 'estado-inactivo'; }
  getEstadoTexto(activo: boolean): string { return activo ? 'Activo' : 'Inactivo'; }

  formatearFecha(fecha: Date | string): string {
    return new Date(fecha).toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  }

  formatearFechaCorta(fecha: Date | string): string {
    return new Date(fecha).toLocaleDateString('es-ES', { year: 'numeric', month: 'short', day: 'numeric' });
  }
}
