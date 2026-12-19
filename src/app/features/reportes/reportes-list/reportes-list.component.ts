import { Component, OnInit, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { forkJoin } from 'rxjs';
import { AbogadoSolicitado, AreaDerechoReporte, CasoSolicitado, EstadisticasMes, ReportesService } from '../../../core/services/reportes.service';
import { SerieGrafica, TonoGrafica } from '../../../core/utils/graficas';
import { GraficaComponent } from '../../../shared/grafica/grafica.component';
import { TarjetaMetricaComponent } from '../../../shared/tarjeta-metrica/tarjeta-metrica.component';

interface MesOpcion { valor: number; nombre: string; }
interface Conteo { nombre: string; total: number; }

const MESES: MesOpcion[] = [
  { valor: 1, nombre: 'Enero' }, { valor: 2, nombre: 'Febrero' }, { valor: 3, nombre: 'Marzo' },
  { valor: 4, nombre: 'Abril' }, { valor: 5, nombre: 'Mayo' }, { valor: 6, nombre: 'Junio' },
  { valor: 7, nombre: 'Julio' }, { valor: 8, nombre: 'Agosto' }, { valor: 9, nombre: 'Septiembre' },
  { valor: 10, nombre: 'Octubre' }, { valor: 11, nombre: 'Noviembre' }, { valor: 12, nombre: 'Diciembre' }
];

function capitalizar(texto: string): string {
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1).toLowerCase() : '';
}

function tonoEstado(estado: string): TonoGrafica | undefined {
  const e = estado.toLowerCase();
  if (e.includes('cancel')) return 'peligro';
  if (e.includes('complet')) return 'exito';
  if (e.includes('confirm')) return 'dorado';
  if (e.includes('program')) return 'acero';
  if (e.includes('pendiente')) return 'alerta';
  return 'pizarra';
}

function tonoUrgencia(urgencia: string): TonoGrafica {
  const u = urgencia.toLowerCase();
  if (u.includes('alta') || u.includes('urgent')) return 'peligro';
  if (u.includes('media') || u.includes('normal')) return 'alerta';
  return 'exito';
}

function mayor(conteos: Conteo[]): Conteo | null {
  return conteos.reduce<Conteo | null>((m, c) => (!m || c.total > m.total ? c : m), null);
}

@Component({
  standalone: true,
  imports: [FormsModule, LucideAngularModule, GraficaComponent, TarjetaMetricaComponent],
  selector: 'app-reportes-list',
  templateUrl: './reportes-list.component.html',
  styleUrls: ['./reportes-list.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReportesListComponent implements OnInit {
  private reportesService = inject(ReportesService);

  readonly loading = signal(true);
  readonly error = signal(false);
  readonly meses = MESES;
  readonly mes = signal(new Date().getMonth() + 1);
  readonly anio = signal(new Date().getFullYear());
  readonly anios = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

  private readonly estadisticas = signal<EstadisticasMes | null>(null);
  private readonly casos = signal<CasoSolicitado[]>([]);
  private readonly abogados = signal<AbogadoSolicitado[]>([]);
  private readonly areas = signal<AreaDerechoReporte[]>([]);

  readonly nombreMes = computed(() => MESES.find(m => m.valor === this.mes())?.nombre ?? '');
  readonly totalCitas = computed(() => this.estadisticas()?.totalCitas ?? 0);

  readonly porEstado = computed<Conteo[]>(() => (this.estadisticas()?.citasPorEstado ?? []).map(e => ({ nombre: capitalizar(e.estado), total: Number(e.total) })));
  readonly porOrigen = computed<Conteo[]>(() => (this.estadisticas()?.citasPorOrigen ?? []).map(o => ({ nombre: capitalizar(o.origen), total: Number(o.total) })));
  readonly porUrgencia = computed<Conteo[]>(() => (this.estadisticas()?.citasPorUrgencia ?? []).map(u => ({ nombre: capitalizar(u.urgencia), total: Number(u.total) })));
  readonly tiposCaso = computed<Conteo[]>(() => this.casos().map(c => ({ nombre: c.tipoCaso ?? 'Sin especificar', total: Number(c.total) })));
  readonly areasDerecho = computed<Conteo[]>(() => this.areas().map(a => ({ nombre: a.areaDerecho ?? 'Sin especificar', total: Number(a.total) })));
  readonly abogadosCitas = computed<Conteo[]>(() => this.abogados().map(a => ({ nombre: a.abogado ?? 'Sin asignar', total: Number(a.total) })));

  private contar(fragmento: string): number {
    return this.porEstado().filter(e => e.nombre.toLowerCase().includes(fragmento)).reduce((s, e) => s + e.total, 0);
  }
  private porcentaje(parte: number): string {
    const total = this.totalCitas();
    return total > 0 ? `${((parte / total) * 100).toFixed(1)}%` : '0%';
  }

  readonly canceladas = computed(() => this.contar('cancel'));
  readonly completadas = computed(() => this.contar('complet'));
  readonly tasaCancelacion = computed(() => this.porcentaje(this.canceladas()));
  readonly tasaAtencion = computed(() => this.porcentaje(this.completadas()));
  readonly areaTop = computed(() => mayor(this.areasDerecho()));
  readonly tipoTop = computed(() => mayor(this.tiposCaso()));
  readonly abogadoTop = computed(() => mayor(this.abogadosCitas()));

  readonly serieEstado = computed<SerieGrafica[]>(() => [{ nombre: 'Citas', datos: this.porEstado().map(e => e.total), tonosPuntos: this.porEstado().map(e => tonoEstado(e.nombre)) }]);
  readonly serieOrigen = computed<SerieGrafica[]>(() => [{ nombre: 'Citas', datos: this.porOrigen().map(o => o.total) }]);
  readonly serieUrgencia = computed<SerieGrafica[]>(() => [{ nombre: 'Citas', datos: this.porUrgencia().map(u => u.total), tonosPuntos: this.porUrgencia().map(u => tonoUrgencia(u.nombre)) }]);
  readonly serieTipos = computed<SerieGrafica[]>(() => [{ nombre: 'Casos', datos: this.tiposCaso().map(c => c.total) }]);
  readonly serieAreas = computed<SerieGrafica[]>(() => [{ nombre: 'Casos', datos: this.areasDerecho().map(a => a.total) }]);
  readonly serieAbogados = computed<SerieGrafica[]>(() => [{ nombre: 'Citas', datos: this.abogadosCitas().map(a => a.total) }]);

  readonly nombres = (lista: Conteo[]): string[] => lista.map(c => c.nombre);

  ngOnInit(): void { this.cargarDatos(); }

  cargarDatos(): void {
    this.loading.set(true);
    this.error.set(false);
    const mes = Number(this.mes());
    const anio = Number(this.anio());
    forkJoin({
      estadisticas: this.reportesService.getEstadisticasMes(mes, anio),
      casos: this.reportesService.getCasosMasSolicitados(mes, anio),
      abogados: this.reportesService.getAbogadosMasSolicitados(mes, anio),
      areas: this.reportesService.getAreasMasSolicitadas(mes, anio)
    }).subscribe({
      next: (d) => {
        this.estadisticas.set(d.estadisticas);
        this.casos.set(d.casos);
        this.abogados.set(d.abogados);
        this.areas.set(d.areas);
        this.loading.set(false);
      },
      error: () => { this.error.set(true); this.loading.set(false); }
    });
  }
}
