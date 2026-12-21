import { Component, DestroyRef, OnInit, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subject, catchError, map, of, switchMap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { TarjetaMetricaComponent } from '../../../shared/tarjeta-metrica/tarjeta-metrica.component';
import { EstadoFicha, tituloFicha, tamanoFicha } from '../../../shared/modal/estado-ficha';
import { CitaDetalleComponent } from '../cita-detalle/cita-detalle.component';
import { CitaFormComponent } from '../cita-form/cita-form.component';
import { AgendaGrillaComponent } from '../agenda/agenda-grilla.component';
import { AgendaMesComponent } from '../agenda/agenda-mes.component';
import { BloqueoFormComponent } from '../agenda/bloqueo-form.component';
import { CitasTablaComponent } from '../agenda/citas-tabla.component';
import { CitasService, Cita } from '../../../core/services/citas.service';
import { BloqueosService } from '../../../core/services/bloqueos.service';
import { AbogadosService, Abogado } from '../../../core/services/abogados.service';
import { AuthService } from '../../../core/services/auth.service';
import { SwalService } from '../../../core/services/swal.service';
import { Bloqueo } from '../../../core/models/bloqueo.model';
import { hoyBolivia, normalizarFecha, parsearFecha } from '../../../core/utils/fechas';
import { VistaAgenda, diasDeSemana, esFinDeSemana, moverAncla, rangoVisible, sumarDias, lunesDe, tituloRango } from '../../../core/utils/agenda';

interface Precarga { fecha?: string; hora?: string }

/** Agenda de citas: semana (por defecto), mes, día y lista, con bloqueos de horario del abogado. */
@Component({
  standalone: true,
  selector: 'app-citas-list',
  imports: [
    FormsModule, LucideAngularModule, ModalComponent, TarjetaMetricaComponent, CitaDetalleComponent, CitaFormComponent,
    AgendaGrillaComponent, AgendaMesComponent, BloqueoFormComponent, CitasTablaComponent
  ],
  templateUrl: './citas-list.component.html',
  styleUrls: ['../agenda/agenda-eventos.css', './citas-list.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CitasListComponent implements OnInit {
  private readonly citasService = inject(CitasService);
  private readonly bloqueosService = inject(BloqueosService);
  private readonly abogadosService = inject(AbogadosService);
  private readonly swal = inject(SwalService);
  private readonly destroyRef = inject(DestroyRef);
  readonly esAdmin = inject(AuthService).isAdmin();

  /** «Hoy» en Bolivia; se recalcula cada minuto y al volver a «Hoy» para no quedar fijo si la pestaña queda abierta. */
  readonly hoy = signal(hoyBolivia());
  readonly vistas: { valor: VistaAgenda; texto: string }[] = [
    { valor: 'semana', texto: 'Semana' }, { valor: 'mes', texto: 'Mes' }, { valor: 'dia', texto: 'Día' }, { valor: 'lista', texto: 'Lista' }
  ];
  readonly leyenda = [
    { clase: 'ev-pendiente', texto: 'Pendiente' }, { clase: 'ev-confirmada', texto: 'Confirmada' }, { clase: 'ev-completada', texto: 'Completada' },
    { clase: 'ev-audiencia', texto: 'Audiencia' }, { clase: 'ev-cancelada', texto: 'Cancelada' }
  ];

  private readonly pantalla = window.matchMedia('(max-width: 719px)');
  readonly vista = signal<VistaAgenda>(this.pantalla.matches ? 'dia' : 'semana');
  readonly ancla = signal(this.hoy());
  readonly verFinde = signal(false);
  readonly citas = signal<Cita[]>([]);
  readonly bloqueos = signal<Bloqueo[]>([]);
  readonly abogados = signal<Abogado[]>([]);
  readonly abogadoSel = signal('');
  readonly loading = signal(true);

  readonly ficha = signal<EstadoFicha | null>(null);
  readonly precarga = signal<Precarga>({});
  readonly bloqueando = signal(false);
  readonly bloqueoVer = signal<Bloqueo | null>(null);
  readonly tituloModal = computed(() => tituloFicha(this.ficha(), 'cita', 'la'));
  readonly tamanoModal = computed(() => tamanoFicha(this.ficha()));

  private readonly pedirBloqueos = new Subject<{ desde: string; hasta: string; abogadoId: string }>();
  private readonly pedirCitas = new Subject<{ fechaInicio: string; fechaFin: string; abogadoId?: string } | undefined>();

  /** Citas del abogado elegido (el backend ya limita a cada abogado; el admin las filtra aquí). */
  readonly citasAbogado = computed(() => {
    const abogado = this.abogadoSel();
    return abogado ? this.citas().filter(c => c.abogado.id === abogado) : this.citas();
  });
  readonly rango = computed(() => rangoVisible(this.vista(), this.ancla(), true));
  /** Índice fecha → citas, calculado una sola vez por cambio de datos. */
  readonly citasPorFecha = computed(() => {
    const mapa = new Map<string, Cita[]>();
    for (const c of this.citasAbogado()) {
      const f = normalizarFecha(c.fecha);
      const lista = mapa.get(f);
      if (lista) lista.push(c); else mapa.set(f, [c]);
    }
    return mapa;
  });
  private citasDe(desde: string, hasta: string): Cita[] {
    const lista: Cita[] = [];
    for (let f = desde; f <= hasta; f = sumarDias(f, 1)) lista.push(...(this.citasPorFecha().get(f) ?? []));
    return lista;
  }
  readonly citasRango = computed(() => this.citasDe(this.rango().desde, this.rango().hasta));
  /** El fin de semana se muestra si el usuario lo pide o si hay citas esos días. */
  readonly conFinde = computed(() => this.verFinde() || this.citasRango().some(c => esFinDeSemana(normalizarFecha(c.fecha))));
  readonly dias = computed(() => (this.vista() === 'dia' ? [this.ancla()] : diasDeSemana(this.ancla(), this.conFinde())));
  readonly titulo = computed(() => tituloRango(this.vista(), this.ancla(), this.conFinde()));

  readonly citasHoy = computed(() => (this.citasPorFecha().get(this.hoy()) ?? []).filter(c => c.estado !== 'cancelada').length);
  readonly citasSemana = computed(() => {
    const lunes = lunesDe(this.hoy());
    return this.citasDe(lunes, sumarDias(lunes, 6)).filter(c => c.estado !== 'cancelada').length;
  });
  readonly pendientes = computed(() => this.citasAbogado().filter(c => c.estado === 'pendiente').length);

  ngOnInit(): void {
    const reloj = setInterval(() => this.hoy.set(hoyBolivia()), 60_000);
    const alCambiarPantalla = (e: MediaQueryListEvent): void => { if (e.matches && this.vista() === 'semana') this.cambiarVista('dia'); };
    this.pantalla.addEventListener('change', alCambiarPantalla);
    this.destroyRef.onDestroy(() => { clearInterval(reloj); this.pantalla.removeEventListener('change', alCambiarPantalla); });

    this.pedirBloqueos.pipe(
      switchMap(p => this.bloqueosService.getBloqueos(p.desde, p.hasta, p.abogadoId || undefined).pipe(
        map(lista => ({ lista })),
        catchError(() => of({ lista: null }))
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(({ lista }) => {
      if (lista) { this.bloqueos.set(lista); return; }
      this.bloqueos.set([]);
      this.swal.error('Bloqueos no disponibles', 'No se pudieron cargar los bloqueos de horario. Intenta de nuevo.');
    });

    this.pedirCitas.pipe(
      switchMap(filtro => this.citasService.getCitas(filtro).pipe(
        map(lista => ({ lista })),
        catchError(() => of({ lista: null }))
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(({ lista }) => {
      this.loading.set(false);
      if (lista) this.citas.set(lista);
      else this.swal.error('Error de carga', 'Verifica la conexión con el servidor.');
    });

    if (this.esAdmin) {
      this.abogadosService.getAbogados().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: lista => {
          this.abogados.set(lista);
          if (this.vista() !== 'lista' && lista.length) this.abogadoSel.set(lista[0].id);
          this.recargar();
        },
        error: () => { this.swal.error('Error de carga', 'No se pudo cargar la lista de abogados.'); this.recargar(); }
      });
    } else {
      this.recargar();
    }
  }

  /** Lista: todas las citas. Agenda: solo el rango visible (más la semana de hoy para las métricas) y los bloqueos del abogado. */
  recargar(): void {
    this.cargarCitas();
    this.cargarBloqueos();
  }

  cargarCitas(): void {
    const abogadoId = this.esAdmin ? this.abogadoSel() || undefined : undefined;
    if (this.vista() === 'lista') { this.pedirCitas.next(undefined); return; }
    const lunes = lunesDe(this.hoy());
    const { desde, hasta } = this.rango();
    this.pedirCitas.next({ fechaInicio: desde < lunes ? desde : lunes, fechaFin: hasta > sumarDias(lunes, 6) ? hasta : sumarDias(lunes, 6), abogadoId });
  }

  cargarBloqueos(): void {
    if (this.vista() === 'lista') return;
    // Un admin sin abogado elegido no tiene agenda que mostrar: no se piden bloqueos de nadie.
    if (this.esAdmin && !this.abogadoSel()) { this.bloqueos.set([]); return; }
    this.pedirBloqueos.next({ ...this.rango(), abogadoId: this.esAdmin ? this.abogadoSel() : '' });
  }

  cambiarVista(v: VistaAgenda): void {
    this.vista.set(v);
    if (this.esAdmin && v !== 'lista' && !this.abogadoSel() && this.abogados().length) this.abogadoSel.set(this.abogados()[0].id);
    this.recargar();
  }

  irHoy(): void { this.hoy.set(hoyBolivia()); this.ancla.set(this.hoy()); this.recargar(); }
  mover(sentido: 1 | -1): void { this.ancla.set(moverAncla(this.vista(), this.ancla(), sentido)); this.recargar(); }
  abrirDia(fecha: string): void { this.ancla.set(fecha); this.cambiarVista('dia'); }
  cambiarAbogado(id: string): void { this.abogadoSel.set(id); this.recargar(); }
  alternarFinde(): void { this.verFinde.update(v => !v); this.recargar(); }

  nuevaCita(p: Precarga = {}): void { this.precarga.set(p); this.ficha.set({ modo: 'nuevo' }); }
  verDetalle(id: string): void { this.ficha.set({ modo: 'ver', id }); }
  editarCita(id: string): void { this.ficha.set({ modo: 'editar', id }); }
  cerrarFicha(): void { this.ficha.set(null); }
  /** Tras guardar o cancelar desde el modal: se cierra y se recarga. */
  alCambiar(): void { this.ficha.set(null); this.cargarCitas(); }

  alBloquear(): void { this.bloqueando.set(false); this.swal.toast('Horario bloqueado'); this.recargar(); }

  quitarBloqueo(b: Bloqueo): void {
    this.swal.confirmDelete('¿Quitar el bloqueo?', 'Las franjas volverán a estar disponibles para citas.').then(ok => {
      if (!ok) return;
      this.bloqueosService.eliminar(b.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => { this.bloqueoVer.set(null); this.swal.toast('Bloqueo eliminado'); this.cargarBloqueos(); },
        error: () => this.swal.error('Error', 'No se pudo quitar el bloqueo')
      });
    });
  }

  fechaLarga(iso: string): string {
    return parsearFecha(iso).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
}
