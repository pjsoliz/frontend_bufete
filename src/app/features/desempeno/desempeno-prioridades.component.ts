import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { MiDesempeno, ProximoDesempeno } from '../../core/services/reportes.service';
import { nombreEtapa } from '../../core/models/etapas';
import { parsearFecha } from '../../core/utils/fechas';
import { SerieGrafica } from '../../core/utils/graficas';
import { GraficaComponent } from '../../shared/grafica/grafica.component';
import { TarjetaMetricaComponent } from '../../shared/tarjeta-metrica/tarjeta-metrica.component';

interface GrupoDia { fecha: string; dia: Date; items: ProximoDesempeno[]; }

const ICONOS: Record<ProximoDesempeno['tipo'], string> = { plazo: 'clock', audiencia: 'scale', cita: 'calendar' };
const ETIQUETAS: Record<ProximoDesempeno['tipo'], string> = { plazo: 'Plazo', audiencia: 'Audiencia', cita: 'Cita' };

/** Lo primero de «Mi desempeño»: lo que vence pronto y lo que necesita atención hoy. */
@Component({
  standalone: true,
  selector: 'app-desempeno-prioridades',
  imports: [DatePipe, RouterLink, LucideAngularModule, GraficaComponent, TarjetaMetricaComponent],
  templateUrl: './desempeno-prioridades.component.html',
  styleUrls: ['./desempeno.component.css', './desempeno-prioridades.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DesempenoPrioridadesComponent {
  readonly datos = input.required<MiDesempeno>();
  readonly verCita = output<string>();

  readonly grupos = computed<GrupoDia[]>(() => {
    const mapa = new Map<string, ProximoDesempeno[]>();
    for (const p of this.datos().proximos ?? []) {
      const lista = mapa.get(p.fecha);
      if (lista) lista.push(p); else mapa.set(p.fecha, [p]);
    }
    return [...mapa.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([fecha, items]) => ({ fecha, dia: parsearFecha(fecha), items: items.sort((x, y) => (x.hora ?? '').localeCompare(y.hora ?? '')) }));
  });
  readonly vencidos = computed(() => this.datos().plazosVencidos ?? 0);
  readonly sinResultado = computed(() => this.datos().citasSinResultado ?? 0);
  readonly sinMovimiento = computed(() => this.datos().casosSinMovimiento ?? []);
  readonly etiquetasEtapa = computed(() => (this.datos().diasPromedioPorEtapa ?? []).map(e => nombreEtapa(e.etapa)));
  readonly serieEtapa = computed<SerieGrafica[]>(() => [{ nombre: 'Días promedio', datos: (this.datos().diasPromedioPorEtapa ?? []).map(e => e.dias) }]);

  icono(tipo: ProximoDesempeno['tipo']): string { return ICONOS[tipo]; }
  etiqueta(tipo: ProximoDesempeno['tipo']): string { return ETIQUETAS[tipo]; }
}
