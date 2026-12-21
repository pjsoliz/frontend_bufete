import { Component, OnInit, computed, inject, input, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { ETAPAS } from '../../../core/models/etapas';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { CasosService, CasoCreate } from '../../../core/services/casos.service';
import { ClientesService, Cliente } from '../../../core/services/clientes.service';
import { AbogadosService } from '../../../core/services/abogados.service';
import { AuthService } from '../../../core/services/auth.service';
import { SwalService } from '../../../core/services/swal.service';
import { environment } from '../../../../environments/environment';
import { hoyIso } from '../../../core/utils/fechas';
import { LucideAngularModule } from 'lucide-angular';

interface CatalogoItem { id: string; nombre: string; }
interface ErrorApi { error?: { message?: string | string[] }; }

/** Muestra el motivo que da la API (p. ej. cliente de otro abogado). */
function motivo(e: ErrorApi, porDefecto: string): string {
  const m = e.error?.message;
  return (Array.isArray(m) ? m.join(', ') : m) || porDefecto;
}

@Component({
  standalone: true,
  selector: 'app-caso-form',
  imports: [CommonModule, ReactiveFormsModule, RouterModule, LucideAngularModule],
  templateUrl: './caso-form.component.html',
  styleUrls: ['./caso-form.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CasoFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private casosService = inject(CasosService);
  private clientesService = inject(ClientesService);
  private abogadosService = inject(AbogadosService);
  private http = inject(HttpClient);
  private router = inject(Router);
  private swal = inject(SwalService);
  readonly esAdmin = inject(AuthService).isAdmin();

  /** Enlazado desde la ruta (`withComponentInputBinding`) o pasado por el modal de la lista. */
  readonly id = input<string | undefined>(undefined);
  /** En un modal no se navega: se emiten `cerrar` y `guardado`. */
  readonly enModal = input(false);
  readonly cerrar = output<void>();
  readonly guardado = output<void>();

  readonly loading = signal(false);
  readonly isEditMode = signal(false);
  readonly errorMessage = signal('');

  /** Etapas elegibles: al editar solo se puede mantener la actual o avanzar (el backend rechaza retroceder). */
  readonly etapaOriginal = signal<string | null>(null);
  /** Caso cerrado o archivado: la etapa ya no se cambia (el backend responde 409). */
  readonly etapaBloqueada = signal(false);
  readonly etapasDisponibles = computed(() => {
    const original = this.etapaOriginal();
    const desde = original ? ETAPAS.findIndex(e => e.clave === original) : 0;
    return ETAPAS.slice(Math.max(desde, 0));
  });

  readonly clientes = signal<Cliente[]>([]);
  readonly abogados = signal<CatalogoItem[]>([]);
  readonly areasDerecho = signal<CatalogoItem[]>([]);
  readonly tiposCaso = signal<CatalogoItem[]>([]);

  private casoId: string | null = null;

  casoForm: FormGroup = this.fb.group({
    titulo: ['', [Validators.required, Validators.minLength(4)]],
    descripcion: [''],
    clienteId: ['', Validators.required],
    abogadoId: ['', Validators.required],
    areaDerechoId: [''],
    tipoCasoId: [''],
    estado: ['en_evaluacion', Validators.required],
    etapaProcesal: ['inicio', Validators.required],
    prioridad: ['media', Validators.required],
    nurej: [''],
    juzgado: [''],
    fechaInicio: [hoyIso()],
    fechaProximoVencimiento: ['']
  });

  ngOnInit(): void {
    // Un abogado no elige responsable: el backend lo toma de su sesión
    if (!this.esAdmin) this.casoForm.get('abogadoId')?.disable();
    this.cargarCatalogos();
    const id = this.id();
    if (id) {
      this.isEditMode.set(true);
      this.casoId = id;
      this.cargarCaso(id);
    }
  }

  private cargarCatalogos(): void {
    this.loading.set(true);
    forkJoin({
      clientes: this.clientesService.getClientes(),
      abogados: this.abogadosService.getAbogados(),
      areas: this.http.get<CatalogoItem[]>(`${environment.apiUrl}/areas-derecho`),
      tiposCaso: this.http.get<CatalogoItem[]>(`${environment.apiUrl}/tipos-caso`)
    }).subscribe({
      next: (data) => {
        this.clientes.set(data.clientes);
        this.abogados.set(data.abogados);
        this.areasDerecho.set(data.areas);
        this.tiposCaso.set(data.tiposCaso);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('Error al cargar los catálogos del formulario.');
        this.loading.set(false);
      }
    });
  }

  private cargarCaso(id: string): void {
    this.loading.set(true);
    this.casosService.getCasoById(id).subscribe({
      next: (caso) => {
        this.casoForm.patchValue({
          titulo: caso.titulo,
          descripcion: caso.descripcion ?? '',
          clienteId: caso.clienteId,
          abogadoId: caso.abogadoId,
          areaDerechoId: caso.areaDerechoId ?? '',
          tipoCasoId: caso.tipoCasoId ?? '',
          estado: caso.estado,
          etapaProcesal: caso.etapaProcesal,
          prioridad: caso.prioridad,
          nurej: caso.nurej ?? '',
          juzgado: caso.juzgado ?? '',
          fechaInicio: caso.fechaInicio,
          fechaProximoVencimiento: caso.fechaProximoVencimiento ?? ''
        });
        this.etapaOriginal.set(caso.etapaProcesal);
        const cerrado = caso.estado === 'cerrado' || caso.estado === 'archivado';
        this.etapaBloqueada.set(cerrado);
        if (cerrado) this.casoForm.get('etapaProcesal')?.disable();
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('No se pudo cargar el expediente del caso.');
        this.loading.set(false);
      }
    });
  }

  onSubmit(): void {
    if (this.casoForm.invalid) {
      Object.keys(this.casoForm.controls).forEach(k => this.casoForm.get(k)?.markAsTouched());
      this.errorMessage.set('Complete los campos obligatorios.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');
    const v = this.casoForm.value;

    const payload: CasoCreate = {
      titulo: v.titulo.trim(),
      clienteId: v.clienteId,
      abogadoId: v.abogadoId,
      estado: v.estado,
      etapaProcesal: v.etapaProcesal,
      prioridad: v.prioridad,
      ...(v.descripcion?.trim() && { descripcion: v.descripcion.trim() }),
      ...(v.areaDerechoId && { areaDerechoId: v.areaDerechoId }),
      ...(v.tipoCasoId && { tipoCasoId: v.tipoCasoId }),
      ...(v.nurej?.trim() && { nurej: v.nurej.trim() }),
      ...(v.juzgado?.trim() && { juzgado: v.juzgado.trim() }),
      ...(v.fechaInicio && { fechaInicio: v.fechaInicio }),
      ...(v.fechaProximoVencimiento && { fechaProximoVencimiento: v.fechaProximoVencimiento })
    };

    if (this.isEditMode() && this.casoId) {
      const updatePayload: Partial<CasoCreate> = {
        titulo: v.titulo.trim(),
        abogadoId: v.abogadoId,
        estado: v.estado,
        etapaProcesal: v.etapaProcesal,
        prioridad: v.prioridad,
        ...(v.descripcion?.trim() && { descripcion: v.descripcion.trim() }),
        ...(v.areaDerechoId && { areaDerechoId: v.areaDerechoId }),
        ...(v.tipoCasoId && { tipoCasoId: v.tipoCasoId }),
        ...(v.nurej?.trim() && { nurej: v.nurej.trim() }),
        ...(v.juzgado?.trim() && { juzgado: v.juzgado.trim() }),
        ...(v.fechaProximoVencimiento && { fechaProximoVencimiento: v.fechaProximoVencimiento })
      };
      this.casosService.updateCaso(this.casoId, updatePayload).subscribe({
        next: () => {
          this.loading.set(false);
          this.swal.toast('Caso actualizado exitosamente');
          this.salir(true, ['/casos', String(this.casoId)]);
        },
        error: (e: ErrorApi) => {
          this.loading.set(false);
          this.errorMessage.set(motivo(e, 'Error al actualizar el caso.'));
        }
      });
    } else {
      this.casosService.createCaso(payload).subscribe({
        next: (creado) => {
          this.loading.set(false);
          this.swal.toast('Caso registrado exitosamente');
          this.salir(true, ['/casos', creado.id]);
        },
        error: (e: ErrorApi) => {
          this.loading.set(false);
          this.errorMessage.set(motivo(e, 'Error al crear el caso.'));
        }
      });
    }
  }

  cancelar(): void {
    if (this.casoForm.dirty) {
      this.swal.confirm('¿Cancelar cambios?', 'Se perderán los cambios no guardados.')
        .then(ok => { if (ok) this.salir(false, ['/casos']); });
    } else {
      this.salir(false, ['/casos']);
    }
  }

  private salir(guardado: boolean, ruta: string[]): void {
    if (!this.enModal()) this.router.navigate(ruta);
    else if (guardado) this.guardado.emit();
    else this.cerrar.emit();
  }
}
