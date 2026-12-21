import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { ActuacionControl, AmbitoActuacion, EtapaControl, esHitoSistema, etiquetaTipo } from '../../../core/models/control-procesal.model';
import { nombreEtapa } from '../../../core/models/etapas';
import { fechaParaMostrar, hoyBolivia } from '../../../core/utils/fechas';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { recortar } from './texto-svg';

const X0 = 112;
const ANCHO_PLOT = 868;
const MARGEN = 16;
const Y_CABECERA = 36;
const ALTO_CARRIL = 124;
const PASO_SLOT = 34;
const ANCHO_SVG = 1000;

interface Punto { act: ActuacionControl; x: number; y: number; hito: boolean; grupo: ActuacionControl[]; }
interface Banda { clave: string; x: number; ancho: number; par: boolean; texto: string; }
interface Marca { x: number; texto: string; }

function numeroDia(iso: string): number {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(a, m - 1, d) / 86_400_000;
}

function corta(iso: string): string {
  return fechaParaMostrar(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit' });
}

/** Línea de tiempo con dos carriles (Juzgado y Despacho), bandas por etapa y eje de fechas común. */
@Component({
  standalone: true,
  selector: 'app-carriles-actuaciones',
  imports: [LucideAngularModule, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './carriles-actuaciones.component.html',
  styleUrl: './carriles-actuaciones.component.css'
})
export class CarrilesActuacionesComponent {
  readonly actuaciones = input.required<ActuacionControl[]>();
  readonly etapas = input.required<EtapaControl[]>();

  readonly anchoSvg = ANCHO_SVG;
  readonly x0 = X0;
  readonly yCabecera = Y_CABECERA;
  readonly altoCarril = ALTO_CARRIL;
  readonly altoSvg = Y_CABECERA + ALTO_CARRIL * 2 + 30;
  readonly carriles: { clave: AmbitoActuacion; nombre: string; icono: string; y: number }[] = [
    { clave: 'juzgado', nombre: 'Juzgado', icono: 'scale', y: Y_CABECERA },
    { clave: 'despacho', nombre: 'Despacho', icono: 'briefcase', y: Y_CABECERA + ALTO_CARRIL }
  ];

  readonly detalle = signal<ActuacionControl | null>(null);
  /** Actuaciones agrupadas en un punto «+N». */
  readonly agrupadas = signal<ActuacionControl[] | null>(null);

  private readonly rango = computed(() => {
    const dias: number[] = [numeroDia(hoyBolivia())];
    for (const a of this.actuaciones()) dias.push(numeroDia(a.fecha));
    for (const e of this.etapas()) {
      if (e.fechaInicio) dias.push(numeroDia(e.fechaInicio));
      if (e.fechaFin) dias.push(numeroDia(e.fechaFin));
    }
    const min = Math.min(...dias);
    return { min, span: Math.max(Math.max(...dias) - min, 1) };
  });

  private x(iso: string): number {
    const { min, span } = this.rango();
    return X0 + MARGEN + ((numeroDia(iso) - min) / span) * (ANCHO_PLOT - MARGEN * 2);
  }

  readonly puntos = computed<Punto[]>(() => {
    const ordenadas = [...this.actuaciones()].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.createdAt.localeCompare(b.createdAt));
    const ultimoX: Record<AmbitoActuacion, number[]> = { juzgado: [-99, -99, -99], despacho: [-99, -99, -99] };
    const ocupante: Record<AmbitoActuacion, (Punto | undefined)[]> = { juzgado: [], despacho: [] };
    const salida: Punto[] = [];
    for (const act of ordenadas) {
      const x = this.x(act.fecha);
      const slots = ultimoX[act.ambito];
      const libre = slots.findIndex(u => x - u >= 18);
      if (libre < 0) {
        // Más de 3 puntos amontonados: se agrupan en el punto del nivel más antiguo, con un contador «+N».
        const representante = ocupante[act.ambito][slots.indexOf(Math.min(...slots))];
        if (representante) { representante.grupo.push(act); slots[slots.indexOf(Math.min(...slots))] = x; continue; }
      }
      const slot = libre < 0 ? 0 : libre;
      slots[slot] = x;
      const carril = this.carriles.find(c => c.clave === act.ambito) ?? this.carriles[1];
      const punto: Punto = { act, x, y: carril.y + 28 + slot * PASO_SLOT, hito: act.tipo === 'cambio_etapa', grupo: [] };
      ocupante[act.ambito][slot] = punto;
      salida.push(punto);
    }
    return salida;
  });

  readonly bandas = computed<Banda[]>(() => {
    const hoy = hoyBolivia();
    return this.etapas()
      .filter(e => e.fechaInicio && (e.fechaFin || e.estado === 'actual'))
      .map((e, i) => {
        const ini = this.x(e.fechaInicio as string);
        const fin = this.x(e.fechaFin ?? (e.estado === 'actual' ? hoy : (e.fechaInicio as string)));
        const ancho = Math.max(fin - ini, 4);
        return { clave: e.clave, x: ini, ancho, par: i % 2 === 0, texto: recortar(e.nombre, Math.floor(ancho / 6.2)) };
      });
  });

  readonly marcas = computed<Marca[]>(() => {
    const { min, span } = this.rango();
    const n = Math.min(5, Math.max(Math.round(span), 1));
    return Array.from({ length: n + 1 }, (_, i) => {
      const dia = min + Math.round((span * i) / n);
      const f = new Date(dia * 86_400_000);
      const iso = `${f.getUTCFullYear()}-${String(f.getUTCMonth() + 1).padStart(2, '0')}-${String(f.getUTCDate()).padStart(2, '0')}`;
      return { x: this.x(iso), texto: corta(iso) };
    });
  });

  readonly xHoy = computed(() => this.x(hoyBolivia()));

  readonly porAmbito = computed(() => {
    const orden = [...this.actuaciones()].sort((a, b) => b.fecha.localeCompare(a.fecha));
    return this.carriles.map(c => ({ ...c, items: orden.filter(a => a.ambito === c.clave) }));
  });

  readonly nombreEtapa = nombreEtapa;

  fechaLarga(iso: string): string {
    return fechaParaMostrar(iso).toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  }

  esHito(a: ActuacionControl): boolean { return a.tipo === 'cambio_etapa'; }
  readonly esDelSistema = (a: ActuacionControl): boolean => esHitoSistema(a.tipo);
  readonly tipoLegible = (a: ActuacionControl): string => etiquetaTipo(a.tipo);

  abrirDesdeGrupo(a: ActuacionControl): void {
    this.agrupadas.set(null);
    this.detalle.set(a);
  }

  abrirGrupo(p: Punto): void {
    this.agrupadas.set([p.act, ...p.grupo]);
  }

  titulo(a: ActuacionControl): string { return `${a.titulo} (${corta(a.fecha)})`; }
}
