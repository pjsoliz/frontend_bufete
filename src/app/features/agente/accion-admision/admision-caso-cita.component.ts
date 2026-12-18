import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, input, output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin, map, startWith } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { environment } from '../../../../environments/environment';
import { CasoConfirmar, CitaConfirmar, PropuestaAdmision } from '../../../core/models/admision.model';

export interface CasoYCita {
  caso: CasoConfirmar;
  cita?: CitaConfirmar;
}

interface Item { id: string; nombre: string; }
interface TipoItem extends Item { areaDerechoId: string; activo: boolean; }

const opcional = (v: string): string | undefined => (v.trim() ? v.trim() : undefined);

/** Datos editables del caso y de la cita sugerida (con opción de no crear cita). */
@Component({
  standalone: true,
  selector: 'app-admision-caso-cita',
  imports: [ReactiveFormsModule, LucideAngularModule],
  templateUrl: './admision-caso-cita.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdmisionCasoCitaComponent implements OnInit {
  private fb = inject(FormBuilder).nonNullable;
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);

  readonly propuesta = input.required<PropuestaAdmision>();
  readonly cambio = output<CasoYCita | null>();

  readonly areas = signal<Item[]>([]);
  readonly tipos = signal<TipoItem[]>([]);
  readonly area = signal('');
  readonly tiposFiltrados = computed(() => this.tipos().filter((t) => t.activo && t.areaDerechoId === this.area()));

  readonly form = this.fb.group({
    titulo: ['', [Validators.required, Validators.minLength(4)]],
    descripcion: [''],
    areaDerechoId: [''],
    tipoCasoId: [''],
    prioridad: ['media'],
    juzgado: [''],
    nurej: [''],
    crearCita: [false],
    fecha: [''],
    hora: [''],
    citaDescripcion: [''],
    urgencia: ['media']
  });
  private readonly valor = toSignal(this.form.valueChanges.pipe(startWith(this.form.getRawValue()), map(() => this.form.getRawValue())), { requireSync: true });
  readonly conCita = computed(() => this.valor().crearCita);
  readonly resultado = computed<CasoYCita | null>(() => {
    const v = this.valor();
    if (v.titulo.trim().length < 4) return null;
    if (v.crearCita && (!v.fecha || !v.hora)) return null;
    const caso: CasoConfirmar = { titulo: v.titulo.trim() };
    const extras: Partial<CasoConfirmar> = {
      descripcion: opcional(v.descripcion), areaDerechoId: v.areaDerechoId || undefined, tipoCasoId: v.tipoCasoId || undefined,
      prioridad: v.prioridad || undefined, juzgado: opcional(v.juzgado), nurej: opcional(v.nurej)
    };
    Object.assign(caso, Object.fromEntries(Object.entries(extras).filter(([, x]) => x !== undefined)));
    if (!v.crearCita) return { caso };
    const cita: CitaConfirmar = { fecha: v.fecha, hora: v.hora, urgencia: v.urgencia };
    const d = opcional(v.citaDescripcion);
    if (d) cita.descripcion = d;
    const tipoCitaId = this.propuesta().cita?.tipoCitaId;
    if (tipoCitaId) cita.tipoCitaId = tipoCitaId;
    return { caso, cita };
  });

  constructor() {
    effect(() => this.cambio.emit(this.resultado()));
    this.form.controls.areaDerechoId.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((a) => {
      this.area.set(a);
      if (!this.tiposFiltrados().some((t) => t.id === this.form.controls.tipoCasoId.value)) this.form.controls.tipoCasoId.setValue('');
    });
  }

  ngOnInit(): void {
    const p = this.propuesta();
    this.form.patchValue({
      titulo: p.caso.titulo, descripcion: p.caso.descripcion, prioridad: p.caso.prioridad,
      juzgado: p.caso.juzgado ?? '', nurej: p.caso.nurej ?? '',
      crearCita: !!p.cita, fecha: p.cita?.fechaSugerida ?? '', hora: (p.cita?.horaSugerida ?? '').slice(0, 5),
      citaDescripcion: p.cita?.descripcion ?? '', urgencia: p.cita?.urgencia ?? 'media'
    });
    forkJoin({
      areas: this.http.get<Item[]>(`${environment.apiUrl}/areas-derecho`),
      tipos: this.http.get<TipoItem[]>(`${environment.apiUrl}/tipos-caso`, { params: { activo: 'true' } })
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ areas, tipos }) => {
        this.areas.set(areas);
        this.tipos.set(tipos);
        this.form.patchValue({ areaDerechoId: p.caso.areaDerechoId ?? '' });
        this.area.set(p.caso.areaDerechoId ?? '');
        this.form.patchValue({ tipoCasoId: p.caso.tipoCasoId ?? '' });
      },
      error: () => undefined // los catálogos son opcionales
    });
  }
}
