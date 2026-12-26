import { Component, OnInit, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CitasService } from '../../../core/services/citas.service';
import { UsuariosService } from '../../../core/services/usuarios.service';
import { ClientesService } from '../../../core/services/clientes.service';
import { AbogadosService } from '../../../core/services/abogados.service';
import { LucideAngularModule } from 'lucide-angular';
import { CitaProximaResumen, DashboardLateralComponent } from './dashboard-lateral/dashboard-lateral.component';
import { SerieGrafica } from '../../../core/utils/graficas';
import { GraficaComponent } from '../../../shared/grafica/grafica.component';
import { TarjetaMetricaComponent, TonoMetrica } from '../../../shared/tarjeta-metrica/tarjeta-metrica.component';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { EstadoFicha, tituloFicha, tamanoFicha } from '../../../shared/modal/estado-ficha';
import { CitaDetalleComponent } from '../../citas/cita-detalle/cita-detalle.component';
import { CitaFormComponent } from '../../citas/cita-form/cita-form.component';
import { hoyIso, normalizarFecha, parsearFecha } from '../../../core/utils/fechas';

interface Estadistica {
  titulo: string;
  valor: number;
  icono: string;
  tono: TonoMetrica;
}

interface ActividadReciente {
  id: string;
  tipo: 'cita' | 'cliente' | 'usuario';
  titulo: string;
  descripcion: string;
  fecha: string;
  icon: string;
  color: string;
}

interface CitaPorMes { mes: string; citas: number; }
interface CitaPorEstado { tipo: string; clave: string; cantidad: number; }

const ESTADO_COLOR: Record<string, string> = {
  pendiente: 'orange',
  confirmada: 'blue',
  completada: 'green',
  cancelada: 'red',
  no_asistio: 'gray'
};

const ESTADO_TEXTO: Record<string, string> = {
  pendiente: 'Pendiente',
  confirmada: 'Confirmada',
  completada: 'Completada',
  cancelada: 'Cancelada',
  no_asistio: 'No Asistió'
};

const ACTIVITY_ICON_MAP: Record<string, string> = {
  cita: 'calendar', cliente: 'user-plus', usuario: 'edit-3'
};

type CitaRaw = { id: string; fecha: string | Date; hora: string; estado: string; createdAt?: Date | string; descripcion?: string; tipoCita?: { nombre: string }; cliente?: { nombreCompleto: string }; };
type UsuarioRaw = { rol: string; activo: boolean; };
type AbogadoRaw = { activo: boolean; };

@Component({
  standalone: true,
  selector: 'app-dashboard-admin',
  imports: [DatePipe, DashboardLateralComponent, RouterModule, LucideAngularModule, ModalComponent, CitaDetalleComponent, CitaFormComponent, GraficaComponent, TarjetaMetricaComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardAdminComponent implements OnInit {
  private router = inject(Router);
  private citasService = inject(CitasService);
  private usuariosService = inject(UsuariosService);
  private clientesService = inject(ClientesService);
  private abogadosService = inject(AbogadosService);

  readonly loading = signal(true);
  readonly fechaActual = new Date();

  readonly estadisticas = signal<Estadistica[]>([
    { titulo: 'Total de citas', valor: 0, icono: 'calendar', tono: 'marino' },
    { titulo: 'Citas de hoy', valor: 0, icono: 'calendar-check', tono: 'exito' },
    { titulo: 'Total de clientes', valor: 0, icono: 'users', tono: 'info' },
    { titulo: 'Usuarios del sistema', valor: 0, icono: 'user-check', tono: 'dorado' }
  ]);

  readonly actividadesRecientes = signal<ActividadReciente[]>([]);
  readonly citasProximas = signal<CitaProximaResumen[]>([]);
  readonly citasPorMes = signal<CitaPorMes[]>([]);
  readonly citasPorEstado = signal<CitaPorEstado[]>([]);
  readonly totalAdmins = signal(0);
  readonly totalAbogados = signal(0);

  readonly etiquetasMes = computed(() => this.citasPorMes().map(c => c.mes));
  readonly serieMes = computed<SerieGrafica[]>(() => [{ nombre: 'Citas', datos: this.citasPorMes().map(c => c.citas), tono: 'marino' }]);
  readonly citasTotal = computed(() => this.citasPorEstado().reduce((s, i) => s + i.cantidad, 0));

  ngOnInit(): void { this.cargarDatos(); }

  cargarDatos(): void {
    this.loading.set(true);
    forkJoin({
      citas: this.citasService.getCitas(),
      usuarios: this.usuariosService.getUsuarios(),
      clientes: this.clientesService.getPagina({ pagina: 1, estado: 'todos', busqueda: '' }),
      abogados: this.abogadosService.getAbogados()
    }).subscribe({
      next: (data) => { this.procesarDatos(data); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  private calcularCitasHoy(citas: CitaRaw[]): CitaRaw[] {
    const hoy = hoyIso();
    return citas.filter(c => normalizarFecha(c.fecha) === hoy);
  }

  private buildProximas(citas: CitaRaw[]): CitaProximaResumen[] {
    const ahora = new Date();
    return citas
      .filter(c => parsearFecha(c.fecha, c.hora ?? '00:00') >= ahora && c.estado !== 'cancelada')
      .sort((a, b) => parsearFecha(a.fecha, a.hora ?? '00:00').getTime() - parsearFecha(b.fecha, b.hora ?? '00:00').getTime())
      .slice(0, 4)
      .map(c => ({
        id: c.id,
        titulo: c.tipoCita?.nombre ?? 'Consulta',
        cliente: c.cliente?.nombreCompleto ?? 'Cliente no especificado',
        fecha: parsearFecha(c.fecha),
        hora: c.hora ?? '00:00',
        tipo: c.tipoCita?.nombre ?? 'Consulta',
        estado: c.estado
      }));
  }

  private buildActividades(citas: CitaRaw[]): ActividadReciente[] {
    return citas
      .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime())
      .slice(0, 5)
      .map(c => ({
        id: c.id,
        tipo: 'cita' as const,
        titulo: `Cita ${this.getEstadoTexto(c.estado)}`,
        descripcion: `${c.cliente?.nombreCompleto ?? 'Cliente'} - ${c.descripcion ?? 'Sin descripción'}`,
        fecha: this.calcularTiempoTranscurrido(c.createdAt),
        icon: 'calendar',
        color: ESTADO_COLOR[c.estado] ?? 'blue'
      }));
  }

  private procesarDatos(data: { citas: CitaRaw[]; usuarios: UsuarioRaw[]; clientes: { total: number }; abogados: AbogadoRaw[] }): void {
    const valores = [data.citas.length, this.calcularCitasHoy(data.citas).length, data.clientes.total, data.usuarios.filter(u => u.activo).length];
    this.estadisticas.update(lista => lista.map((e, i) => ({ ...e, valor: valores[i] })));

    this.citasProximas.set(this.buildProximas(data.citas));
    this.actividadesRecientes.set(this.buildActividades(data.citas));
    this.calcularCitasPorMes(data.citas);
    this.calcularCitasPorEstado(data.citas);

    this.totalAdmins.set(data.usuarios.filter(u => u.rol === 'admin' && u.activo).length);
    this.totalAbogados.set(data.abogados.filter(a => a.activo).length);
  }

  calcularCitasPorMes(citas: CitaRaw[]): void {
    const meses = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    const ahora = new Date();
    const map: Record<string, number> = {};
    for (let i = 9; i >= 0; i--) {
      const f = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
      map[`${f.getFullYear()}-${f.getMonth()}`] = 0;
    }
    citas.forEach(c => {
      const f = parsearFecha(c.fecha);
      const key = `${f.getFullYear()}-${f.getMonth()}`;
      if (key in map) map[key]++;
    });
    this.citasPorMes.set(Object.keys(map).map(key => {
      const [, month] = key.split('-').map(Number);
      return { mes: meses[month], citas: map[key] };
    }));
  }

  calcularCitasPorEstado(citas: CitaRaw[]): void {
    const estados = ['pendiente','confirmada','completada','cancelada','no_asistio'];
    this.citasPorEstado.set(
      estados.map(estado => ({
        tipo: this.getEstadoTexto(estado),
        clave: estado,
        cantidad: citas.filter(c => c.estado === estado).length
      })).filter(item => item.cantidad > 0)
    );
  }

  getPorcentaje(cantidad: number): number {
    const total = this.citasTotal();
    return total === 0 ? 0 : Math.round((cantidad / total) * 100);
  }

  getEstadoTexto(estado: string): string { return ESTADO_TEXTO[estado] ?? estado; }

  calcularTiempoTranscurrido(fecha?: Date | string): string {
    if (!fecha) return 'Hace un momento';
    const diff = Date.now() - new Date(fecha).getTime();
    const minutos = Math.floor(diff / 60000);
    const horas = Math.floor(minutos / 60);
    const dias = Math.floor(horas / 24);
    if (dias > 0) return `Hace ${dias} día${dias > 1 ? 's' : ''}`;
    if (horas > 0) return `Hace ${horas} hora${horas > 1 ? 's' : ''}`;
    if (minutos > 0) return `Hace ${minutos} minuto${minutos > 1 ? 's' : ''}`;
    return 'Hace un momento';
  }

  navegarA(ruta: string): void { this.router.navigate([ruta]); }
  /** Las citas se abren en un modal sobre el panel, sin cambiar de ruta. */
  readonly ficha = signal<EstadoFicha | null>(null);
  readonly tituloModal = computed(() => tituloFicha(this.ficha(), 'cita', 'la'));
  readonly tamanoModal = computed(() => tamanoFicha(this.ficha()));
  verCita(id: string): void { this.ficha.set({ modo: 'ver', id }); }
  nuevaCita(): void { this.ficha.set({ modo: 'nuevo' }); }
  cerrarFicha(): void { this.ficha.set(null); }
  alCambiar(): void {
    this.ficha.set(null);
    this.cargarDatos();
  }

  getActivityIcon(tipo: string): string { return ACTIVITY_ICON_MAP[tipo] ?? 'activity'; }
}
