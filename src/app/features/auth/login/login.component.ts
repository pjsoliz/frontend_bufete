import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { StorageService } from '../../../core/services/storage.service';
import { LucideAngularModule } from 'lucide-angular';
import { ModalComponent } from '../../../shared/modal/modal.component';

interface HttpErrorResponse {
  status: number;
  error?: { message?: string };
}

@Component({
  standalone: true,
  selector: 'app-login',
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, LucideAngularModule, ModalComponent],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private storage = inject(StorageService);
  private router = inject(Router);

  loginForm!: FormGroup;
  readonly loading = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');

  readonly showRecuperarModal = signal(false);
  readonly recuperarEmail = signal('');
  readonly recuperarLoading = signal(false);
  readonly recuperarError = signal('');
  readonly recuperarSuccess = signal('');

  ngOnInit(): void {
    this.initForm();
    this.checkAutoLogin();
  }

  private initForm(): void {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      remember: [false]
    });
  }

  private checkAutoLogin(): void {
    const savedEmail = this.storage.getItem('rememberedEmail');
    if (savedEmail) {
      this.loginForm.patchValue({ email: savedEmail, remember: true });
    }
  }

  togglePassword(): void { this.showPassword.update(v => !v); }

  abrirRecuperarModal(event: Event): void {
    event.preventDefault();
    this.showRecuperarModal.set(true);
    this.recuperarEmail.set('');
    this.recuperarError.set('');
    this.recuperarSuccess.set('');
  }

  cerrarRecuperarModal(): void {
    this.showRecuperarModal.set(false);
    this.recuperarEmail.set('');
    this.recuperarError.set('');
    this.recuperarSuccess.set('');
  }

  onRecuperarEmailChange(value: string): void { this.recuperarEmail.set(value); }

  enviarRecuperacion(): void {
    this.recuperarError.set('');
    this.recuperarSuccess.set('');
    const email = this.recuperarEmail();
    if (!email) { this.recuperarError.set('Debes ingresar un correo electrónico'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { this.recuperarError.set('Ingresa un correo válido'); return; }
    this.recuperarLoading.set(true);

    this.authService.recuperarContrasena(email).subscribe({
      next: () => {
        this.recuperarLoading.set(false);
        this.recuperarSuccess.set('¡Correo enviado! Revisa tu bandeja de entrada.');
        setTimeout(() => this.cerrarRecuperarModal(), 3000);
      },
      error: (error: HttpErrorResponse) => {
        this.recuperarLoading.set(false);
        this.recuperarError.set(error.error?.message ?? 'No se pudo enviar el correo. Verifica el email ingresado.');
      }
    });
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.markFormGroupTouched(this.loginForm);
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    const { email, password, remember } = this.loginForm.value;

    this.authService.login({ email, password }).subscribe({
      next: () => {
        this.successMessage.set('¡Inicio de sesión exitoso!');
        if (remember) {
          this.storage.setItem('rememberedEmail', email);
        } else {
          this.storage.removeItem('rememberedEmail');
        }
        setTimeout(() => { this.loading.set(false); this.router.navigate(['/dashboard']); }, 500);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.errorMessage.set(this.getErrorMessage(error));
        setTimeout(() => this.errorMessage.set(''), 5000);
      }
    });
  }

  private getErrorMessage(error: HttpErrorResponse): string {
    if (error.status === 401) return 'Credenciales incorrectas. Por favor, verifica tu email y contraseña.';
    if (error.status === 0) return 'No se pudo conectar con el servidor. Verifica tu conexión a internet.';
    return error.error?.message ?? 'Ocurrió un error inesperado. Por favor, intenta nuevamente.';
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach(key => {
      const control = formGroup.get(key);
      control?.markAsTouched();
      if (control instanceof FormGroup) this.markFormGroupTouched(control);
    });
  }
}
