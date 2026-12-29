import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../core/services/auth.service';

/** Pide por correo un enlace para crear otra contraseña. No dice si el correo tiene cuenta. */
@Component({
  standalone: true,
  selector: 'app-recuperar',
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule],
  templateUrl: './recuperar.component.html',
  styleUrls: ['../login/login.component.css', '../acceso/acceso.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RecuperarComponent {
  private readonly auth = inject(AuthService);

  readonly estado = signal<'formulario' | 'enviando' | 'listo'>('formulario');
  readonly error = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({ email: ['', [Validators.required, Validators.email]] });

  enviar(): void {
    if (this.estado() === 'enviando') return;
    if (this.form.invalid) { this.error.set('Escribe un correo válido.'); return; }
    this.error.set('');
    this.estado.set('enviando');
    this.auth.recuperar(this.form.getRawValue().email.trim()).subscribe({
      next: () => this.estado.set('listo'),
      error: (e: HttpErrorResponse) => {
        this.estado.set('formulario');
        this.error.set(e.status === 0 ? 'No se pudo conectar con el servidor.' : e.status === 429 ? 'Demasiados intentos. Espera un minuto.'
          : e.status === 503 ? 'La recuperación por correo no está disponible. Pide un enlace al administrador.' : 'No se pudo enviar. Inténtalo de nuevo.');
      }
    });
  }
}
