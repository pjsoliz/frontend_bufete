import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { CasosService } from '../../../../core/services/casos.service';
import { CasoConfirmar, PasoCaso } from '../../../../core/models/admision.model';
import { CasoOpcion, PasosAdmisionEstado } from './pasos-admision.state';

type Modo = '' | 'existente' | 'nuevo' | 'omitir';
interface ValoresCaso { titulo: string; descripcion: string; areaDerechoId: string; tipoCasoId: string; prioridad: string; juzgado: string; nurej: string; }
const texto = (v: string): string | undefined => (v.trim() ? v.trim() : undefined);
const CERRADOS: readonly string[] = ['cerrado', 'archivado'];

/** Paso 2: agregar el documento a un caso del cliente, crear un caso nuevo u omitirlo. */
@Component({
  standalone: true,
  selector: 'app-paso-caso',
  imports: [ReactiveFormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './admision.css',
  template: `
    <section class="pa-paso" aria-labelledby="pcs-titulo">
      <div class="pa-cabecera">
        <h5 id="pcs-titulo" class="pa-titulo titulo-icono"><i-lucide name="briefcase" [size]="16"></i-lucide><span>Paso 2 · Caso</span></h5>
        @if (estado.caso()) { <span class="badge badge-success">Listo</span> } @else { <span class="badge badge-warning">Falta decidir</span> }
      </div>
      @if (!estado.cliente()) {
        <p class="pa-nota"><i-lucide name="info" [size]="13"></i-lucide> Primero decide el cliente (paso 1).</p>
      } @else {
        <div class="pa-opciones" role="radiogroup" aria-label="Caso">
          @if (casos().length > 0) {
            <label class="pa-opcion" [class.pa-opcion-activa]="modo() === 'existente'">
              <input type="radio" name="pcs-modo" [checked]="modo() === 'existente'" (change)="modo.set('existente')" />
              <span class="pa-opcion-texto"><strong>Agregar a un caso existente</strong><small class="pa-nota">El cliente ya tiene {{ casos().length === 1 ? '1 caso' : casos().length + ' casos' }}.</small></span>
            </label>
          }
          <label class="pa-opcion" [class.pa-opcion-activa]="modo() === 'nuevo'">
            <input type="radio" name="pcs-modo" [checked]="modo() === 'nuevo'" (change)="modo.set('nuevo')" />
            <span class="pa-opcion-texto"><strong>Crear caso nuevo</strong></span>
          </label>
          <label class="pa-opcion" [class.pa-opcion-activa]="modo() === 'omitir'">
            <input type="radio" name="pcs-modo" [checked]="modo() === 'omitir'" (change)="modo.set('omitir')" />
            <span class="pa-opcion-texto"><strong>Omitir</strong></span>
          </label>
        </div>

        @switch (modo()) {
          @case ('existente') {
            <div class="form-group">
              <label class="form-label" for="pcs-existente"><i-lucide name="folder-open" [size]="16"></i-lucide><span>Caso</span></label>
              <select id="pcs-existente" class="form-control" [value]="casoId()" (change)="casoId.set(valorDe($event))">
                <option value="">Elige un caso…</option>
                @for (c of casos(); track c.id) { <option [value]="c.id" [selected]="c.id === casoId()">{{ c.codigoCaso }} · {{ c.titulo }}</option> }
              </select>
            </div>
            <div class="alert alert-info" role="note"><i-lucide name="info" [size]="16"></i-lucide><span>El documento se agregará al caso y se volverá a anonimizar.</span></div>
          }
          @case ('nuevo') {
            <form [formGroup]="form" class="pa-rejilla" novalidate>
              <div class="form-group pa-ancha"><label class="form-label" for="pcs-titulo-caso"><i-lucide name="file-text" [size]="16"></i-lucide><span>Título</span></label>
                <input id="pcs-titulo-caso" class="form-control" formControlName="titulo" autocomplete="off" /></div>
              <div class="form-group pa-ancha"><label class="form-label" for="pcs-desc"><i-lucide name="message-square" [size]="16"></i-lucide><span>Descripción</span></label>
                <textarea id="pcs-desc" rows="3" class="form-control" formControlName="descripcion"></textarea></div>
              <div class="form-group"><label class="form-label" for="pcs-area"><i-lucide name="book" [size]="16"></i-lucide><span>Área del derecho</span></label>
                <select id="pcs-area" class="form-control" formControlName="areaDerechoId" (change)="alCambiarArea()">
                  <option value="">Sin definir</option>
                  @for (a of estado.areas(); track a.id) { <option [value]="a.id">{{ a.nombre }}</option> }
                </select></div>
              <div class="form-group"><label class="form-label" for="pcs-tipo"><i-lucide name="tag" [size]="16"></i-lucide><span>Tipo de caso</span></label>
                <select id="pcs-tipo" class="form-control" formControlName="tipoCasoId">
                  <option value="">Sin definir</option>
                  @for (t of tiposFiltrados(); track t.id) { <option [value]="t.id">{{ t.nombre }}</option> }
                </select></div>
              <div class="form-group"><label class="form-label" for="pcs-prio"><i-lucide name="alert-circle" [size]="16"></i-lucide><span>Prioridad</span></label>
                <select id="pcs-prio" class="form-control" formControlName="prioridad">
                  <option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option>
                </select></div>
              <div class="form-group"><label class="form-label" for="pcs-juz"><i-lucide name="scale" [size]="16"></i-lucide><span>Juzgado</span></label>
                <input id="pcs-juz" class="form-control" formControlName="juzgado" autocomplete="off" /></div>
              <div class="form-group"><label class="form-label" for="pcs-nurej"><i-lucide name="hash" [size]="16"></i-lucide><span>NUREJ</span></label>
                <input id="pcs-nurej" class="form-control" formControlName="nurej" autocomplete="off" /></div>
            </form>
          }
          @case ('omitir') {
            <div class="alert alert-warning" role="alert"><i-lucide name="alert-triangle" [size]="16"></i-lucide>
              <span>Si omites el caso, el documento y su análisis se descartarán; solo se guardará el cliente.</span></div>
          }
        }
      }
    </section>
  `
})
export class PasoCasoComponent {
  readonly estado = inject(PasosAdmisionEstado);
  private casosService = inject(CasosService);
  private fb = inject(FormBuilder).nonNullable;

  readonly modo = signal<Modo>('');
  readonly casoId = signal('');
  readonly casos = this.estado.casosCliente;
  readonly form = this.fb.group({
    titulo: ['', [Validators.required, Validators.minLength(4)]],
    descripcion: [''],
    areaDerechoId: [''],
    tipoCasoId: [''],
    prioridad: ['media'],
    juzgado: [''],
    nurej: ['']
  });
  private readonly valor = toSignal(this.form.valueChanges.pipe(startWith(null), map(() => this.form.getRawValue())), { requireSync: true });
  readonly tiposFiltrados = computed(() => this.estado.tiposDelArea(this.valor().areaDerechoId));
  private readonly clienteExistente = computed(() => {
    const c = this.estado.cliente();
    return c?.modo === 'existente' ? c.clienteId : '';
  });

  constructor() {
    // Casos del cliente elegido: los del candidato ya vienen en la propuesta; los de otro cliente se piden aparte.
    toObservable(this.clienteExistente).pipe(
      switchMap((id) => {
        const p = this.estado.propuesta();
        if (!id) return of<CasoOpcion[]>([]);
        if (p?.candidatos?.cliente?.id === id) return of<CasoOpcion[]>(p.candidatos.casos);
        return this.casosService.getCasos({ clienteId: id }).pipe(
          map((l): CasoOpcion[] => l.filter((c) => !CERRADOS.includes(c.estado)).map((c) => ({ id: c.id, codigoCaso: c.codigoCaso, titulo: c.titulo, estado: c.estado, tipoCaso: c.tipoCaso?.nombre ?? null }))),
          catchError(() => of<CasoOpcion[]>([]))
        );
      })
    ).subscribe((l) => {
      this.casos.set(l);
      if (this.modo() === 'existente') this.modo.set('');
      this.casoId.set('');
    });
    effect(() => {
      const p = this.estado.propuesta();
      if (!p) return;
      untracked(() => this.form.reset({ titulo: p.caso.titulo, descripcion: p.caso.descripcion, areaDerechoId: p.caso.areaDerechoId ?? '',
        tipoCasoId: p.caso.tipoCasoId ?? '', prioridad: p.caso.prioridad || 'media', juzgado: p.caso.juzgado ?? '', nurej: p.caso.nurej ?? '' }));
    });
    effect(() => {
      const m = this.modo();
      const id = this.casoId();
      const v = this.valor();
      const hayCliente = !!this.estado.cliente();
      untracked(() => this.estado.caso.set(hayCliente ? this.decision(m, id, v) : null));
    });
  }

  alCambiarArea(): void {
    if (!this.tiposFiltrados().some((t) => t.id === this.valor().tipoCasoId)) this.form.patchValue({ tipoCasoId: '' });
  }

  valorDe(evento: Event): string {
    return (evento.target as HTMLSelectElement).value;
  }

  private decision(m: Modo, casoId: string, v: ValoresCaso): PasoCaso | null {
    if (m === 'omitir') return { modo: 'omitir' };
    if (m === 'existente') return casoId ? { modo: 'existente', casoId } : null;
    if (m !== 'nuevo' || v.titulo.trim().length < 4) return null;
    const datos: CasoConfirmar = { titulo: v.titulo.trim() };
    const extras: Partial<CasoConfirmar> = { descripcion: texto(v.descripcion), areaDerechoId: v.areaDerechoId || undefined, tipoCasoId: v.tipoCasoId || undefined,
      prioridad: v.prioridad || undefined, juzgado: texto(v.juzgado), nurej: texto(v.nurej) };
    return { modo: 'nuevo', datos: Object.assign(datos, Object.fromEntries(Object.entries(extras).filter(([, x]) => x !== undefined))) };
  }
}
