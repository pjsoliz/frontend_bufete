import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { StorageService } from '../../core/services/storage.service';
import { UsuariosService } from '../../core/services/usuarios.service';
import { LucideAngularModule } from 'lucide-angular';

interface PerfilForm { nombreCompleto: string; email: string; }
interface SeguridadForm { passwordActual: string; passwordNuevo: string; passwordConfirmar: string; }
interface CurrentUser { id?: string; nombreCompleto?: string; email?: string; rol?: string; [key: string]: unknown; }

@Component({
  standalone: true,
  selector: 'app-configuracion',
  imports: [CommonModule, FormsModule, RouterModule, LucideAngularModule],
  templateUrl: './configuracion.component.html',
  styleUrls: ['./configuracion.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConfiguracionComponent implements OnInit {
  private authService = inject(AuthService);
  private storage = inject(StorageService);
  private usuariosService = inject(UsuariosService);

  readonly currentUser = signal<CurrentUser | null>(null);
  readonly mostrarModalPerfil = signal(false);
  readonly mostrarModalSeguridad = signal(false);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');

  readonly perfilForm = signal<PerfilForm>({ nombreCompleto: '', email: '' });
  readonly seguridadForm = signal<SeguridadForm>({ passwordActual: '', passwordNuevo: '', passwordConfirmar: '' });

  ngOnInit(): void { this.cargarUsuarioActual(); }

  cargarUsuarioActual(): void {
    const user = this.authService.getUser() as CurrentUser | null;
    this.currentUser.set(user);
    if (user) {
      this.perfilForm.set({ nombreCompleto: user.nombreCompleto ?? '', email: user.email ?? '' });
    }
  }

  editarPerfil(): void {
    this.mostrarModalPerfil.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
  }

  cerrarModalPerfil(): void {
    this.mostrarModalPerfil.set(false);
    this.cargarUsuarioActual();
  }

  guardarPerfil(): void {
    const form = this.perfilForm();
    if (!form.nombreCompleto || !form.email) {
      this.errorMessage.set('Todos los campos son obligatorios');
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');
    const userId = this.authService.getUserId();

    this.usuariosService.updateUsuario(userId!, {
      nombreCompleto: form.nombreCompleto,
      email: form.email
    }).subscribe({
      next: (response) => {
        const updatedUser = { ...this.currentUser(), ...(response as object) };
        this.storage.setJson('user', updatedUser);
        this.currentUser.set(updatedUser as CurrentUser);
        this.successMessage.set('Perfil actualizado exitosamente');
        this.loading.set(false);
        setTimeout(() => this.cerrarModalPerfil(), 1500);
      },
      error: () => {
        this.errorMessage.set('Error al actualizar el perfil. Intenta de nuevo.');
        this.loading.set(false);
      }
    });
  }

  cambiarContrasena(): void {
    this.mostrarModalSeguridad.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
    this.seguridadForm.set({ passwordActual: '', passwordNuevo: '', passwordConfirmar: '' });
  }

  cerrarModalSeguridad(): void {
    this.mostrarModalSeguridad.set(false);
    this.seguridadForm.set({ passwordActual: '', passwordNuevo: '', passwordConfirmar: '' });
  }

  guardarContrasena(): void {
    const form = this.seguridadForm();
    if (!form.passwordActual || !form.passwordNuevo || !form.passwordConfirmar) {
      this.errorMessage.set('Todos los campos son obligatorios');
      return;
    }
    if (form.passwordNuevo.length < 6) {
      this.errorMessage.set('La nueva contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (form.passwordNuevo !== form.passwordConfirmar) {
      this.errorMessage.set('Las contraseñas nuevas no coinciden');
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');
    const userId = this.authService.getUserId();

    this.usuariosService.updateUsuario(userId!, { password: form.passwordNuevo }).subscribe({
      next: () => {
        this.successMessage.set('Contraseña actualizada exitosamente');
        this.loading.set(false);
        setTimeout(() => this.cerrarModalSeguridad(), 1500);
      },
      error: () => {
        this.errorMessage.set('Error al cambiar la contraseña. Verifica que la contraseña actual sea correcta.');
        this.loading.set(false);
      }
    });
  }

  onPerfilFieldChange(field: keyof PerfilForm, value: string): void {
    this.perfilForm.update(f => ({ ...f, [field]: value }));
  }

  onSeguridadFieldChange(field: keyof SeguridadForm, value: string): void {
    this.seguridadForm.update(f => ({ ...f, [field]: value }));
  }
}
