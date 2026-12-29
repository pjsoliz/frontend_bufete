import { Component, DestroyRef, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, catchError } from 'rxjs';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { CodigoComponent } from '../codigo/codigo.component';
import { StorageService } from '../../../core/services/storage.service';
import { LucideAngularModule } from 'lucide-angular';

interface HttpErrorResponse {
  status: number;
  error?: { message?: string };
}

@Component({
  standalone: true,
  selector: 'app-login',
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, LucideAngularModule, CodigoComponent],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private storage = inject(StorageService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  loginForm!: FormGroup;
  readonly loading = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  /** Con valor, la contraseña ya se comprobó y falta el código de dos pasos. */
  readonly desafio = signal('');
  readonly recuperarPorCorreo = signal(false);

  ngOnInit(): void {
    this.initForm();
    this.checkAutoLogin();
    this.authService.opciones().pipe(catchError(() => EMPTY), takeUntilDestroyed(this.destroyRef)).subscribe(o => this.recuperarPorCorreo.set(o.recuperarPorCorreo));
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

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.markFormGroupTouched(this.loginForm);
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    const { email, password } = this.loginForm.value;

    this.authService.login({ email, password }).subscribe({
      next: (r) => {
        if ('requiereCodigo' in r) { this.loading.set(false); this.desafio.set(r.desafio); return; }
        this.entrar();
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.errorMessage.set(this.getErrorMessage(error));
        setTimeout(() => this.errorMessage.set(''), 5000);
      }
    });
  }

  entrar(): void {
    const { email, remember } = this.loginForm.value;
    this.successMessage.set('¡Inicio de sesión exitoso!');
    if (remember) {
      this.storage.setItem('rememberedEmail', email);
    } else {
      this.storage.removeItem('rememberedEmail');
    }
    setTimeout(() => { this.loading.set(false); this.router.navigate(['/analiticas']); }, 500);
  }

  volverAContrasena(motivo: string): void {
    this.desafio.set('');
    this.loginForm.patchValue({ password: '' });
    this.errorMessage.set(motivo);
  }

  private getErrorMessage(error: HttpErrorResponse): string {
    if (error.status === 429) return error.error?.message ?? 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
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
