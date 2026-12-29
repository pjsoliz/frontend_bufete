import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, forkJoin, startWith, switchMap, tap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { ReportesService, ResumenPlataforma } from '../../../core/services/reportes.service';
import { SuscripcionesService } from '../../../core/services/suscripciones.service';
import { ResumenSuscripciones } from '../../../core/models/suscripcion.model';
import { SerieGrafica, etiquetaMes } from '../../../core/utils/graficas';
import { GraficaComponent } from '../../../shared/grafica/grafica.component';
import { TarjetaMetricaComponent } from '../../../shared/tarjeta-metrica/tarjeta-metrica.component';

/** Analíticas del administrador: cuentas, uso y consumo de IA. Nunca muestra datos de los expedientes. */
@Component({
  standalone: true,
  selector: 'app-plataforma',
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink, LucideAngularModule, GraficaComponent, TarjetaMetricaComponent],
  templateUrl: './plataforma.component.html',
  styleUrl: './plataforma.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlataformaComponent {
  private readonly reportes = inject(ReportesService);
  private readonly suscripciones = inject(SuscripcionesService);
  private readonly peticion$ = new Subject<void>();

  readonly periodos = [3, 6, 12];
  readonly meses = signal(6);
  readonly datos = signal<ResumenPlataforma | null>(null);
  readonly cobros = signal<ResumenSuscripciones | null>(null);
  readonly cargando = signal(true);
  readonly error = signal(false);

  readonly etiquetas = computed(() => (this.datos()?.porMes ?? []).map(m => etiquetaMes(m.mes)));
  readonly serieAltas = computed<SerieGrafica[]>(() => [{ nombre: 'Cuentas nuevas', datos: (this.datos()?.porMes ?? []).map(m => m.altas) }]);
  readonly serieTokens = computed<SerieGrafica[]>(() => [{ nombre: 'Tokens', datos: (this.datos()?.porMes ?? []).map(m => m.tokens) }]);
  /** Los ingresos llegan de 12 meses: se muestran los del periodo elegido. */
  readonly serieIngresos = computed<SerieGrafica[]>(() => [{ nombre: 'Bolivianos', datos: (this.cobros()?.ingresosPorMes ?? []).slice(-(this.datos()?.porMes.length ?? 0)).map(m => m.monto) }]);
  readonly hayIngresos = computed(() => (this.serieIngresos()[0].datos as number[]).some(n => n > 0));
  readonly hayTokens = computed(() => (this.datos()?.porMes ?? []).some(m => m.tokens > 0));

  constructor() {
    this.peticion$.pipe(
      startWith(undefined),
      tap(() => { this.cargando.set(true); this.error.set(false); }),
      switchMap(() => forkJoin([this.reportes.getPlataforma(this.meses()), this.suscripciones.resumen()]).pipe(
        catchError(() => { this.error.set(true); this.cargando.set(false); return EMPTY; })
      )),
      takeUntilDestroyed()
    ).subscribe(([d, cobros]) => { this.datos.set(d); this.cobros.set(cobros); this.cargando.set(false); });
  }

  cargar(): void { this.peticion$.next(); }
  cambiarPeriodo(valor: number): void { this.meses.set(valor); this.cargar(); }
}
