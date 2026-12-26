import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { MiDesempeno, ProximoDesempeno, ReportesService } from '../../../../core/services/reportes.service';
import { diasHasta, parsearFecha } from '../../../../core/utils/fechas';

interface Aviso {
  clave: string;
  mensaje: string;
  cuando: string;
  tipo: 'info' | 'warning' | 'error';
  icono: string;
  ruta: string;
  urgente: boolean;
}

/** Días hacia adelante que cuentan como urgentes (hoy y mañana). */
const DIAS_URGENTES = 1;

/** Campana de la barra: plazos, audiencias y citas reales del abogado (mismos datos que «Mi desempeño»). */
@Component({
  standalone: true,
  selector: 'app-avisos',
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './avisos.component.html',
  styleUrl: './avisos.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:click)': 'cerrarSiFuera($event)', '(keydown.escape)': 'abierto.set(false)' }
})
export class AvisosComponent implements OnInit {
  private readonly reportes = inject(ReportesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly abierto = signal(false);
  readonly error = signal(false);
  private readonly datos = signal<MiDesempeno | null>(null);

  readonly avisos = computed<Aviso[]>(() => {
    const d = this.datos();
    if (!d) return [];
    const lista: Aviso[] = [];
    if (d.plazosVencidos) {
      lista.push({
        clave: 'vencidos', tipo: 'error', icono: 'alert-triangle', ruta: '/casos', urgente: true, cuando: 'Revisa la etapa de cada caso',
        mensaje: d.plazosVencidos === 1 ? '1 caso con el plazo vencido' : `${d.plazosVencidos} casos con el plazo vencido`
      });
    }
    if (d.citasSinResultado) {
      lista.push({
        clave: 'sin-resultado', tipo: 'warning', icono: 'calendar', ruta: '/citas', urgente: true, cuando: 'Márcalas como completadas o canceladas',
        mensaje: d.citasSinResultado === 1 ? '1 cita pasada sin resultado' : `${d.citasSinResultado} citas pasadas sin resultado`
      });
    }
    return [...lista, ...(d.proximos ?? []).map((p, i) => this.avisoDe(p, i))];
  });
  readonly urgentes = computed(() => this.avisos().filter(a => a.urgente).length);

  ngOnInit(): void {
    this.cargar();
  }

  alternar(): void {
    this.abierto.update(v => !v);
    if (this.abierto()) this.cargar();
  }

  cerrarSiFuera(evento: Event): void {
    if (this.abierto() && !this.elemento.nativeElement.contains(evento.target as Node)) this.abierto.set(false);
  }

  private cargar(): void {
    this.reportes.getMiDesempeno(3).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: d => { this.datos.set(d); this.error.set(false); },
      error: () => this.error.set(true)
    });
  }

  private avisoDe(p: ProximoDesempeno, indice: number): Aviso {
    const dias = diasHasta(p.fecha);
    const dia = dias === 0 ? 'Hoy' : dias === 1 ? 'Mañana'
      : parsearFecha(p.fecha).toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' });
    return {
      clave: `${p.tipo}-${p.citaId ?? p.casoId ?? indice}`,
      mensaje: p.titulo,
      cuando: p.hora ? `${dia} · ${p.hora.slice(0, 5)}` : dia,
      tipo: p.tipo === 'cita' ? 'info' : 'warning',
      icono: p.tipo === 'plazo' ? 'clock' : p.tipo === 'audiencia' ? 'scale' : 'calendar',
      ruta: p.citaId ? `/citas/${p.citaId}` : p.casoId ? `/casos/${p.casoId}` : '/citas',
      urgente: dias <= DIAS_URGENTES
    };
  }
}
