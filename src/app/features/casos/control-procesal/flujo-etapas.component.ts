import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { ActuacionControl, EstadoEtapa, EtapaControl } from '../../../core/models/control-procesal.model';
import { fechaParaMostrar } from '../../../core/utils/fechas';
import { partirTexto } from './texto-svg';

let instancias = 0;
const POR_FILA = 6;
const ANCHO = 124;
const ALTO = 68;
const SEPARACION = 36;
const X0 = 72;
const Y0 = 34;
const PASO_FILA = 150;
const ANCHO_TOTAL = 1060;
const ANCHO_TIP = 210;
const ALTO_TIP = 78;

interface Nodo {
  etapa: EtapaControl;
  estado: EstadoEtapa;
  x: number;
  y: number;
  lineas: string[];
  fecha: string;
  dias: string;
  numActuaciones: number;
}

interface Conector { d: string; hecho: boolean; }

function fechaCorta(iso: string | null): string {
  if (!iso) return '';
  return fechaParaMostrar(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit' });
}

/** Diagrama de flujo tipo BPMN: evento de inicio, una tarea por etapa, flechas y evento de fin. */
@Component({
  standalone: true,
  selector: 'app-flujo-etapas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flujo-etapas.component.html',
  styleUrl: './flujo-etapas.component.css'
})
export class FlujoEtapasComponent {
  readonly etapas = input.required<EtapaControl[]>();
  readonly actuaciones = input<ActuacionControl[]>([]);

  /** Ids únicos por instancia: dos diagramas en la misma página no deben compartir los marcadores. */
  private readonly sufijo = ++instancias;
  readonly idPunta = `flujo-punta-${this.sufijo}`;
  readonly idPuntaHecha = `flujo-punta-hecha-${this.sufijo}`;
  readonly urlPunta = `url(#${this.idPunta})`;
  readonly urlPuntaHecha = `url(#${this.idPuntaHecha})`;

  readonly ancho = ANCHO;
  readonly alto = ALTO;
  readonly anchoTotal = ANCHO_TOTAL;
  readonly anchoTip = ANCHO_TIP;
  readonly altoTip = ALTO_TIP;
  readonly enfocada = signal<string | null>(null);

  readonly nodos = computed<Nodo[]>(() => {
    const porEtapa = new Map<string, number>();
    for (const a of this.actuaciones()) {
      if (a.etapa) porEtapa.set(a.etapa, (porEtapa.get(a.etapa) ?? 0) + 1);
    }
    return this.etapas().map((etapa, i) => ({
      etapa,
      estado: etapa.estado,
      x: X0 + (i % POR_FILA) * (ANCHO + SEPARACION),
      y: Y0 + Math.floor(i / POR_FILA) * PASO_FILA,
      lineas: partirTexto(etapa.nombre, 16, 3),
      fecha: etapa.fechaInicio ? fechaCorta(etapa.fechaInicio) : etapa.estado === 'omitida' ? 'Omitida' : 'Pendiente',
      dias: etapa.dias !== null ? `${etapa.dias} ${etapa.dias === 1 ? 'día' : 'días'}${etapa.estado === 'actual' ? ' · en curso' : ''}` : '',
      numActuaciones: porEtapa.get(etapa.clave) ?? 0
    }));
  });

  readonly altoSvg = computed(() => Y0 + (Math.ceil(this.nodos().length / POR_FILA) - 1) * PASO_FILA + ALTO + 110);

  readonly filas = computed(() => Math.ceil(this.nodos().length / POR_FILA));

  private readonly ultimo = computed(() => this.nodos()[this.nodos().length - 1] ?? null);

  /** Centro vertical del evento de inicio. */
  readonly inicioY = computed(() => Y0 + ALTO / 2);

  readonly fin = computed(() => {
    const u = this.ultimo();
    return u ? { x: u.x + ANCHO + SEPARACION - 6, y: u.y + ALTO / 2, hecho: u.estado === 'completada' } : null;
  });

  readonly inicioHecho = computed(() => (this.nodos()[0]?.estado ?? 'pendiente') !== 'pendiente');

  readonly conectores = computed<Conector[]>(() => {
    const nodos = this.nodos();
    const salida: Conector[] = [];
    for (let i = 0; i < nodos.length - 1; i++) {
      const a = nodos[i];
      const b = nodos[i + 1];
      const hecho = a.estado === 'completada' || a.estado === 'omitida';
      if (b.y === a.y) {
        salida.push({ d: `M ${a.x + ANCHO} ${a.y + ALTO / 2} H ${b.x - 2}`, hecho });
      } else {
        const retorno = a.y + ALTO + 52;
        salida.push({ d: `M ${a.x + ANCHO} ${a.y + ALTO / 2} H ${ANCHO_TOTAL - 22} V ${retorno} H ${b.x + ANCHO / 2} V ${b.y - 2}`, hecho });
      }
    }
    return salida;
  });

  readonly tip = computed(() => {
    const clave = this.enfocada();
    const n = this.nodos().find(x => x.etapa.clave === clave);
    if (!n) return null;
    const x = Math.min(Math.max(n.x + ANCHO / 2 - ANCHO_TIP / 2, 4), ANCHO_TOTAL - ANCHO_TIP - 4);
    const y = n.y + ALTO + 8;
    const fin = n.etapa.fechaFin ? fechaCorta(n.etapa.fechaFin) : n.estado === 'actual' ? 'en curso' : '-';
    return {
      x, y, titulo: n.etapa.nombre,
      fechas: n.etapa.fechaInicio ? `${fechaCorta(n.etapa.fechaInicio)} → ${fin}` : 'Sin fechas todavía',
      actuaciones: `${n.numActuaciones} ${n.numActuaciones === 1 ? 'actuación' : 'actuaciones'}`
    };
  });

  etiqueta(n: Nodo): string {
    const estado = { completada: 'completada', actual: 'etapa actual', pendiente: 'pendiente', omitida: 'omitida' }[n.estado];
    return `${n.etapa.nombre}: ${estado}`;
  }
}
