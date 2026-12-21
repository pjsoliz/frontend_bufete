import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { EMPTY, Subject, catchError, switchMap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { CasosService, EstadoCaso } from '../../../core/services/casos.service';
import { SwalService } from '../../../core/services/swal.service';
import { AvanzarEtapaDto, ControlProcesal, NuevaActuacion } from '../../../core/models/control-procesal.model';
import { fechaRelativa, parsearFecha } from '../../../core/utils/fechas';
import { TarjetaMetricaComponent } from '../../../shared/tarjeta-metrica/tarjeta-metrica.component';
import { FlujoEtapasComponent } from './flujo-etapas.component';
import { DuracionEtapasComponent } from './duracion-etapas.component';
import { CarrilesActuacionesComponent } from './carriles-actuaciones.component';
import { NuevaActuacionComponent } from './nueva-actuacion.component';
import { AvanzarEtapaModalComponent } from './avanzar-etapa-modal.component';

const ESTADOS: { valor: EstadoCaso; etiqueta: string }[] = [
  { valor: 'en_evaluacion', etiqueta: 'En evaluación' },
  { valor: 'en_proceso', etiqueta: 'En proceso' },
  { valor: 'audiencia', etiqueta: 'Audiencia' },
  { valor: 'sentencia', etiqueta: 'Sentencia' },
  { valor: 'cerrado', etiqueta: 'Cerrado' },
  { valor: 'archivado', etiqueta: 'Archivado' }
];

function mensajeDe(e: unknown, porDefecto: string): string {
  const m = (e as HttpErrorResponse | null)?.error?.message as string | string[] | undefined;
  return (Array.isArray(m) ? m.join(', ') : m) || porDefecto;
}

/** Control procesal del caso: resumen, diagrama de etapas, duración, línea de tiempo por carriles y avance de etapa. */
@Component({
  standalone: true,
  selector: 'app-control-procesal',
  imports: [FormsModule, LucideAngularModule, TarjetaMetricaComponent, FlujoEtapasComponent, DuracionEtapasComponent,
    CarrilesActuacionesComponent, NuevaActuacionComponent, AvanzarEtapaModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './control-procesal.component.html',
  styleUrl: './control-procesal.component.css'
})
export class ControlProcesalComponent implements OnInit {
  private readonly casos = inject(CasosService);
  private readonly swal = inject(SwalService);

  readonly casoId = input.required<string>();
  readonly estadoCaso = input.required<EstadoCaso>();
  /** Avisa al padre de que el caso cambió (estado o etapa) para que refresque su encabezado. */
  readonly cambio = output<void>();

  readonly estados = ESTADOS;
  readonly control = signal<ControlProcesal | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly guardando = signal(false);
  readonly modalAbierto = signal(false);
  readonly estadoElegido = signal<EstadoCaso | null>(null);
  private readonly formulario = viewChild(NuevaActuacionComponent);

  readonly estadoActual = computed<string>(() => this.control()?.estado ?? this.estadoCaso());
  readonly cerrado = computed(() => this.estadoActual() === 'cerrado' || this.estadoActual() === 'archivado');
  readonly selectorEstado = computed<EstadoCaso>(() => this.estadoElegido() ?? this.estadoCaso());

  /** Motivo por el que no se puede avanzar; null si se puede. */
  readonly motivoBloqueo = computed<string | null>(() => {
    const c = this.control();
    if (this.cerrado()) return `El caso está ${this.estadoActual() === 'cerrado' ? 'cerrado' : 'archivado'}: no se puede avanzar de etapa.`;
    if (c && !c.siguiente) return 'El caso ya está en la última etapa.';
    return null;
  });

  private readonly recarga = new Subject<boolean>();

  /** Inicio del caso: fecha de la primera etapa con fecha. */
  readonly fechaInicioCaso = computed(() => this.control()?.etapas.find(e => e.fechaInicio)?.fechaInicio ?? null);
  /** Mínimo para avanzar: inicio de la etapa actual (o del caso). */
  readonly fechaMinAvance = computed(() => this.control()?.etapas.find(e => e.estado === 'actual')?.fechaInicio ?? this.fechaInicioCaso());

  constructor() {
    // switchMap cancela la petición anterior si llega una nueva.
    this.recarga.pipe(
      switchMap(silencioso => {
        if (!silencioso) this.cargando.set(true);
        this.error.set('');
        return this.casos.getControlProcesal(this.casoId()).pipe(
          catchError((e: HttpErrorResponse) => {
            this.cargando.set(false);
            const texto = e.status === 0
              ? 'El control procesal todavía no está disponible. Verifica que el servidor esté actualizado e inténtalo de nuevo.'
              : e.status === 404 ? 'El caso no existe o no tienes acceso.'
              : mensajeDe(e, 'No se pudo cargar el control procesal.');
            if (silencioso) this.swal.error('No se pudo actualizar la vista', texto);
            else this.error.set(texto);
            return EMPTY;
          })
        );
      }),
      takeUntilDestroyed()
    ).subscribe(c => { this.control.set(c); this.cargando.set(false); });
  }

  readonly ultima = computed(() => {
    const u = this.control()?.resumen.ultimaActuacion;
    return fechaRelativa(u ? parsearFecha(u).toISOString() : null);
  });

  ngOnInit(): void {
    this.cargar();
  }

  /** `silencioso`: recarga sin volver a mostrar el estado de carga (se conserva lo que ya se ve). */
  cargar(silencioso = false): void {
    this.recarga.next(silencioso);
  }

  guardarEstado(): void {
    const nuevo = this.selectorEstado();
    this.guardando.set(true);
    this.casos.updateEstado(this.casoId(), nuevo).subscribe({
      next: () => {
        this.guardando.set(false);
        this.estadoElegido.set(null);
        this.swal.toast('Estado del caso actualizado');
        this.cambio.emit();
        this.cargar(true);
      },
      error: (e: unknown) => { this.guardando.set(false); this.swal.error('Error', mensajeDe(e, 'No se pudo actualizar el estado.')); }
    });
  }

  avanzar(dto: AvanzarEtapaDto): void {
    this.guardando.set(true);
    this.casos.avanzarEtapa(this.casoId(), dto).subscribe({
      next: (c) => {
        this.control.set(c);
        this.guardando.set(false);
        this.modalAbierto.set(false);
        this.swal.toast('Etapa actualizada');
        this.cambio.emit();
      },
      error: (e: unknown) => { this.guardando.set(false); this.swal.error('No se pudo avanzar', mensajeDe(e, 'No se pudo avanzar de etapa.')); }
    });
  }

  registrar(a: NuevaActuacion): void {
    this.guardando.set(true);
    this.casos.addActuacion(this.casoId(), a.tipo, a.titulo, a.descripcion, a.ambito, a.fecha).subscribe({
      next: () => {
        this.guardando.set(false);
        this.formulario()?.limpiar();
        this.swal.toast('Actuación registrada en el expediente');
        this.cargar(true);
      },
      error: (e: unknown) => { this.guardando.set(false); this.swal.error('Error', mensajeDe(e, 'No se pudo registrar la actuación.')); }
    });
  }
}
