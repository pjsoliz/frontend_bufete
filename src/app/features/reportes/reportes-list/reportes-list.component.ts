import { Component, OnInit, OnDestroy, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { Chart, registerables, ChartConfiguration } from 'chart.js';
import { ReportesService } from '../../../core/services/reportes.service';
import { forkJoin } from 'rxjs';

Chart.register(...registerables);

// ── Tipos del dominio ──────────────────────────────────────────────────────────
interface EstadoCita { estado: string; total: string; }
interface OrigenCita { origen: string; total: string; }
interface UrgenciaCita { urgencia: string; total: string; }
interface CasoSolicitado { tipoCaso?: string; total: string; }
interface AbogadoSolicitado { abogado?: string; total: string; }
interface AreaDerecho { areaDerecho?: string; total: string; }

interface Estadisticas {
  totalCitas: number;
  citasPorEstado: EstadoCita[];
  citasPorOrigen: OrigenCita[];
  citasPorUrgencia: UrgenciaCita[];
}

interface MesOpcion { valor: number; nombre: string; }

// ── Paleta ────────────────────────────────────────────────────────────────────
const COLORES_VIVOS = ['#007BFF','#17a2b8','#28a745','#ffc107','#9b59b6','#e67e22','#1abc9c','#e74c3c','#6610f2','#fd7e14'];

const TOOLTIP_DEFAULTS = {
  backgroundColor: '#003366',
  titleColor: '#FFFFFF',
  bodyColor: '#FFFFFF',
  borderColor: '#C7B47C',
  borderWidth: 2,
  padding: 12,
  bodyFont: { size: 14 }
} as const;

const LEGEND_BOTTOM = {
  position: 'bottom' as const,
  labels: { padding: 15, font: { size: 12, weight: 500 as const }, color: '#212529', usePointStyle: true, pointStyle: 'circle' as const }
};

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, LucideAngularModule],
  selector: 'app-reportes-list',
  templateUrl: './reportes-list.component.html',
  styleUrls: ['./reportes-list.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReportesListComponent implements OnInit, OnDestroy {
  private reportesService = inject(ReportesService);

  readonly loading = signal(true);

  mesSeleccionado: number;
  anioSeleccionado: number;
  nombreMes = '';

  readonly meses: MesOpcion[] = [
    { valor: 1, nombre: 'Enero' }, { valor: 2, nombre: 'Febrero' }, { valor: 3, nombre: 'Marzo' },
    { valor: 4, nombre: 'Abril' }, { valor: 5, nombre: 'Mayo' }, { valor: 6, nombre: 'Junio' },
    { valor: 7, nombre: 'Julio' }, { valor: 8, nombre: 'Agosto' }, { valor: 9, nombre: 'Septiembre' },
    { valor: 10, nombre: 'Octubre' }, { valor: 11, nombre: 'Noviembre' }, { valor: 12, nombre: 'Diciembre' }
  ];

  anios: number[] = [];

  estadisticas: Estadisticas | null = null;
  casosSolicitados: CasoSolicitado[] = [];
  abogadosSolicitados: AbogadoSolicitado[] = [];
  areasDerecho: AreaDerecho[] = [];

  private chartEstado: Chart | null = null;
  private chartOrigen: Chart | null = null;
  private chartUrgencia: Chart | null = null;
  private chartTiposCaso: Chart | null = null;
  private chartAreasDerecho: Chart | null = null;
  private chartAbogados: Chart | null = null;

  constructor() {
    const hoy = new Date();
    this.mesSeleccionado = hoy.getMonth() + 1;
    this.anioSeleccionado = hoy.getFullYear();
    this.actualizarNombreMes();
    for (let i = 0; i < 5; i++) this.anios.push(this.anioSeleccionado - i);
  }

  ngOnInit(): void { this.cargarDatos(); }

  actualizarNombreMes(): void {
    this.nombreMes = this.meses.find(m => m.valor === this.mesSeleccionado)?.nombre ?? '';
  }

  cargarDatos(): void {
    this.loading.set(true);
    this.actualizarNombreMes();
    this.destruirGraficas();

    forkJoin({
      estadisticas: this.reportesService.getEstadisticasMes(this.mesSeleccionado, this.anioSeleccionado),
      casos: this.reportesService.getCasosMasSolicitados(this.mesSeleccionado, this.anioSeleccionado),
      abogados: this.reportesService.getAbogadosMasSolicitados(this.mesSeleccionado, this.anioSeleccionado),
      areas: this.reportesService.getAreasMasSolicitadas(this.mesSeleccionado, this.anioSeleccionado)
    }).subscribe({
      next: (data) => {
        this.estadisticas = data.estadisticas as Estadisticas;
        this.casosSolicitados = data.casos as CasoSolicitado[];
        this.abogadosSolicitados = data.abogados as AbogadoSolicitado[];
        this.areasDerecho = data.areas as AreaDerecho[];
        this.loading.set(false);
        setTimeout(() => this.crearGraficas(), 100);
      },
      error: () => this.loading.set(false)
    });
  }

  crearGraficas(): void {
    if ((this.estadisticas?.totalCitas ?? 0) > 0) {
      this.crearGraficaEstado();
      this.crearGraficaOrigen();
      this.crearGraficaUrgencia();
    }
    if (this.casosSolicitados.length > 0) this.crearGraficaTiposCaso();
    if (this.areasDerecho.length > 0) this.crearGraficaAreasDerecho();
    if (this.abogadosSolicitados.length > 0) this.crearGraficaAbogados();
  }

  private getCanvas(id: string): CanvasRenderingContext2D | null {
    const canvas = document.getElementById(id) as HTMLCanvasElement | null;
    return canvas?.getContext('2d') ?? null;
  }

  private buildPorcentajeCallback(valores: number[]) {
    return (context: { label?: string; parsed?: number }) => {
      const value = context.parsed ?? 0;
      const total = valores.reduce((a, b) => a + b, 0);
      const pct = total > 0 ? ((value / total) * 100).toFixed(1) : '0';
      return `${context.label}: ${value} (${pct}%)`;
    };
  }

  crearGraficaEstado(): void {
    const ctx = this.getCanvas('chartEstadoCitas');
    if (!ctx || !this.estadisticas) return;
    const estados = this.estadisticas.citasPorEstado;
    const labels = estados.map(e => this.capitalizar(e.estado));
    const valores = estados.map(e => parseInt(e.total));
    const coloresEstado: Record<string, string> = {
      'Programada': '#007BFF', 'Confirmada': '#ffc107', 'Completada': '#28a745', 'Cancelada': '#dc3545'
    };
    const config: ChartConfiguration = {
      type: 'doughnut',
      data: { labels, datasets: [{ data: valores, backgroundColor: labels.map(l => coloresEstado[l] ?? '#6c757d'), borderWidth: 3, borderColor: '#FFFFFF' }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: LEGEND_BOTTOM, tooltip: { ...TOOLTIP_DEFAULTS, callbacks: { label: this.buildPorcentajeCallback(valores) } } } }
    };
    this.chartEstado = new Chart(ctx, config);
  }

  crearGraficaOrigen(): void {
    const ctx = this.getCanvas('chartOrigenCitas');
    if (!ctx || !this.estadisticas) return;
    const origenes = this.estadisticas.citasPorOrigen;
    const labels = origenes.map(o => this.capitalizar(o.origen));
    const valores = origenes.map(o => parseInt(o.total));
    const config: ChartConfiguration = {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Citas', data: valores, backgroundColor: COLORES_VIVOS.slice(0, valores.length), borderRadius: 8, barThickness: 40 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: TOOLTIP_DEFAULTS }, scales: { y: { beginAtZero: true, ticks: { color: '#212529', font: { size: 11 } }, grid: { color: '#dee2e6' } }, x: { ticks: { color: '#212529', font: { size: 11 } }, grid: { display: false } } } }
    };
    this.chartOrigen = new Chart(ctx, config);
  }

  crearGraficaUrgencia(): void {
    const ctx = this.getCanvas('chartUrgenciaCitas');
    if (!ctx || !this.estadisticas) return;
    const urgencias = this.estadisticas.citasPorUrgencia;
    const labels = urgencias.map(u => this.capitalizar(u.urgencia));
    const valores = urgencias.map(u => parseInt(u.total));
    const colores = labels.map(l => {
      const ll = l.toLowerCase();
      if (ll.includes('alta') || ll.includes('urgent')) return '#dc3545';
      if (ll.includes('media') || ll.includes('normal')) return '#ffc107';
      return '#28a745';
    });
    const config: ChartConfiguration = {
      type: 'pie',
      data: { labels, datasets: [{ data: valores, backgroundColor: colores, borderWidth: 3, borderColor: '#FFFFFF' }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: LEGEND_BOTTOM, tooltip: { ...TOOLTIP_DEFAULTS, callbacks: { label: this.buildPorcentajeCallback(valores) } } } }
    };
    this.chartUrgencia = new Chart(ctx, config);
  }

  crearGraficaTiposCaso(): void {
    const ctx = this.getCanvas('chartTiposCaso');
    if (!ctx) return;
    const labels = this.casosSolicitados.map(c => c.tipoCaso ?? 'Sin especificar');
    const valores = this.casosSolicitados.map(c => parseInt(c.total));
    const config: ChartConfiguration = {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Cantidad', data: valores, backgroundColor: COLORES_VIVOS.slice(0, valores.length), borderRadius: 8, barThickness: 35 }] },
      options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false }, tooltip: TOOLTIP_DEFAULTS }, scales: { x: { beginAtZero: true, ticks: { color: '#212529', font: { size: 11 } }, grid: { color: '#dee2e6' } }, y: { ticks: { color: '#212529', font: { size: 11 } }, grid: { display: false } } } }
    };
    this.chartTiposCaso = new Chart(ctx, config);
  }

  crearGraficaAreasDerecho(): void {
    const ctx = this.getCanvas('chartAreasDerecho');
    if (!ctx) return;
    const labels = this.areasDerecho.map(a => a.areaDerecho ?? 'Sin especificar');
    const valores = this.areasDerecho.map(a => parseInt(a.total));
    const config: ChartConfiguration = {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Cantidad', data: valores, backgroundColor: COLORES_VIVOS.slice(0, valores.length), borderRadius: 10, barThickness: 40 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: TOOLTIP_DEFAULTS }, scales: { y: { beginAtZero: true, ticks: { color: '#212529', font: { size: 11 } }, grid: { color: '#dee2e6' } }, x: { ticks: { color: '#212529', font: { size: 11 }, maxRotation: 45, minRotation: 45 }, grid: { display: false } } } }
    };
    this.chartAreasDerecho = new Chart(ctx, config);
  }

  crearGraficaAbogados(): void {
    const ctx = this.getCanvas('chartAbogados');
    if (!ctx) return;
    const labels = this.abogadosSolicitados.map(a => a.abogado ?? 'Sin asignar');
    const valores = this.abogadosSolicitados.map(a => parseInt(a.total));
    const config: ChartConfiguration = {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Citas Atendidas', data: valores, backgroundColor: COLORES_VIVOS.slice(0, valores.length), borderRadius: 8, barThickness: 30 }] },
      options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false }, tooltip: TOOLTIP_DEFAULTS }, scales: { x: { beginAtZero: true, ticks: { color: '#212529', font: { size: 11 } }, grid: { color: '#dee2e6' } }, y: { ticks: { color: '#212529', font: { size: 11 } }, grid: { display: false } } } }
    };
    this.chartAbogados = new Chart(ctx, config);
  }

  getClaseEstado(estado: string): string {
    const estadoLower = estado?.toLowerCase() ?? '';
    if (estadoLower.includes('programada')) return 'bar-programada';
    if (estadoLower.includes('confirmada')) return 'bar-confirmada';
    if (estadoLower.includes('completada')) return 'bar-completada';
    if (estadoLower.includes('cancelada')) return 'bar-cancelada';
    return 'bar-info';
  }

  capitalizar(texto: string): string {
    if (!texto) return '';
    return texto.charAt(0).toUpperCase() + texto.slice(1).toLowerCase();
  }

  destruirGraficas(): void {
    [this.chartEstado, this.chartOrigen, this.chartUrgencia, this.chartTiposCaso, this.chartAreasDerecho, this.chartAbogados]
      .forEach(c => c?.destroy());
    this.chartEstado = this.chartOrigen = this.chartUrgencia = this.chartTiposCaso = this.chartAreasDerecho = this.chartAbogados = null;
  }

  ngOnDestroy(): void { this.destruirGraficas(); }
}
