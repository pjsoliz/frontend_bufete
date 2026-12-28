import { Component, OnInit, inject, signal, ChangeDetectionStrategy, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { Observable, of } from 'rxjs';
import { AbogadosService, Abogado } from '../../../core/services/abogados.service';
import { UsuariosService } from '../../../core/services/usuarios.service';
import { SwalService } from '../../../core/services/swal.service';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { EnlaceAccesoComponent } from '../enlace-acceso/enlace-acceso.component';
import { LucideAngularModule } from 'lucide-angular';

interface HttpErrorResponse {
  status: number;
  error?: { message?: string | string[] };
}

@Component({
  standalone: true,
  selector: 'app-usuario-form',
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, LucideAngularModule, ModalComponent, EnlaceAccesoComponent],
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
  private destroyRef = inject(DestroyRef);
  private abogadosService = inject(AbogadosService);

  /** Fichas de abogado que todavía no tienen cuenta. */
  readonly perfiles = signal<Abogado[]>([]);
  /** Ficha de esta cuenta: una vez vinculada no se cambia, porque arrastra sus expedientes. */
  readonly perfilActual = signal<Abogado | null>(null);
  /** Cuenta recién creada: se muestra su enlace de acceso antes de volver a la lista. */
  readonly creada = signal<{ id: string; nombre: string } | null>(null);

  readonly loading = signal(false);
  readonly isEditMode = signal(false);
  readonly errorMessage = signal('');

  private usuarioId: string | null = null;

  readonly roles = [{ value: 'abogado', label: 'Abogado' }];

  usuarioForm: FormGroup = this.fb.group({
    nombreCompleto: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(255)]],
    email: ['', [Validators.required, Validators.email]],
    rol: ['abogado', Validators.required],
    perfilAbogado: ['nuevo']
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode.set(true);
      this.usuarioId = id;
      this.usuarioForm.patchValue({ perfilAbogado: '' });
      this.cargarUsuario(id);
    }
    this.usuarioForm.get('email')?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => { if (!this.isEditMode()) this.preseleccionarPorEmail(); });
    this.cargarPerfiles();
  }

  /** Si ya hay una ficha sin cuenta con ese correo, se propone vincularla en vez de crear otra. */
  private preseleccionarPorEmail(): void {
    const control = this.usuarioForm.get('perfilAbogado');
    if (!control || control.dirty || this.isEditMode()) return;
    const email = String(this.usuarioForm.value.email ?? '').trim().toLowerCase();
    const ficha = email ? this.perfiles().find(p => p.email?.toLowerCase() === email) : undefined;
    control.setValue(ficha?.id ?? 'nuevo');
  }

  private cargarPerfiles(): void {
    this.abogadosService.getAbogados().subscribe({
      next: (abogados) => {
        this.perfiles.set(abogados.filter(a => !a.usuarioId));
        this.perfilActual.set((this.usuarioId && abogados.find(a => a.usuarioId === this.usuarioId)) || null);
        this.preseleccionarPorEmail();
      },
      error: () => this.errorMessage.set('No se pudo cargar la lista de abogados')
    });
  }

  private vincularPerfil(usuarioId: string, perfil: string): Observable<unknown> {
    if (this.usuarioForm.value.rol !== 'abogado' || this.perfilActual() || !perfil) return of(null);
    if (perfil !== 'nuevo') return this.abogadosService.updateAbogado(perfil, { usuarioId });
    const { nombreCompleto, email } = this.usuarioForm.value;
    return this.abogadosService.createAbogado({ nombre: nombreCompleto, email, usuarioId });
  }

  private guardado(usuarioId: string, perfil: string, mensaje: string): void {
    this.vincularPerfil(usuarioId, perfil).subscribe({
      next: () => {
        this.loading.set(false);
        this.swal.toast(mensaje);
        if (this.isEditMode()) this.volver();
        else this.creada.set({ id: usuarioId, nombre: this.usuarioForm.value.nombreCompleto });
      },
      error: () => {
        this.loading.set(false);
        this.cargarPerfiles();
        this.swal.warning('Usuario guardado sin perfil', 'No se pudo vincular el perfil de abogado. Inténtelo desde la edición del usuario.');
        this.router.navigate(['/usuarios/editar', usuarioId]);
      }
    });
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
      const { perfilAbogado, ...usuarioData } = this.usuarioForm.value;

      if (this.isEditMode() && this.usuarioId) {
        this.usuariosService.updateUsuario(this.usuarioId, usuarioData).subscribe({
          next: (usuario) => this.guardado(usuario.id, perfilAbogado, 'Usuario actualizado exitosamente'),
          error: (e: HttpErrorResponse) => { this.errorMessage.set(this.getErrorMessage(e)); this.loading.set(false); }
        });
      } else {
        this.usuariosService.createUsuario(usuarioData).subscribe({
          next: (usuario) => this.guardado(usuario.id, perfilAbogado, 'Usuario creado exitosamente'),
          error: (e: HttpErrorResponse) => { this.errorMessage.set(this.getErrorMessage(e)); this.loading.set(false); }
        });
      }
    } else {
      this.errorMessage.set('Por favor complete todos los campos requeridos correctamente');
      Object.keys(this.usuarioForm.controls).forEach(key => this.usuarioForm.get(key)?.markAsTouched());
    }
  }

  volver(): void { this.router.navigate(['/usuarios']); }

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
