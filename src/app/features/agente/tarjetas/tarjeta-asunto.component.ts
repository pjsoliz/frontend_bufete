import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin, map, startWith, switchMap, takeWhile, timer } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { environment } from '../../../../environments/environment';
import { AdmisionesService } from '../../../core/services/admisiones.service';
import { AdmisionDetalle, CasoConfirmar, CitaConfirmar, ConfirmarTodo, ConfirmarTodoRespuesta, DuplicadoCliente, PropuestaAdmision } from '../../../core/models/admision.model';
import { mensajeErrorAdmision } from '../../../core/utils/admision-errores';
import { mensajeErrorTarea } from '../../../core/utils/ia-errores';

interface Item { id: string; nombre: string; }
interface TipoItem extends Item { areaDerechoId: string; activo: boolean; }

const SONDEO_MS = 2000;
const MAX_SONDEOS = 90;
const texto = (v: string): string | undefined => (v.trim() ? v.trim() : undefined);

/**
 * Tarjeta compacta «Crear asunto»: tras analizar el documento muestra cliente, caso y cita en un solo resumen
 * editable y los crea con un clic (`confirmar-todo`). Sin asistente de pasos.
 */
@Component({
  standalone: true,
  selector: 'app-tarjeta-asunto',
  imports: [ReactiveFormsModule, LucideAngularModule],
  templateUrl: './tarjeta-asunto.component.html',
  styleUrls: ['./tarjeta.css', './tarjeta-asunto.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TarjetaAsuntoComponent implements OnInit {
  private admisiones = inject(AdmisionesService);
  private http = inject(HttpClient);
  private router = inject(Router);
  private fb = inject(FormBuilder).nonNullable;
  private destroyRef = inject(DestroyRef);

  readonly admisionId = input.required<string>();
  readonly detalle = signal<AdmisionDetalle | null>(null);
  readonly propuesta = signal<PropuestaAdmision | null>(null);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly creado = signal<ConfirmarTodoRespuesta | null>(null);
  readonly areas = signal<Item[]>([]);
  readonly tipos = signal<TipoItem[]>([]);
  readonly duplicados = signal<Partial<Record<number, DuplicadoCliente[]>>>({});
  readonly existente = signal<DuplicadoCliente | null>(null);

  readonly form = this.fb.group({
    parte: [0],
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    telefono: [''],
    email: [''],
    titulo: ['', [Validators.required, Validators.minLength(4)]],
    descripcion: [''],
    areaDerechoId: [''],
    tipoCasoId: [''],
    crearCita: [false],
    fecha: [''],
    hora: [''],
    motivo: ['']
  });
  private readonly valor = toSignal(this.form.valueChanges.pipe(startWith(null), map(() => this.form.getRawValue())), { requireSync: true });
  readonly partes = computed(() => this.propuesta()?.partes ?? []);
  readonly tiposFiltrados = computed(() => this.tipos().filter((t) => t.activo && t.areaDerechoId === this.valor().areaDerechoId));
  readonly duplicadosParte = computed(() => this.duplicados()[this.valor().parte] ?? []);
  readonly conCita = computed(() => this.valor().crearCita);
  readonly analizando = computed(() => !this.propuesta() && !this.error());
  readonly listo = computed(() => {
    const v = this.valor();
    const cliente = !!this.existente() || v.nombre.trim().length >= 3;
    return cliente && v.titulo.trim().length >= 4 && (!v.crearCita || (!!v.fecha && !!v.hora));
  });

  ngOnInit(): void {
    this.cargarCatalogos();
    timer(0, SONDEO_MS).pipe(
      switchMap(() => this.admisiones.obtener(this.admisionId())),
      takeWhile((d) => d.ultimaTarea?.estado === 'en_cola' || d.ultimaTarea?.estado === 'procesando' || !d.ultimaTarea, true),
      takeWhile((_, i) => i < MAX_SONDEOS, true),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (d) => this.alActualizar(d),
      error: (err: HttpErrorResponse) => this.error.set(err.status === 404 ? 'Este asunto ya se creó o se descartó.' : 'No se pudo cargar el asunto.')
    });
  }

  private alActualizar(d: AdmisionDetalle): void {
    this.detalle.set(d);
    const t = d.ultimaTarea;
    if (t?.estado === 'fallida') this.error.set(mensajeErrorTarea(t.errorCodigo));
    else if (t?.estado === 'completada' && !this.propuesta()) this.cargarPropuesta();
  }

  private cargarPropuesta(): void {
    this.admisiones.propuesta(this.admisionId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        const probable = p.partes.findIndex((x) => x.esClienteProbable);
        const idx = p.parteCliente ?? (probable >= 0 ? probable : 0);
        this.propuesta.set(p);
        if (p.parteCliente !== null) this.duplicados.set({ [p.parteCliente]: p.duplicados });
        this.form.patchValue({ titulo: p.caso.titulo, descripcion: p.caso.descripcion, areaDerechoId: p.caso.areaDerechoId ?? '', tipoCasoId: p.caso.tipoCasoId ?? '',
          crearCita: !!p.cita, fecha: p.cita?.fechaSugerida ?? '', hora: (p.cita?.horaSugerida ?? '').slice(0, 5), motivo: p.cita?.descripcion ?? '' });
        this.elegirParte(idx);
      },
      error: (err: HttpErrorResponse) => this.error.set(mensajeErrorAdmision(err))
    });
  }

  private cargarCatalogos(): void {
    forkJoin({
      areas: this.http.get<Item[]>(`${environment.apiUrl}/areas-derecho`),
      tipos: this.http.get<TipoItem[]>(`${environment.apiUrl}/tipos-caso`, { params: { activo: 'true' } })
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ areas, tipos }) => {
        this.areas.set(areas);
        this.tipos.set(tipos);
      },
      error: () => undefined // los catálogos son opcionales
    });
  }

  /** Cambia la parte que será el cliente principal y avisa si el servidor ve un cliente parecido. */
  elegirParte(i: number): void {
    const p = this.propuesta();
    if (!p) return;
    const parte = p.partes[i];
    this.existente.set(null);
    this.form.patchValue({
      parte: i,
      nombre: parte ? parte.nombre : p.cliente.nombreCompleto,
      telefono: (parte ? parte.telefono : p.cliente.telefono) ?? '',
      email: (parte ? parte.correo : p.cliente.email) ?? ''
    });
    if (this.duplicados()[i] !== undefined || p.partes.length === 0) return;
    this.admisiones.propuesta(this.admisionId(), i).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => this.duplicados.update((d) => ({ ...d, [i]: r.duplicados })),
      error: () => this.duplicados.update((d) => ({ ...d, [i]: [] }))
    });
  }

  alElegirParte(evento: Event): void {
    this.elegirParte(Number((evento.target as HTMLSelectElement).value));
  }

  alCambiarArea(): void {
    if (!this.tiposFiltrados().some((t) => t.id === this.valor().tipoCasoId)) this.form.patchValue({ tipoCasoId: '' });
  }

  usarExistente(d: DuplicadoCliente | null): void {
    this.existente.set(d);
  }

  crearTodo(): void {
    const p = this.propuesta();
    if (!p || !this.listo() || this.enviando()) return;
    const v = this.valor();
    const existente = this.existente();
    const nuevo: { nombreCompleto: string; telefono?: string; email?: string } = { nombreCompleto: v.nombre.trim() };
    if (texto(v.telefono)) nuevo.telefono = texto(v.telefono);
    if (texto(v.email)) nuevo.email = texto(v.email);
    const caso: CasoConfirmar = { titulo: v.titulo.trim(), prioridad: p.caso.prioridad || undefined };
    const extras: Partial<CasoConfirmar> = { descripcion: texto(v.descripcion), areaDerechoId: v.areaDerechoId || undefined, tipoCasoId: v.tipoCasoId || undefined,
      juzgado: p.caso.juzgado ?? undefined, nurej: p.caso.nurej ?? undefined };
    Object.assign(caso, Object.fromEntries(Object.entries(extras).filter(([, x]) => x !== undefined)));
    const cuerpo: ConfirmarTodo = { cliente: existente ? { id: existente.id } : { nuevo }, caso };
    if (v.crearCita) {
      const cita: CitaConfirmar = { fecha: v.fecha, hora: v.hora, urgencia: p.cita?.urgencia ?? 'media' };
      if (texto(v.motivo)) cita.descripcion = texto(v.motivo);
      if (p.cita?.tipoCitaId) cita.tipoCitaId = p.cita.tipoCitaId;
      cuerpo.cita = cita;
    }
    this.enviando.set(true);
    this.error.set(null);
    this.admisiones.confirmarTodo(this.admisionId(), cuerpo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this.enviando.set(false);
        this.creado.set(r);
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        const codigo = (err.error as { codigo?: string } | null)?.codigo;
        this.error.set(err.status === 409 && codigo === 'cita_no_disponible'
          ? 'Ese horario no está disponible. No se creó nada: elige otra fecha u hora.'
          : mensajeErrorAdmision(err));
      }
    });
  }

  abrirCaso(id: string): void {
    this.router.navigate(['/casos', id]);
  }
}
