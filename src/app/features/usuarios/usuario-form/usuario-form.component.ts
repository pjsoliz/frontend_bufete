import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { UsuariosService } from '../../../core/services/usuarios.service';
import { SwalService } from '../../../core/services/swal.service';
import { AppIconsModule } from '../../../shared/icons';

interface HttpErrorResponse {
  status: number;
  error?: { message?: string | string[] };
}

@Component({
  standalone: true,
  selector: 'app-usuario-form',
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, AppIconsModule],
  templateUrl: './usuario-form.component.html',
  styleUrls: ['./usuario-form.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UsuarioFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private usuariosService = inject(UsuariosService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private swal = inject(SwalService);

  readonly loading = signal(false);
  readonly isEditMode = signal(false);
  readonly errorMessage = signal('');

  private usuarioId: string | null = null;

  readonly roles = [{ value: 'asistente_legal', label: 'Asistente Legal' }];

  usuarioForm: FormGroup = this.fb.group({
    nombreCompleto: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(255)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    rol: ['asistente_legal', Validators.required]
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode.set(true);
      this.usuarioId = id;
      this.usuarioForm.get('password')?.clearValidators();
      this.usuarioForm.get('password')?.updateValueAndValidity();
      this.cargarUsuario(id);
    }
  }

  cargarUsuario(id: string): void {
    this.loading.set(true);
    this.usuariosService.getUsuarioById(id).subscribe({
      next: (usuario) => {
        if (usuario) {
          this.usuarioForm.patchValue({ nombreCompleto: usuario.nombreCompleto, email: usuario.email, rol: usuario.rol });
        }
        this.loading.set(false);
      },
      error: () => { this.errorMessage.set('Error al cargar el usuario'); this.loading.set(false); }
    });
  }

  onSubmit(): void {
    if (this.usuarioForm.valid) {
      this.loading.set(true);
      this.errorMessage.set('');
      const usuarioData = { ...this.usuarioForm.value };
      if (this.isEditMode() && !usuarioData.password) delete usuarioData.password;

      if (this.isEditMode() && this.usuarioId) {
        this.usuariosService.updateUsuario(this.usuarioId, usuarioData).subscribe({
          next: () => { this.loading.set(false); this.swal.toast('Usuario actualizado exitosamente'); this.router.navigate(['/usuarios']); },
          error: (e: HttpErrorResponse) => { this.errorMessage.set(this.getErrorMessage(e)); this.loading.set(false); }
        });
      } else {
        this.usuariosService.createUsuario(usuarioData).subscribe({
          next: () => { this.loading.set(false); this.swal.toast('Usuario creado exitosamente'); this.router.navigate(['/usuarios']); },
          error: (e: HttpErrorResponse) => { this.errorMessage.set(this.getErrorMessage(e)); this.loading.set(false); }
        });
      }
    } else {
      this.errorMessage.set('Por favor complete todos los campos requeridos correctamente');
      Object.keys(this.usuarioForm.controls).forEach(key => this.usuarioForm.get(key)?.markAsTouched());
    }
  }

  cancelar(): void {
    if (this.usuarioForm.dirty) {
      this.swal.confirm('¿Cancelar cambios?', 'Se perderán los cambios no guardados.')
        .then(c => { if (c) this.router.navigate(['/usuarios']); });
    } else {
      this.router.navigate(['/usuarios']);
    }
  }

  getFieldErrorMessage(fieldName: string): string {
    const control = this.usuarioForm.get(fieldName);
    if (control?.hasError('required')) return 'Este campo es requerido';
    if (control?.hasError('minlength')) return `Mínimo ${control.errors?.['minlength'].requiredLength} caracteres`;
    if (control?.hasError('maxlength')) return `Máximo ${control.errors?.['maxlength'].requiredLength} caracteres`;
    if (control?.hasError('email')) return 'Email inválido';
    return '';
  }

  private getErrorMessage(error: HttpErrorResponse): string {
    if (error.status === 400) {
      if (error.error?.message) {
        return Array.isArray(error.error.message) ? error.error.message.join(', ') : error.error.message;
      }
      return 'Datos inválidos. Verifica los campos del formulario.';
    }
    if (error.status === 409) return 'El email ya está registrado.';
    if (error.status === 0) return 'No se pudo conectar con el servidor.';
    return 'Error al guardar el usuario. Intenta de nuevo.';
  }
}
