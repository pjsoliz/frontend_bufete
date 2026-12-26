import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, switchMap, tap } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AbogadosService, Abogado } from '../../core/services/abogados.service';
import { AuthService } from '../../core/services/auth.service';
import { MiDesempeno, NivelRecomendacion, ReportesService } from '../../core/services/reportes.service';
import { parsearFecha } from '../../core/utils/fechas';
import { SerieGrafica } from '../../core/utils/graficas';
import { GraficaComponent } from '../../shared/grafica/grafica.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { EstadoFicha, tamanoFicha, tituloFicha } from '../../shared/modal/estado-ficha';
import { TarjetaMetricaComponent } from '../../shared/tarjeta-metrica/tarjeta-metrica.component';
import { DesempenoPrioridadesComponent } from './desempeno-prioridades.component';
import { CitaDetalleComponent } from '../citas/cita-detalle/cita-detalle.component';
import { CitaFormComponent } from '../citas/cita-form/cita-form.component';

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const ICONO_NIVEL: Record<NivelRecomendacion, string> = { info: 'info', atencion: 'alert-circle', alerta: 'alert-triangle' };

function etiquetaMes(mes: string): string {
  const [anio, numero] = mes.split('-').map(Number);
  return `${MESES_CORTOS[(numero || 1) - 1]} ${String(anio).slice(2)}`;
}

function capitalizar(texto: string): string {
  const limpio = texto.replace(/_/g, ' ');
  return limpio.charAt(0).toUpperCase() + limpio.slice(1).toLowerCase();
}

@Component({
  standalone: true,
  selector: 'app-desempeno',
  imports: [DatePipe, FormsModule, RouterLink, LucideAngularModule, GraficaComponent, TarjetaMetricaComponent, ModalComponent, DesempenoPrioridadesComponent, CitaDetalleComponent, CitaFormComponent],
  templateUrl: './desempeno.component.html',
  styleUrl: './desempeno.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DesempenoComponent implements OnInit {
  private reportes = inject(ReportesService);
  private abogadosService = inject(AbogadosService);
  private auth = inject(AuthService);

  private readonly peticion$ = new Subject<void>();
  readonly esAdmin = this.auth.isAdmin();
  readonly periodos = [3, 6, 12];
  readonly meses = signal(6);
  readonly abogados = signal<Abogado[]>([]);
  readonly abogadoId = signal('');
  readonly datos = signal<MiDesempeno | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly ficha = signal<EstadoFicha | null>(null);
  readonly tituloModal = computed(() => tituloFicha(this.ficha(), 'cita', 'la'));
  readonly tamanoModal = computed(() => tamanoFicha(this.ficha()));

  readonly etiquetasMes = computed(() => (this.datos()?.citasPorMes ?? []).map(m => etiquetaMes(m.mes)));
  readonly serieCitas = computed<SerieGrafica[]>(() => {
    const meses = this.datos()?.citasPorMes ?? [];
    return [
      { nombre: 'Atendidas', datos: meses.map(m => m.atendidas), tono: 'marino' },
      { nombre: 'Otras', datos: meses.map(m => Math.max(m.total - m.atendidas - m.canceladas, 0)), tono: 'acero-claro' },
      { nombre: 'Canceladas', datos: meses.map(m => m.canceladas), tono: 'peligro' }
    ];
  });
  readonly hayCitas = computed(() => (this.datos()?.citasPorMes ?? []).some(m => m.total > 0));
  readonly etiquetasEstado = computed(() => (this.datos()?.casosPorEstado ?? []).map(e => capitalizar(e.estado)));
  readonly serieEstado = computed<SerieGrafica[]>(() => [{ nombre: 'Casos', datos: (this.datos()?.casosPorEstado ?? []).map(e => e.total) }]);
  readonly etiquetasArea = computed(() => (this.datos()?.casosPorArea ?? []).map(t => t.area));
  readonly serieArea = computed<SerieGrafica[]>(() => [{ nombre: 'Casos', datos: (this.datos()?.casosPorArea ?? []).map(t => t.total) }]);
  readonly tasa = computed(() => {
    const t = this.datos()?.resumen.tasaAsistencia;
    return t === null || t === undefined ? 'Sin datos' : `${Math.round(t * 100)}%`;
  });
  readonly proximas = computed(() => (this.datos()?.proximasCitas ?? []).map(c => ({ ...c, dia: parsearFecha(c.fecha, c.hora) })));
  readonly totalIa = computed(() => {
    const ia = this.datos()?.resumen.usoIa;
    return ia ? ia.analisis + ia.borradores + ia.revisiones : 0;
  });

  constructor() {
    // switchMap cancela la petición anterior si el usuario cambia de abogado o de periodo.
    this.peticion$.pipe(
      tap(() => { this.cargando.set(true); this.error.set(''); }),
      switchMap(() => this.reportes.getMiDesempeno(this.meses(), this.esAdmin ? this.abogadoId() : undefined).pipe(
        catchError((e: HttpErrorResponse) => {
          this.datos.set(null);
          this.error.set(e.status === 404 ? 'No se encontró al abogado seleccionado.' : e.status === 400 ? 'Los parámetros del periodo no son válidos.' : 'No se pudieron cargar las métricas.');
          this.cargando.set(false);
          return EMPTY;
        })
      )),
      takeUntilDestroyed()
    ).subscribe(d => { this.datos.set(d); this.cargando.set(false); });
  }

  ngOnInit(): void {
    if (!this.esAdmin) { this.cargar(); return; }
    this.abogadosService.getAbogados().subscribe({
      next: (lista) => {
        const activos = lista.filter(a => a.activo);
        this.abogados.set(activos);
        if (activos.length === 0) { this.cargando.set(false); return; }
        this.abogadoId.set(activos[0].id);
        this.cargar();
      },
      error: () => { this.error.set('No se pudo cargar la lista de abogados.'); this.cargando.set(false); }
    });
  }

  cambiarPeriodo(valor: number): void {
    this.meses.set(valor);
    this.cargar();
  }

  cambiarAbogado(id: string): void {
    this.abogadoId.set(id);
    this.cargar();
  }

  cargar(): void { this.peticion$.next(); }

  iconoNivel(nivel: NivelRecomendacion): string { return ICONO_NIVEL[nivel]; }
  esRutaInterna(enlace: string | null): boolean { return !!enlace && enlace.startsWith('/'); }

  verCita(id: string): void { this.ficha.set({ modo: 'ver', id }); }
  cerrarFicha(): void { this.ficha.set(null); }
  alCambiar(): void { this.ficha.set(null); this.cargar(); }
}
