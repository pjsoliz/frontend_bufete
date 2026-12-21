import { Component, DestroyRef, OnInit, inject, input, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, FormGroup, Validators, ReactiveFormsModule, FormsModule, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { CitasService, CitaCreate } from '../../../core/services/citas.service';
import { ClientesService, Cliente } from '../../../core/services/clientes.service';
import { AbogadosService } from '../../../core/services/abogados.service';
import { OficinasService } from '../../../core/services/oficinas.service';
import { AuthService } from '../../../core/services/auth.service';
import { SwalService } from '../../../core/services/swal.service';
import { environment } from '../../../../environments/environment';
import { aFechaIso, hoyBolivia, normalizarFecha } from '../../../core/utils/fechas';
import { HORAS_PERMITIDAS } from '../../../core/utils/agenda';
import { LucideAngularModule } from 'lucide-angular';
import { CasoSelectComponent } from './caso-select.component';
import { CitaHorarioComponent } from './cita-horario.component';

interface Abogado { id: string; nombre: string; }
interface AreaDerecho { id: string; nombre: string; }
interface TipoCaso { id: string; nombre: string; }
interface TipoCita { id: string; nombre: string; }
interface Oficina { id: string; nombre: string; }

interface HttpErrorResponse {
  status: number;
  error?: { message?: string | string[]; codigo?: string };
  message?: string;
}

function validarHorarioPermitido(control: AbstractControl): ValidationErrors | null {
  if (!control.value) return null;
  return HORAS_PERMITIDAS.includes(control.value) ? null : { horaInvalida: true };
}

function validarDiaLaboral(control: AbstractControl): ValidationErrors | null {
  if (!control.value) return null;
  const [year, month, day] = control.value.split('-').map(Number);
  const dia = new Date(year, month - 1, day).getDay();
  return (dia === 0 || dia === 6) ? { finDeSemana: true } : null;
}

@Component({
  standalone: true,
  selector: 'app-cita-form',
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, LucideAngularModule, CasoSelectComponent, CitaHorarioComponent],
  templateUrl: './cita-form.component.html',
  styleUrls: ['./cita-form.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CitaFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private citasService = inject(CitasService);
  private clientesService = inject(ClientesService);
  private abogadosService = inject(AbogadosService);
  private oficinasService = inject(OficinasService);
  private http = inject(HttpClient);
  private router = inject(Router);
  private swal = inject(SwalService);
  private destroyRef = inject(DestroyRef);
  readonly esAdmin = inject(AuthService).isAdmin();

  /** Enlazado desde la ruta (`withComponentInputBinding`) o pasado por el modal de la lista. */
  readonly id = input<string | undefined>(undefined);
  /** En un modal no se navega: se emiten `cerrar` y `guardado`. */
  readonly enModal = input(false);
  /** Precarga al crear desde la agenda (clic en una franja libre). */
  readonly fechaInicial = input<string | undefined>(undefined);
  readonly horaInicial = input<string | undefined>(undefined);
  readonly abogadoInicial = input<string | undefined>(undefined);
  readonly cerrar = output<void>();
  readonly guardado = output<void>();

  readonly loading = signal(false);
  readonly isEditMode = signal(false);
  readonly errorMessage = signal('');

  private citaId: string | null = null;

  readonly clientes = signal<Cliente[]>([]);
  readonly abogados = signal<Abogado[]>([]);
  readonly areasderecho = signal<AreaDerecho[]>([]);
  readonly tiposCaso = signal<TipoCaso[]>([]);
  readonly tiposCita = signal<TipoCita[]>([]);
  readonly oficinas = signal<Oficina[]>([]);
  /** Cliente y abogado elegidos: alimentan el selector «Caso (opcional)». */
  readonly clienteElegido = signal('');
  readonly abogadoElegido = signal('');

  readonly urgencias = [
    { value: 'baja', label: 'Baja' },
    { value: 'media', label: 'Media' },
    { value: 'alta', label: 'Alta' }
  ];

  citaForm: FormGroup = this.fb.group({
    fecha: ['', [Validators.required, validarDiaLaboral]],
    hora: ['', [Validators.required, validarHorarioPermitido]],
    clienteId: ['', Validators.required],
    abogadoId: ['', Validators.required],
    areaDerechoId: ['', Validators.required],
    tipoCasoId: ['', Validators.required],
    tipoCitaId: ['', Validators.required],
    oficinaId: ['', Validators.required],
    descripcion: [''],
    urgencia: ['media', Validators.required],
    telefonoContacto: [''],
    casoId: ['']
  });

  get casoControl(): FormControl<string | null> {
    return this.citaForm.get('casoId') as FormControl<string | null>;
  }

  ngOnInit(): void {
    // Un abogado no elige responsable: el backend lo toma de su sesión
    if (!this.esAdmin) this.citaForm.get('abogadoId')?.disable();
    for (const [campo, destino] of [['clienteId', this.clienteElegido], ['abogadoId', this.abogadoElegido]] as const) {
      this.citaForm.get(campo)?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((v: string | null) => destino.set(v ?? ''));
    }
    this.cargarDatos();
    const id = this.id();
    if (id) {
      this.isEditMode.set(true);
      this.citaId = id;
      this.cargarCita(id);
    } else {
      const abogado = this.abogadoInicial();
      this.citaForm.patchValue({
        ...(this.fechaInicial() ? { fecha: this.fechaInicial() } : {}),
        ...(this.horaInicial() ? { hora: this.horaInicial() } : {}),
        ...(abogado ? { abogadoId: abogado } : {})
      });
    }
  }

  cargarDatos(): void {
    this.loading.set(true);
    forkJoin({
      clientes: this.clientesService.getClientes(),
      abogados: this.abogadosService.getAbogados(),
      areas: this.http.get<AreaDerecho[]>(`${environment.apiUrl}/areas-derecho`),
      tiposCaso: this.http.get<TipoCaso[]>(`${environment.apiUrl}/tipos-caso`),
      tiposCita: this.http.get<TipoCita[]>(`${environment.apiUrl}/tipos-cita`),
      oficinas: this.oficinasService.getOficinas()
    }).subscribe({
      next: (data) => {
        this.clientes.set(data.clientes);
        this.abogados.set(data.abogados);
        this.areasderecho.set(data.areas);
        this.tiposCaso.set(data.tiposCaso);
        this.tiposCita.set(data.tiposCita);
        this.oficinas.set(data.oficinas);

        if (!this.isEditMode()) {
          if (data.tiposCita.length > 0 && !this.citaForm.get('tipoCitaId')?.value) {
            this.citaForm.patchValue({ tipoCitaId: data.tiposCita[0].id });
          }
          if (data.oficinas.length > 0 && !this.citaForm.get('oficinaId')?.value) {
            this.citaForm.patchValue({ oficinaId: data.oficinas[0].id });
          }
        }
        this.loading.set(false);
      },
      error: () => { this.errorMessage.set('Error al cargar los datos necesarios'); this.loading.set(false); }
    });
  }

  cargarCita(id: string): void {
    this.loading.set(true);
    this.citasService.getCitaById(id).subscribe({
      next: (cita) => {
        if (cita) {
          this.citaForm.patchValue({
            fecha: this.formatearFechaParaInput(cita.fecha),
            hora: cita.hora,
            clienteId: cita.cliente.id,
            abogadoId: cita.abogado.id,
            areaDerechoId: cita.areaDerecho.id,
            tipoCasoId: cita.tipoCaso?.id ?? '',
            tipoCitaId: cita.tipoCita?.id ?? '',
            oficinaId: cita.oficina?.id ?? '',
            descripcion: cita.descripcion ?? '',
            urgencia: cita.urgencia,
            telefonoContacto: cita.telefonoContacto ?? '',
            casoId: cita.casoId ?? ''
          });
        }
        this.loading.set(false);
      },
      error: () => { this.errorMessage.set('Error al cargar la cita'); this.loading.set(false); }
    });
  }

  onSubmit(): void {
    if (this.citaForm.valid) {
      this.loading.set(true);
      this.errorMessage.set('');
      const formValue = this.citaForm.getRawValue();

      if (this.isEditMode() && this.citaId) {
        const updateData: Record<string, unknown> = {
          fecha: formValue.fecha,
          hora: formValue.hora,
          ...(formValue.abogadoId ? { abogadoId: formValue.abogadoId } : {}),
          areaDerechoId: formValue.areaDerechoId,
          tipoCasoId: formValue.tipoCasoId,
          tipoCitaId: formValue.tipoCitaId,
          oficinaId: formValue.oficinaId,
          urgencia: formValue.urgencia
        };
        updateData['casoId'] = formValue.casoId || null;
        if (formValue.descripcion?.trim()) updateData['descripcion'] = formValue.descripcion.trim();
        if (formValue.telefonoContacto?.trim()) updateData['telefonoContacto'] = formValue.telefonoContacto.trim();

        this.citasService.updateCita(this.citaId, updateData).subscribe({
          next: () => { this.loading.set(false); this.swal.toast('Cita actualizada exitosamente'); this.salir(true); },
          error: (e: HttpErrorResponse) => { this.errorMessage.set(this.getErrorMessage(e)); this.loading.set(false); }
        });
      } else {
        const citaData: CitaCreate = {
          fecha: formValue.fecha,
          hora: formValue.hora,
          clienteId: formValue.clienteId,
          abogadoId: formValue.abogadoId || undefined,
          areaDerechoId: formValue.areaDerechoId,
          tipoCasoId: formValue.tipoCasoId,
          tipoCitaId: formValue.tipoCitaId,
          oficinaId: formValue.oficinaId,
          origen: 'panel_web',
          urgencia: formValue.urgencia
        };
        if (formValue.casoId) citaData.casoId = formValue.casoId;
        if (formValue.descripcion?.trim()) citaData.descripcion = formValue.descripcion.trim();
        if (formValue.telefonoContacto?.trim()) citaData.telefonoContacto = formValue.telefonoContacto.trim();

        this.citasService.createCita(citaData).subscribe({
          next: () => { this.loading.set(false); this.swal.toast('Cita creada exitosamente'); this.salir(true); },
          error: (e: HttpErrorResponse) => { this.errorMessage.set(this.getErrorMessage(e)); this.loading.set(false); }
        });
      }
    } else {
      this.errorMessage.set('Por favor complete todos los campos requeridos correctamente');
      Object.keys(this.citaForm.controls).forEach(key => this.citaForm.get(key)?.markAsTouched());
    }
  }

  cancelar(): void {
    if (this.citaForm.dirty) {
      this.swal.confirm('¿Cancelar cambios?', 'Se perderán los cambios no guardados.')
        .then(c => { if (c) this.salir(false); });
    } else {
      this.salir(false);
    }
  }

  private salir(guardado: boolean): void {
    if (!this.enModal()) this.router.navigate(['/citas']);
    else if (guardado) this.guardado.emit();
    else this.cerrar.emit();
  }

  getFechaMinima(): string { return hoyBolivia(); }

  getFechaMaxima(): string {
    const hoy = new Date();
    return aFechaIso(new Date(hoy.getFullYear() + 1, hoy.getMonth(), hoy.getDate()));
  }

  private formatearFechaParaInput(fecha: string | Date): string {
    return normalizarFecha(fecha);
  }

  private getErrorMessage(error: HttpErrorResponse): string {
    if (error.status === 400) {
      if (error.error?.message) {
        return Array.isArray(error.error.message) ? error.error.message.join(', ') : error.error.message;
      }
      return 'Datos inválidos. Verifica los campos del formulario (el caso debe ser del mismo cliente y abogado).';
    }
    if (error.status === 404) return 'El caso, el cliente o la cita ya no existe. Actualiza la lista e inténtalo de nuevo.';
    if (error.status === 409) {
      if (error.error?.codigo === 'horario_bloqueado' && typeof error.error.message === 'string') return error.error.message;
      return 'Ya existe una cita en ese horario.';
    }
    if (error.status === 0) return 'No se pudo conectar con el servidor.';
    return 'Error al guardar la cita. Intenta de nuevo.';
  }
}
