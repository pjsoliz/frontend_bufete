import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { Cita } from '../../../core/services/citas.service';
import { Bloqueo } from '../../../core/models/bloqueo.model';
import { normalizarFecha, parsearFecha } from '../../../core/utils/fechas';
import { HORAS_GRILLA, HORAS_PERMITIDAS, LIMITE_ANTICIPACION_DIAS, bloqueaHora, bloqueaInicio, claseEvento, esFinDeSemana, nombreDiaCorto, sumarDias } from '../../../core/utils/agenda';

type EstadoCelda = 'libre' | 'bloqueado' | 'fuera' | 'pasado' | 'finde';

interface Celda { clave: string; fecha: string; hora: string; col: number; fila: number; estado: EstadoCelda; etiqueta: string }
interface Evento { id: string; col: number; fila: number; clase: string; hora: string; cliente: string; tipo: string; titulo: string; audiencia: boolean }
interface GrupoEventos { clave: string; col: number; fila: number; items: Evento[] }
interface Banda { id: string; clave: string; col: number; filas: string; motivo: string; bloqueo: Bloqueo }
interface Cabecera { fecha: string; nombre: string; numero: number; hoy: boolean; finde: boolean; col: number }

/** Grilla horaria de 07:00 a 19:00 para una semana o un día. */
@Component({
  standalone: true,
  selector: 'app-agenda-grilla',
  imports: [LucideAngularModule],
  templateUrl: './agenda-grilla.component.html',
  styleUrls: ['./agenda-eventos.css', './agenda-grilla.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AgendaGrillaComponent {
  readonly dias = input.required<string[]>();
  readonly citas = input.required<Cita[]>();
  readonly bloqueos = input.required<Bloqueo[]>();
  readonly hoy = input.required<string>();

  readonly citaElegida = output<string>();
  readonly huecoElegido = output<{ fecha: string; hora: string }>();
  readonly bloqueoElegido = output<Bloqueo>();

  readonly horas = HORAS_GRILLA.map((h, i) => ({ texto: `${String(h).padStart(2, '0')}:00`, fila: i + 2 }));
  readonly claseColumnas = computed(() => `cols-${this.dias().length}`);

  readonly cabeceras = computed<Cabecera[]>(() =>
    this.dias().map((fecha, i) => ({
      fecha,
      nombre: nombreDiaCorto(fecha),
      numero: parsearFecha(fecha).getDate(),
      hoy: fecha === this.hoy(),
      finde: esFinDeSemana(fecha),
      col: i + 2
    }))
  );

  readonly celdas = computed<Celda[]>(() => {
    const lista: Celda[] = [];
    const bloqueos = this.bloqueos();
    const limite = sumarDias(this.hoy(), LIMITE_ANTICIPACION_DIAS);
    this.dias().forEach((fecha, i) => {
      HORAS_GRILLA.forEach((h, j) => {
        const hora = `${String(h).padStart(2, '0')}:00`;
        let estado: EstadoCelda = 'libre';
        if (esFinDeSemana(fecha)) estado = 'finde';
        else if (fecha < this.hoy()) estado = 'pasado';
        else if (fecha > limite || !HORAS_PERMITIDAS.includes(hora)) estado = 'fuera';
        else if (bloqueos.some(b => bloqueaInicio(b, fecha, h))) estado = 'bloqueado';
        lista.push({ clave: `${fecha}-${hora}`, fecha, hora, col: i + 2, fila: j + 2, estado, etiqueta: `Nueva cita el ${fecha} a las ${hora}` });
      });
    });
    return lista;
  });

  /** Citas agrupadas por hueco: si hay varias en la misma franja se reparten el ancho de la celda. */
  readonly grupos = computed<GrupoEventos[]>(() => {
    const columnas = new Map(this.dias().map((d, i) => [d, i + 2]));
    const porHueco = new Map<string, GrupoEventos>();
    for (const c of this.citas()) {
      const col = columnas.get(normalizarFecha(c.fecha));
      const hora = c.hora.slice(0, 5);
      const h = parseInt(hora, 10);
      if (!col || h < HORAS_GRILLA[0] || h > HORAS_GRILLA[HORAS_GRILLA.length - 1]) continue;
      const tipo = c.tipoCita?.nombre ?? c.areaDerecho?.nombre ?? '';
      const fila = h - HORAS_GRILLA[0] + 2;
      const clave = `${col}-${fila}`;
      const grupo = porHueco.get(clave) ?? { clave, col, fila, items: [] };
      grupo.items.push({
        id: c.id, col, fila: h - HORAS_GRILLA[0] + 2, clase: claseEvento(c.estado, c.tipoCita?.nombre),
        hora, cliente: c.cliente.nombreCompleto, tipo, audiencia: tipo.toLowerCase().includes('audiencia'),
        titulo: `${hora} · ${c.cliente.nombreCompleto} · ${tipo} (${c.estado})`
      });
      porHueco.set(clave, grupo);
    }
    // Las canceladas van al final del grupo (tenues) para que las activas queden primero.
    for (const g of porHueco.values()) g.items.sort((a, b) => Number(a.clase === 'ev-cancelada') - Number(b.clase === 'ev-cancelada'));
    return [...porHueco.values()];
  });

  readonly bandas = computed<Banda[]>(() => {
    const lista: Banda[] = [];
    for (const b of this.bloqueos()) {
      this.dias().forEach((fecha, i) => {
        const horas = HORAS_GRILLA.filter(h => bloqueaHora(b, fecha, h));
        if (!horas.length) return;
        const ini = horas[0] - HORAS_GRILLA[0] + 2;
        const fin = horas[horas.length - 1] - HORAS_GRILLA[0] + 3;
        lista.push({ id: b.id, clave: `${b.id}-${fecha}`, col: i + 2, filas: `${ini} / ${fin}`, motivo: b.motivo ?? 'Horario bloqueado', bloqueo: b });
      });
    }
    return lista;
  });

  pulsarCelda(c: Celda): void {
    if (c.estado === 'libre') this.huecoElegido.emit({ fecha: c.fecha, hora: c.hora });
  }
}
