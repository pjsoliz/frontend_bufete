import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideAngularModule } from 'lucide-angular';
import { AdmisionesService } from '../../../core/services/admisiones.service';
import { ClienteConfirmar, DuplicadoCliente, MotivoDuplicado, PropuestaAdmision } from '../../../core/models/admision.model';

export interface ClientesElegidos {
  principal: ClienteConfirmar;
  adicionales: ClienteConfirmar[];
}

interface Fila {
  rol: string;
  nombre: string;
  telefono: string;
  email: string;
}

const MOTIVO: Record<MotivoDuplicado, string> = { telefono: 'Mismo teléfono', correo: 'Mismo correo', nombre: 'Nombre parecido' };
const MAX_ADICIONALES = 5;

/** Elige entre las partes del documento el cliente principal y los clientes adicionales, avisando de duplicados. */
@Component({
  standalone: true,
  selector: 'app-admision-clientes',
  imports: [LucideAngularModule],
  styleUrl: './accion-admision.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ag-columna" aria-labelledby="ac-titulo">
      <h3 id="ac-titulo" class="ag-titulo-seccion">Clientes</h3>
      <p class="ag-muted">Marca quién es el cliente principal (será el cliente del caso) y, si hace falta, otras partes que también serán clientes.</p>
      @for (f of filas(); track $index; let i = $index) {
        <div class="ag-caja" [class.aa-principal]="principal() === i">
          <div class="ag-fila-separada">
            <label class="ag-fila"><input type="radio" name="aa-principal" [checked]="principal() === i" (change)="elegirPrincipal(i)" />
              <strong>Cliente principal</strong></label>
            @if (principal() !== i) {
              <label class="ag-fila"><input type="checkbox" [checked]="adicionales().has(i)" (change)="alternar(i)"
                [disabled]="!adicionales().has(i) && adicionales().size >= max" /><span>También es cliente</span></label>
            }
            <span class="badge badge-secondary">{{ f.rol || 'Parte' }}</span>
          </div>
          @if (principal() === i || adicionales().has(i)) {
            @if (existentes()[i]; as e) {
              <div class="alert alert-info" role="status">
                <i-lucide name="user-check" [size]="16"></i-lucide><span>Se usará el cliente existente: {{ e.nombreCompleto }}.</span>
                <button type="button" class="btn btn-secondary btn-sm" (click)="usarExistente(i, null)">Deshacer</button>
              </div>
            } @else {
              <div class="ag-rejilla">
                <div class="form-group ag-ancha"><label class="form-label" [for]="'ac-n' + i">Nombre completo</label>
                  <input [id]="'ac-n' + i" class="form-control" [value]="f.nombre" (input)="editar(i, 'nombre', $event)" autocomplete="off" /></div>
                <div class="form-group"><label class="form-label" [for]="'ac-t' + i">Teléfono</label>
                  <input [id]="'ac-t' + i" class="form-control" [value]="f.telefono" (input)="editar(i, 'telefono', $event)" autocomplete="off" /></div>
                <div class="form-group"><label class="form-label" [for]="'ac-e' + i">Correo</label>
                  <input [id]="'ac-e' + i" type="email" class="form-control" [value]="f.email" (input)="editar(i, 'email', $event)" autocomplete="off" /></div>
              </div>
              @for (d of duplicados()[i] ?? []; track d.id) {
                <div class="alert alert-warning" role="alert">
                  <i-lucide name="alert-triangle" [size]="16"></i-lucide>
                  <span>Podría ya existir: <strong>{{ d.nombreCompleto }}</strong> ({{ motivo[d.motivo] }}).</span>
                  <button type="button" class="btn btn-secondary btn-sm" (click)="usarExistente(i, d)">Usar este cliente</button>
                </div>
              }
            }
          }
        </div>
      }
      @if (problema(); as p) { <small class="ag-peligro" role="alert">{{ p }}</small> }
    </section>
  `
})
export class AdmisionClientesComponent implements OnInit {
  private admisiones = inject(AdmisionesService);
  private destroyRef = inject(DestroyRef);

  readonly admisionId = input.required<string>();
  readonly propuesta = input.required<PropuestaAdmision>();
  readonly cambio = output<ClientesElegidos | null>();

  readonly motivo = MOTIVO;
  readonly max = MAX_ADICIONALES;
  readonly filas = signal<Fila[]>([]);
  readonly principal = signal(0);
  readonly adicionales = signal<ReadonlySet<number>>(new Set());
  readonly existentes = signal<Record<number, DuplicadoCliente>>({});
  readonly duplicados = signal<Partial<Record<number, DuplicadoCliente[]>>>({});

  readonly elegidos = computed<ClientesElegidos | null>(() => {
    const filas = this.filas();
    const hacer = (i: number): ClienteConfirmar | null => {
      const e = this.existentes()[i];
      if (e) return { id: e.id };
      const f = filas[i];
      if (!f || f.nombre.trim().length < 3) return null;
      const nuevo: { nombreCompleto: string; telefono?: string; email?: string } = { nombreCompleto: f.nombre.trim() };
      if (f.telefono.trim()) nuevo.telefono = f.telefono.trim();
      if (f.email.trim()) nuevo.email = f.email.trim();
      return { nuevo };
    };
    const principal = hacer(this.principal());
    if (!principal) return null;
    const adicionales: ClienteConfirmar[] = [];
    for (const i of this.adicionales()) {
      const c = hacer(i);
      if (!c) return null;
      adicionales.push(c);
    }
    const ids = [principal, ...adicionales].filter((c): c is { id: string } => 'id' in c).map((c) => c.id);
    return new Set(ids).size === ids.length ? { principal, adicionales } : null;
  });
  readonly problema = computed(() => (this.elegidos() ? null : 'Cada cliente elegido necesita un nombre (mínimo 3 letras) y no puede repetirse.'));

  constructor() {
    effect(() => this.cambio.emit(this.elegidos()));
  }

  ngOnInit(): void {
    const p = this.propuesta();
    const filas: Fila[] = p.partes.length > 0
      ? p.partes.map((x) => ({ rol: x.rol, nombre: x.nombre, telefono: x.telefono ?? '', email: x.correo ?? '' }))
      : [{ rol: 'Cliente', nombre: p.cliente.nombreCompleto, telefono: p.cliente.telefono ?? '', email: p.cliente.email ?? '' }];
    this.filas.set(filas);
    const probable = p.partes.findIndex((x) => x.esClienteProbable);
    const inicial = p.parteCliente ?? (probable >= 0 ? probable : 0);
    this.principal.set(inicial);
    if (p.parteCliente !== null) this.duplicados.set({ [p.parteCliente]: p.duplicados });
    else this.cargarDuplicados(inicial);
  }

  editar(i: number, campo: 'nombre' | 'telefono' | 'email', evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.filas.update((fs) => fs.map((f, k) => (k === i ? { ...f, [campo]: valor } : f)));
  }

  elegirPrincipal(i: number): void {
    this.principal.set(i);
    this.adicionales.update((s) => {
      const c = new Set(s);
      c.delete(i);
      return c;
    });
    this.cargarDuplicados(i);
  }

  alternar(i: number): void {
    this.adicionales.update((s) => {
      const c = new Set(s);
      if (!c.delete(i)) c.add(i);
      return c;
    });
    this.cargarDuplicados(i);
  }

  usarExistente(i: number, d: DuplicadoCliente | null): void {
    this.existentes.update((e) => {
      const copia = { ...e };
      if (d) copia[i] = d;
      else delete copia[i];
      return copia;
    });
  }

  /** Los posibles duplicados de cada parte los calcula el servidor con `GET propuesta?parte=n`. */
  private cargarDuplicados(i: number): void {
    if (this.duplicados()[i] !== undefined || this.propuesta().partes.length === 0) return;
    this.admisiones.propuesta(this.admisionId(), i).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => this.duplicados.update((d) => ({ ...d, [i]: p.duplicados })),
      error: () => this.duplicados.update((d) => ({ ...d, [i]: [] }))
    });
  }
}
