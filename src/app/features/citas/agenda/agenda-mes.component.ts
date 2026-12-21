import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { Cita } from '../../../core/services/citas.service';
import { Bloqueo } from '../../../core/models/bloqueo.model';
import { normalizarFecha, parsearFecha } from '../../../core/utils/fechas';
import { claseEvento, diasDelMes, esFinDeSemana } from '../../../core/utils/agenda';

interface ChipCita { id: string; clase: string; texto: string; titulo: string }
interface DiaMes { fecha: string; numero: number; delMes: boolean; hoy: boolean; finde: boolean; chips: ChipCita[]; extra: number; bloqueo: string | null }

const MAX_CHIPS = 3;

/** Vista de mes: 6 semanas con las citas de cada día; al pulsar un día se pasa a la vista Día. */
@Component({
  standalone: true,
  selector: 'app-agenda-mes',
  imports: [LucideAngularModule],
  templateUrl: './agenda-mes.component.html',
  styleUrls: ['./agenda-eventos.css', './agenda-mes.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AgendaMesComponent {
  readonly ancla = input.required<string>();
  readonly citas = input.required<Cita[]>();
  readonly bloqueos = input.required<Bloqueo[]>();
  readonly hoy = input.required<string>();

  readonly citaElegida = output<string>();
  readonly diaElegido = output<string>();

  readonly nombres = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  readonly dias = computed<DiaMes[]>(() => {
    const porDia = new Map<string, Cita[]>();
    for (const c of this.citas()) {
      const f = normalizarFecha(c.fecha);
      porDia.set(f, [...(porDia.get(f) ?? []), c]);
    }
    const mes = parsearFecha(this.ancla()).getMonth();
    return diasDelMes(this.ancla()).map(fecha => {
      const delDia = (porDia.get(fecha) ?? []).sort((a, b) => a.hora.localeCompare(b.hora));
      const bloqueo = this.bloqueos().find(b => fecha >= b.fechaInicio && fecha <= b.fechaFin);
      return {
        fecha,
        numero: parsearFecha(fecha).getDate(),
        delMes: parsearFecha(fecha).getMonth() === mes,
        hoy: fecha === this.hoy(),
        finde: esFinDeSemana(fecha),
        chips: delDia.slice(0, MAX_CHIPS).map(c => ({
          id: c.id,
          clase: claseEvento(c.estado, c.tipoCita?.nombre),
          texto: `${c.hora.slice(0, 5)} ${c.cliente.nombreCompleto}`,
          titulo: `${c.hora.slice(0, 5)} · ${c.cliente.nombreCompleto} · ${c.tipoCita?.nombre ?? ''}`
        })),
        extra: Math.max(0, delDia.length - MAX_CHIPS),
        bloqueo: bloqueo ? (bloqueo.motivo ?? 'Bloqueado') : null
      };
    });
  });
}
