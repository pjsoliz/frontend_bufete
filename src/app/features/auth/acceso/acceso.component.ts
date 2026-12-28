import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../core/services/auth.service';

/** Pantalla del enlace de acceso: el dueño de la cuenta crea su contraseña. El token llega tras «#» en la dirección. */
@Component({
  standalone: true,
  selector: 'app-acceso',
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule],
  templateUrl: './acceso.component.html',
  styleUrls: ['../login/login.component.css', './acceso.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AccesoComponent {
  private readonly auth = inject(AuthService);
  private readonly token = inject(ActivatedRoute).snapshot.fragment ?? '';

  readonly estado = signal<'formulario' | 'enviando' | 'listo' | 'invalido'>(this.token ? 'formulario' : 'invalido');
  readonly error = signal('');
  readonly visible = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group({
    nueva: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(200)]],
    repetida: ['', Validators.required]
  });

  enviar(): void {
    const { nueva, repetida } = this.form.getRawValue();
    if (this.form.controls.nueva.invalid) { this.error.set('La contraseña debe tener al menos 10 caracteres.'); return; }
    if (nueva !== repetida) { this.error.set('Las dos contraseñas no coinciden.'); return; }
    this.error.set('');
    this.estado.set('enviando');
    this.auth.definirContrasena({ token: this.token, nueva }).subscribe({
      next: () => this.estado.set('listo'),
      error: (e: HttpErrorResponse) => {
        if (e.error?.codigo === 'enlace_invalido') { this.estado.set('invalido'); return; }
        this.estado.set('formulario');
        this.error.set(e.status === 0 ? 'No se pudo conectar con el servidor.' : e.status === 429 ? 'Demasiados intentos. Espera un minuto.' : 'No se pudo guardar la contraseña. Inténtalo de nuevo.');
      }
    });
  }
}
