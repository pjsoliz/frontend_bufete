import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { environment } from '../../../../../environments/environment';
import {
  CasoConfirmar,
  ClienteConfirmar,
  ConfirmarAdmision,
  DuplicadoCliente,
  MotivoDuplicado,
  PropuestaAdmision
} from '../../../../core/models/admision.model';

interface CatalogoItem { id: string; nombre: string; }
interface TipoCasoItem extends CatalogoItem { areaDerechoId: string; activo: boolean; }

const ETIQUETA_MOTIVO: Record<MotivoDuplicado, string> = {
  telefono: 'Mismo teléfono',
  correo: 'Mismo correo',
  nombre: 'Nombre parecido'
};

function opcional(valor: string): string | undefined {
  const v = valor.trim();
  return v ? v : undefined;
}

/** Formulario precargado y editable de cliente y caso, con aviso de clientes duplicados. */
@Component({
  standalone: true,
  selector: 'app-propuesta-formulario',
  imports: [ReactiveFormsModule, LucideAngularModule],
  templateUrl: './propuesta-formulario.component.html',
  styleUrls: ['../admision.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PropuestaFormularioComponent implements OnInit {
  private fb = inject(FormBuilder).nonNullable;
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);

  readonly propuesta = input.required<PropuestaAdmision>();
  readonly enviando = input(false);
  readonly confirmar = output<ConfirmarAdmision>();

  readonly areas = signal<CatalogoItem[]>([]);
  readonly tipos = signal<TipoCasoItem[]>([]);
  readonly areaElegida = signal('');
  /** Solo los tipos activos del área elegida. */
  readonly tiposFiltrados = computed(() => {
    const area = this.areaElegida();
    return area ? this.tipos().filter((t) => t.activo && t.areaDerechoId === area) : [];
  });
  readonly duplicados = signal<DuplicadoCliente[]>([]);
  readonly clienteExistente = signal<DuplicadoCliente | null>(null);

  readonly form = this.fb.group({
    cliente: this.fb.group({
      nombreCompleto: ['', [Validators.required, Validators.minLength(3)]],
      telefono: [''],
      email: ['', [Validators.email]]
    }),
    caso: this.fb.group({
      titulo: ['', [Validators.required, Validators.minLength(4)]],
      descripcion: [''],
      areaDerechoId: [''],
      tipoCasoId: [''],
      prioridad: ['media'],
      juzgado: [''],
      nurej: ['']
    })
  });

  ngOnInit(): void {
    const p = this.propuesta();
    this.form.controls.caso.controls.areaDerechoId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((area) => {
        this.areaElegida.set(area);
        this.limpiarTipoInvalido();
      });
    this.duplicados.set(p.duplicados);
    this.form.patchValue({
      cliente: {
        nombreCompleto: p.cliente.nombreCompleto,
        telefono: p.cliente.telefono ?? '',
        email: p.cliente.email ?? ''
      },
      caso: {
        titulo: p.caso.titulo,
        descripcion: p.caso.descripcion,
        areaDerechoId: p.caso.areaDerechoId ?? '',
        tipoCasoId: p.caso.tipoCasoId ?? '',
        prioridad: p.caso.prioridad,
        juzgado: p.caso.juzgado ?? '',
        nurej: p.caso.nurej ?? ''
      }
    });
    forkJoin({
      areas: this.http.get<CatalogoItem[]>(`${environment.apiUrl}/areas-derecho`),
      tipos: this.http.get<TipoCasoItem[]>(`${environment.apiUrl}/tipos-caso`, { params: { activo: 'true' } })
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ areas, tipos }) => {
        this.areas.set(areas);
        this.tipos.set(tipos);
        // Reaplica la sugerencia: el <select> necesita las opciones ya pintadas
        this.form.controls.caso.patchValue({
          areaDerechoId: p.caso.areaDerechoId ?? '',
          tipoCasoId: p.caso.tipoCasoId ?? ''
        });
        this.limpiarTipoInvalido();
      },
      error: () => { /* los catálogos son opcionales: el caso se puede crear sin ellos */ }
    });
  }

  etiquetaMotivo(motivo: MotivoDuplicado): string {
    return ETIQUETA_MOTIVO[motivo];
  }

  /** Si el tipo elegido ya no pertenece al área (o está inactivo), se limpia. Espera a tener el catálogo. */
  private limpiarTipoInvalido(): void {
    if (this.tipos().length === 0) return;
    const ctrl = this.form.controls.caso.controls.tipoCasoId;
    if (ctrl.value && !this.tiposFiltrados().some((t) => t.id === ctrl.value)) ctrl.setValue('');
  }

  usarCliente(d: DuplicadoCliente): void {
    this.clienteExistente.set(d);
    this.form.controls.cliente.disable();
  }

  deshacerCliente(): void {
    this.clienteExistente.set(null);
    this.form.controls.cliente.enable();
  }

  enviar(): void {
    if (this.enviando()) return;
    const usado = this.clienteExistente();
    const casoGrupo = this.form.controls.caso;
    casoGrupo.markAllAsTouched();
    this.form.controls.cliente.markAllAsTouched();
    if (casoGrupo.invalid || (!usado && this.form.controls.cliente.invalid)) return;

    let cliente: ClienteConfirmar;
    if (usado) {
      cliente = { id: usado.id };
    } else {
      const c = this.form.controls.cliente.getRawValue();
      const nuevo: { nombreCompleto: string; telefono?: string; email?: string } = { nombreCompleto: c.nombreCompleto.trim() };
      const telefono = opcional(c.telefono);
      const email = opcional(c.email);
      if (telefono) nuevo.telefono = telefono;
      if (email) nuevo.email = email;
      cliente = { nuevo };
    }
    const k = casoGrupo.getRawValue();
    const caso: CasoConfirmar = { titulo: k.titulo.trim() };
    const descripcion = opcional(k.descripcion);
    const juzgado = opcional(k.juzgado);
    const nurej = opcional(k.nurej);
    if (descripcion) caso.descripcion = descripcion;
    if (k.areaDerechoId) caso.areaDerechoId = k.areaDerechoId;
    if (k.tipoCasoId) caso.tipoCasoId = k.tipoCasoId;
    if (k.prioridad) caso.prioridad = k.prioridad;
    if (juzgado) caso.juzgado = juzgado;
    if (nurej) caso.nurej = nurej;
    this.confirmar.emit({ cliente, caso });
  }
}
