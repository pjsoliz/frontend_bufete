import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { map, startWith } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { ClienteNuevoDatos, DuplicadoCliente, MotivoDuplicado, PasoCliente } from '../../../../core/models/admision.model';
import { PasosAdmisionEstado } from './pasos-admision.state';

const MOTIVO: Record<MotivoDuplicado, string> = { ci: 'el carnet', telefono: 'el teléfono', correo: 'el correo', nombre: 'el nombre' };
const NUEVO = 'nuevo';
const texto = (v: string): string | undefined => (v.trim() ? v.trim() : undefined);

/** Paso 1: ¿es un cliente que ya existe o uno nuevo? Publica su decisión en el estado de la tarjeta. */
@Component({
  standalone: true,
  selector: 'app-paso-cliente',
  imports: [ReactiveFormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './admision.css',
  template: `
    <section class="pa-paso" aria-labelledby="pc-titulo">
      <div class="pa-cabecera">
        <h5 id="pc-titulo" class="pa-titulo titulo-icono"><i-lucide name="user-check" [size]="16"></i-lucide><span>Paso 1 · Cliente</span></h5>
        @if (estado.cliente()) { <span class="badge badge-success">Listo</span> } @else { <span class="badge badge-warning">Falta decidir</span> }
      </div>

      @if (partes().length > 1) {
        <div class="form-group">
          <label class="form-label" for="pc-parte"><i-lucide name="users" [size]="16"></i-lucide><span>¿Quién es tu cliente en el documento?</span></label>
          <select id="pc-parte" class="form-control" [value]="parteActual()" (change)="alElegirParte($event)">
            @for (p of partes(); track $index) { <option [value]="$index" [selected]="$index === parteActual()">{{ p.nombre }} ({{ p.rol || 'parte' }})</option> }
          </select>
        </div>
      }

      @if (estado.errorParte(); as e) {
        <div class="alert alert-warning" role="alert"><i-lucide name="alert-triangle" [size]="16"></i-lucide><span>{{ e }}</span></div>
      }

      @if (existentes().length > 0) {
        <div class="pa-opciones" role="radiogroup" aria-label="Cliente">
          @for (d of existentes(); track d.id; let i = $index) {
            <label class="pa-opcion" [class.pa-opcion-activa]="eleccion() === d.id">
              <input type="radio" name="pc-eleccion" [checked]="eleccion() === d.id" (change)="eleccion.set(d.id)" />
              <span class="pa-opcion-texto">
                <strong>{{ i === 0 ? 'Parece ser tu cliente ' : 'Podría ser ' }}{{ d.nombreCompleto }}</strong>
                <small class="pa-nota">Coincide por {{ motivo(d) }}. Usar este cliente.</small>
              </span>
            </label>
          }
          <label class="pa-opcion" [class.pa-opcion-activa]="eleccion() === nuevoClave">
            <input type="radio" name="pc-eleccion" [checked]="eleccion() === nuevoClave" (change)="eleccion.set(nuevoClave)" />
            <span class="pa-opcion-texto"><strong>Es otro cliente (nuevo)</strong></span>
          </label>
        </div>
      } @else {
        <p class="pa-nota"><i-lucide name="info" [size]="13"></i-lucide> No encontré un cliente parecido: se creará uno nuevo con estos datos.</p>
      }

      @if (eleccion() === nuevoClave) {
        <form [formGroup]="form" class="pa-rejilla" novalidate>
          <div class="form-group pa-ancha"><label class="form-label" for="pc-nombre"><i-lucide name="user" [size]="16"></i-lucide><span>Nombre completo</span></label>
            <input id="pc-nombre" class="form-control" formControlName="nombre" autocomplete="off" /></div>
          <div class="form-group"><label class="form-label" for="pc-tel"><i-lucide name="phone" [size]="16"></i-lucide><span>Teléfono</span></label>
            <input id="pc-tel" class="form-control" formControlName="telefono" autocomplete="off" /></div>
          <div class="form-group"><label class="form-label" for="pc-mail"><i-lucide name="mail" [size]="16"></i-lucide><span>Correo</span></label>
            <input id="pc-mail" type="email" class="form-control" formControlName="email" autocomplete="off" /></div>
        </form>
      }
    </section>
  `
})
export class PasoClienteComponent {
  readonly estado = inject(PasosAdmisionEstado);
  private fb = inject(FormBuilder).nonNullable;

  readonly nuevoClave = NUEVO;
  readonly eleccion = signal('');
  readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    telefono: [''],
    email: ['']
  });
  private readonly valor = toSignal(this.form.valueChanges.pipe(startWith(null), map(() => this.form.getRawValue())), { requireSync: true });

  readonly partes = computed(() => this.estado.propuesta()?.partes ?? []);
  readonly parteActual = computed(() => this.estado.propuesta()?.parteCliente ?? 0);
  /** El candidato principal primero; después el resto de coincidencias, sin repetir. */
  readonly existentes = computed<DuplicadoCliente[]>(() => {
    const p = this.estado.propuesta();
    if (!p) return [];
    const todos = [p.candidatos?.cliente, ...p.duplicados].filter((d): d is DuplicadoCliente => !!d);
    return todos.filter((d, i) => todos.findIndex((x) => x.id === d.id) === i);
  });

  constructor() {
    // Cada propuesta nueva (o un cambio de parte) reinicia el paso con sus datos.
    effect(() => {
      const p = this.estado.propuesta();
      if (!p) return;
      untracked(() => {
        this.form.reset({ nombre: p.cliente.nombreCompleto, telefono: p.cliente.telefono ?? '', email: p.cliente.email ?? '' });
        this.eleccion.set(this.existentes().length > 0 ? '' : NUEVO);
      });
    });
    effect(() => {
      const e = this.eleccion();
      const v = this.valor();
      untracked(() => {
        if (!e) return this.publicar(null, '');
        if (e !== NUEVO) return this.publicar({ modo: 'existente', clienteId: e }, this.existentes().find((d) => d.id === e)?.nombreCompleto ?? '');
        if (v.nombre.trim().length < 3) return this.publicar(null, '');
        const datos: ClienteNuevoDatos = { nombreCompleto: v.nombre.trim(), telefono: texto(v.telefono), email: texto(v.email) };
        this.publicar({ modo: 'nuevo', datos: this.sinVacios(datos) }, datos.nombreCompleto);
      });
    });
  }

  motivo(d: DuplicadoCliente): string {
    return MOTIVO[d.motivo];
  }

  alElegirParte(evento: Event): void {
    this.estado.cargarPropuesta(Number((evento.target as HTMLSelectElement).value));
  }

  private publicar(paso: PasoCliente | null, nombre: string): void {
    this.estado.cliente.set(paso);
    this.estado.nombreCliente.set(nombre);
  }

  private sinVacios(d: ClienteNuevoDatos): ClienteNuevoDatos {
    return { nombreCompleto: d.nombreCompleto, ...(d.telefono ? { telefono: d.telefono } : {}), ...(d.email ? { email: d.email } : {}) };
  }
}
