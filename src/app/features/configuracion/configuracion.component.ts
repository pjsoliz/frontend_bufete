import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { SwalService } from '../../core/services/swal.service';
import { PreferenciasService, TemaInterfaz } from '../../core/services/preferencias.service';
import { DosPasosComponent } from './dos-pasos/dos-pasos.component';
import { LucideAngularModule } from 'lucide-angular';

interface PerfilForm { nombreCompleto: string; email: string; actual: string; }
interface SeguridadForm { passwordActual: string; passwordNuevo: string; passwordConfirmar: string; }
interface CurrentUser { id?: string; nombreCompleto?: string; email?: string; rol?: string; [key: string]: unknown; }
interface ErrorApi { status: number; error?: { codigo?: string; message?: string | string[] }; }

const MIN_CLAVE = 10;
export type PestanaConfig = 'perfil' | 'seguridad' | 'preferencias';

const FORM_SEGURIDAD_VACIO: SeguridadForm = { passwordActual: '', passwordNuevo: '', passwordConfirmar: '' };

@Component({
  standalone: true,
  selector: 'app-configuracion',
  imports: [FormsModule, LucideAngularModule, DosPasosComponent],
  templateUrl: './configuracion.component.html',
  styleUrls: ['./configuracion.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConfiguracionComponent implements OnInit {
  private authService = inject(AuthService);
  private swal = inject(SwalService);
  readonly preferencias = inject(PreferenciasService);

  readonly pestanas: { id: PestanaConfig; texto: string; icono: string }[] = [
    { id: 'perfil', texto: 'Perfil', icono: 'user' },
    { id: 'seguridad', texto: 'Seguridad', icono: 'lock' },
    { id: 'preferencias', texto: 'Preferencias', icono: 'sliders-horizontal' }
  ];
  readonly esAdmin = this.authService.isAdmin();
  readonly pestana = signal<PestanaConfig>('perfil');

  readonly currentUser = signal<CurrentUser | null>(null);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');

  readonly perfilForm = signal<PerfilForm>({ nombreCompleto: '', email: '', actual: '' });
  readonly seguridadForm = signal<SeguridadForm>({ ...FORM_SEGURIDAD_VACIO });

  ngOnInit(): void { this.cargarUsuarioActual(); }

  cargarUsuarioActual(): void {
    const user = this.authService.getUser() as CurrentUser | null;
    this.currentUser.set(user);
    if (user) {
      this.perfilForm.set({ nombreCompleto: user.nombreCompleto ?? '', email: user.email ?? '', actual: '' });
    }
  }

  elegirPestana(id: PestanaConfig): void {
    this.pestana.set(id);
    this.errorMessage.set('');
    this.successMessage.set('');
  }

  restablecerPerfil(): void {
    this.cargarUsuarioActual();
    this.errorMessage.set('');
    this.successMessage.set('');
  }

  /** Cambiar el correo exige la contraseña actual y cierra la sesión. */
  cambiaEmail(): boolean {
    const actual = (this.currentUser()?.email ?? '').trim().toLowerCase();
    return this.perfilForm().email.trim().toLowerCase() !== actual;
  }

  guardarPerfil(): void {
    const form = this.perfilForm();
    const cambiaEmail = this.cambiaEmail();
    if (cambiaEmail && !form.actual) {
      this.errorMessage.set('Para cambiar el correo escribe tu contraseña actual.');
      return;
    }
    if (!form.nombreCompleto || !form.email) {
      this.errorMessage.set('Todos los campos son obligatorios');
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    const datos = { nombreCompleto: form.nombreCompleto.trim(), email: form.email.trim(), ...(cambiaEmail ? { actual: form.actual } : {}) };
    this.authService.actualizarPerfil(datos).subscribe({
      next: () => {
        if (cambiaEmail) {
          this.swal.success('Correo actualizado', 'Inicia sesión de nuevo con tu nuevo correo.');
          this.authService.logout();
          return;
        }
        this.cargarUsuarioActual();
        this.successMessage.set('Perfil actualizado exitosamente');
        this.loading.set(false);
      },
      error: (e: ErrorApi) => {
        const codigo = e.error?.codigo;
        this.errorMessage.set(
          codigo === 'email_en_uso' ? 'Ese correo ya lo usa otra cuenta.'
          : codigo === 'contrasena_actual_incorrecta' ? 'La contraseña actual no es correcta.'
          : codigo === 'contrasena_requerida' ? 'Para cambiar el correo escribe tu contraseña actual.'
          : 'Error al actualizar el perfil. Intenta de nuevo.');
        this.loading.set(false);
      }
    });
  }

  guardarContrasena(): void {
    const form = this.seguridadForm();
    this.successMessage.set('');
    if (!form.passwordActual || !form.passwordNuevo || !form.passwordConfirmar) {
      this.errorMessage.set('Todos los campos son obligatorios');
      return;
    }
    if (form.passwordNuevo.length < MIN_CLAVE) {
      this.errorMessage.set('La nueva contraseña debe tener al menos 10 caracteres');
      return;
    }
    if (form.passwordNuevo !== form.passwordConfirmar) {
      this.errorMessage.set('Las contraseñas nuevas no coinciden');
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');

    this.authService.cambiarContrasena({ actual: form.passwordActual, nueva: form.passwordNuevo }).subscribe({
      next: () => {
        this.seguridadForm.set({ ...FORM_SEGURIDAD_VACIO });
        this.loading.set(false);
        this.swal.toast('Contraseña cambiada, inicia sesión de nuevo');
        this.authService.logout();
      },
      error: (e: ErrorApi) => {
        const codigo = e.error?.codigo;
        const detalle = e.error?.message;
        this.errorMessage.set(
          codigo === 'contrasena_actual_incorrecta' ? 'La contraseña actual no es correcta.'
          : codigo === 'contrasena_igual' ? 'La contraseña nueva debe ser distinta de la actual.'
          : e.status === 400 && detalle ? (Array.isArray(detalle) ? detalle.join(' ') : detalle)
          : e.status === 429 && typeof detalle === 'string' ? detalle
          : 'Error al cambiar la contraseña. Intenta de nuevo.');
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

  readonly minClave = MIN_CLAVE;

  elegirTema(tema: TemaInterfaz): void {
    this.preferencias.fijarTema(tema);
  }
}
