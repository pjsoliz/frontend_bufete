import { Component, OnInit, input, output, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ClientesService, ClienteCreate, ClienteCandidato } from '../../../core/services/clientes.service';
import { AbogadosService, Abogado } from '../../../core/services/abogados.service';
import { AuthService } from '../../../core/services/auth.service';
import { SwalService } from '../../../core/services/swal.service';
import { LucideAngularModule } from 'lucide-angular';
import { ESTADOS_CIVILES, EXTENSIONES_CI } from '../../../core/models/cliente.model';
import { hoyIso } from '../../../core/utils/fechas';

interface HttpErrorResponse {
  status: number;
  error?: { message?: string | string[]; codigo?: string; candidatos?: ClienteCandidato[] };
}

/** YYYY-MM-DD, entre 1900 y hoy. Vacío es válido (el dato es opcional). */
function fechaNacimientoInvalida(valor: string | null): ValidationErrors | null {
  if (!valor) return null;
  return valor >= '1900-01-01' && valor <= hoyIso() ? null : { fechaInvalida: true };
}

@Component({
  standalone: true,
  selector: 'app-cliente-form',
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, LucideAngularModule],
  templateUrl: './cliente-form.component.html',
  styleUrls: ['./cliente-form.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ClienteFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private clientesService = inject(ClientesService);
  private router = inject(Router);
  private swal = inject(SwalService);
  private abogadosService = inject(AbogadosService);
  readonly esAdmin = inject(AuthService).isAdmin();
  readonly abogados = signal<Abogado[]>([]);

  /** Enlazado desde la ruta (`withComponentInputBinding`) o pasado por el modal de la lista. */
  readonly id = input<string | undefined>(undefined);
  /** En un modal no se navega: se emiten `cerrar` y `guardado`. */
  readonly enModal = input(false);
  readonly cerrar = output<void>();
  readonly guardado = output<void>();

  readonly loading = signal(false);
  readonly isEditMode = signal(false);
  readonly errorMessage = signal('');
  /** Clientes parecidos que avisó el servidor al crear; el usuario decide si crea igualmente. */
  readonly candidatos = signal<ClienteCandidato[]>([]);
  private pendiente: ClienteCreate | null = null;

  private clienteId: string | null = null;

  readonly extensiones = EXTENSIONES_CI;
  readonly estadosCiviles = ESTADOS_CIVILES;
  readonly hoy = hoyIso();
  readonly nacimientoMinimo = '1900-01-01';

  clienteForm: FormGroup = this.fb.group({
    nombreCompleto: ['', [Validators.required, Validators.minLength(3)]],
    telefono: ['', [Validators.required, Validators.pattern(/^[0-9]{8}$/)]],
    email: ['', [Validators.email]],
    abogadoId: [''],
    ci: ['', [Validators.pattern(/^[0-9A-Za-z-]{3,20}$/)]],
    ciExtension: [''],
    fechaNacimiento: ['', [(c: AbstractControl): ValidationErrors | null => fechaNacimientoInvalida(c.value)]],
    estadoCivil: [''],
    ocupacion: ['', [Validators.maxLength(100)]],
    direccion: ['', [Validators.maxLength(255)]],
    notas: ['', [Validators.maxLength(5000)]]
  });

  ngOnInit(): void {
    if (this.esAdmin) {
      this.abogadosService.getAbogados().subscribe({
        next: (abogados) => this.abogados.set(abogados),
        error: () => this.errorMessage.set('No se pudo cargar la lista de abogados')
      });
    }
    const id = this.id();
    if (id) {
      this.isEditMode.set(true);
      this.clienteId = id;
      this.cargarCliente(id);
    }
  }

  cargarCliente(id: string): void {
    this.loading.set(true);
    this.clientesService.getClienteById(id).subscribe({
      next: (cliente) => {
        if (cliente) {
          this.clienteForm.patchValue({
            nombreCompleto: cliente.nombreCompleto,
            telefono: cliente.telefono,
            email: cliente.email ?? '',
            abogadoId: cliente.abogadoId ?? '',
            ci: cliente.ci ?? '',
            ciExtension: cliente.ciExtension ?? '',
            fechaNacimiento: cliente.fechaNacimiento ?? '',
            estadoCivil: cliente.estadoCivil ?? '',
            ocupacion: cliente.ocupacion ?? '',
            direccion: cliente.direccion ?? '',
            notas: cliente.notas ?? ''
          });
        }
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('Error al cargar el cliente');
        this.loading.set(false);
      }
    });
  }

  onSubmit(): void {
    if (this.clienteForm.valid) {
      this.loading.set(true);
      this.errorMessage.set('');

      const formValue = this.clienteForm.value;
      const clienteData: ClienteCreate = {
        nombreCompleto: formValue.nombreCompleto.trim(),
        telefono: formValue.telefono.trim()
      };

      if (this.esAdmin) {
        if (formValue.abogadoId) clienteData.abogadoId = formValue.abogadoId;
        else if (this.isEditMode()) clienteData.abogadoId = null;
      }
      Object.assign(clienteData, this.datosAdicionales(formValue));
      if (formValue.email?.trim()) clienteData.email = formValue.email.trim();

      if (this.isEditMode() && this.clienteId) {
        this.clientesService.updateCliente(this.clienteId, clienteData).subscribe({
          next: () => {
            this.loading.set(false);
            this.swal.toast('Cliente actualizado exitosamente');
            this.salir(true);
          },
          error: (error: HttpErrorResponse) => {
            this.errorMessage.set(this.getErrorMessageFromResponse(error));
            this.loading.set(false);
          }
        });
      } else {
        this.crear(clienteData);
      }
    } else {
      this.errorMessage.set('Por favor complete todos los campos requeridos correctamente');
      Object.keys(this.clienteForm.controls).forEach(key => this.clienteForm.get(key)?.markAsTouched());
    }
  }

  /** `forzar` reenvía la creación cuando el usuario confirma que no es un duplicado. */
  crear(datos: ClienteCreate, forzar = false): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.candidatos.set([]);
    this.pendiente = datos;
    this.clientesService.createCliente(forzar ? { ...datos, forzar: true } : datos).subscribe({
      next: () => {
        this.loading.set(false);
        this.swal.toast('Cliente creado exitosamente');
        this.salir(true);
      },
      error: (error: HttpErrorResponse) => {
        if (error.status === 409 && error.error?.codigo === 'cliente_posible_duplicado') {
          this.candidatos.set(error.error.candidatos ?? []);
          this.errorMessage.set('Ya existen clientes parecidos. Revisa si es la misma persona.');
        } else {
          this.errorMessage.set(this.getErrorMessageFromResponse(error));
        }
        this.loading.set(false);
      }
    });
  }

  crearIgualmente(): void {
    if (this.pendiente) this.crear(this.pendiente, true);
  }

  /** Al editar, un campo vacío se envía como null para borrarlo; al crear simplemente se omite. */
  private datosAdicionales(v: Record<string, string | null>): Partial<ClienteCreate> {
    const campos = ['ci', 'ciExtension', 'fechaNacimiento', 'estadoCivil', 'ocupacion', 'direccion', 'notas'] as const;
    const salida: Record<string, string | null> = {};
    for (const campo of campos) {
      const valor = (v[campo] ?? '').trim();
      if (valor) salida[campo] = valor;
      else if (this.isEditMode()) salida[campo] = null;
    }
    return salida;
  }

  cancelar(): void {
    if (this.clienteForm.dirty) {
      this.swal.confirm('¿Cancelar cambios?', 'Se perderán los cambios no guardados.')
        .then(confirmado => { if (confirmado) this.salir(false); });
    } else {
      this.salir(false);
    }
  }

  private salir(guardado: boolean): void {
    if (!this.enModal()) this.router.navigate(['/clientes']);
    else if (guardado) this.guardado.emit();
    else this.cerrar.emit();
  }

  getErrorMessage(fieldName: string): string {
    const control = this.clienteForm.get(fieldName);
    if (control?.hasError('required')) return 'Este campo es requerido';
    if (control?.hasError('minlength')) return `Mínimo ${control.errors?.['minlength'].requiredLength} caracteres`;
    if (control?.hasError('email')) return 'Email inválido';
    if (control?.hasError('pattern') && fieldName === 'telefono') return 'El teléfono debe tener 8 dígitos';
    if (control?.hasError('pattern') && fieldName === 'ci') return 'Solo letras, números y guion (3 a 20 caracteres)';
    if (control?.hasError('fechaInvalida')) return 'La fecha no puede ser futura ni anterior a 1900';
    if (control?.hasError('maxlength')) return `Máximo ${control.errors?.['maxlength'].requiredLength} caracteres`;
    return '';
  }

  private getErrorMessageFromResponse(error: HttpErrorResponse): string {
    if (error.status === 400) {
      if (error.error?.message) {
        return Array.isArray(error.error.message) ? error.error.message.join(', ') : error.error.message;
      }
      return 'Datos inválidos. Verifica los campos del formulario.';
    }
    if (error.status === 409) {
      const motivo = error.error?.message;
      return typeof motivo === 'string' ? motivo : 'Ya existe un cliente con ese teléfono o email.';
    }
    if (error.status === 0) return 'No se pudo conectar con el servidor.';
    return 'Error al guardar el cliente. Intenta de nuevo.';
  }
}
