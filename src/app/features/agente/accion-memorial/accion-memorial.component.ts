import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { EMPTY, catchError, switchMap } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AgenteService } from '../../../core/services/agente.service';
import { RedaccionService } from '../../../core/services/redaccion.service';
import { RequisitosEscrito, TipoVinculo } from '../../../core/models/agente.model';
import { FlujoRedaccion, TIPOS_ESCRITO, TipoEscrito } from '../../../core/models/redaccion.model';
import { mensajeErrorTarea } from '../../../core/utils/ia-errores';
import { NuevoBorradorComponent } from '../../casos/caso-borradores/nuevo-borrador.component';
import { BorradorDetalleComponent } from '../../casos/borrador-detalle/borrador-detalle.component';
import { AnonimizacionRevisionComponent } from '../../casos/anonimizacion-revision/anonimizacion-revision.component';
import { SelectorCasoComponent } from '../compartido/selector-caso.component';
import { SubidaDocumentosComponent } from '../compartido/subida-documentos.component';

/** Panel «Elaborar memorial»: comprueba los requisitos del escrito y abre el formulario de borrador precargado. */
@Component({
  standalone: true,
  selector: 'app-accion-memorial',
  imports: [FormsModule, LucideAngularModule, SelectorCasoComponent, SubidaDocumentosComponent, NuevoBorradorComponent, BorradorDetalleComponent, AnonimizacionRevisionComponent],
  templateUrl: './accion-memorial.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AccionMemorialComponent implements OnInit {
  private agente = inject(AgenteService);
  private redaccion = inject(RedaccionService);
  private destroyRef = inject(DestroyRef);

  readonly casoInicial = input('');
  readonly tipoInicial = input<TipoEscrito>('memorial');
  /** Puntos clave sugeridos por el especialista: se precargan como instrucciones (el abogado los revisa). */
  readonly puntosClave = input<string[]>([]);
  readonly vinculo = output<{ tipo: TipoVinculo; id: string }>();
  readonly cerrar = output<void>();

  readonly tipos = TIPOS_ESCRITO;
  readonly casoId = signal('');
  readonly tipo = signal<TipoEscrito>('memorial');
  readonly requisitos = signal<RequisitosEscrito | null>(null);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly recarga = signal(0);
  readonly revisando = signal<string | null>(null);
  readonly generando = signal(false);
  readonly borradorId = signal<string | null>(null);
  readonly instrucciones = computed(() => this.puntosClave().join('\n'));
  readonly bloqueos = computed(() => (this.requisitos()?.faltantes ?? []).filter((f) => f.gravedad === 'bloquea'));
  readonly avisos = computed(() => (this.requisitos()?.faltantes ?? []).filter((f) => f.gravedad === 'aviso'));

  constructor() {
    toObservable(computed(() => ({ caso: this.casoId(), tipo: this.tipo(), r: this.recarga() }))).pipe(
      switchMap(({ caso, tipo }) => {
        this.requisitos.set(null);
        this.error.set(null);
        if (!caso) return EMPTY;
        this.cargando.set(true);
        return this.agente.requisitos(caso, tipo).pipe(catchError(() => {
          this.cargando.set(false);
          this.error.set('No se pudieron comprobar los requisitos del caso.');
          return EMPTY;
        }));
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((r) => {
      this.requisitos.set(r);
      this.cargando.set(false);
    });
  }

  ngOnInit(): void {
    this.casoId.set(this.casoInicial());
    this.tipo.set(this.tipoInicial());
  }

  alCrearse(flujo: FlujoRedaccion): void {
    this.generando.set(true);
    this.vinculo.emit({ tipo: 'flujo', id: flujo.id });
    this.redaccion.seguirFlujo(this.casoId(), flujo.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (f) => {
        if (f.estado === 'completado' && f.borradorId) {
          this.generando.set(false);
          this.borradorId.set(f.borradorId);
        } else if (f.estado === 'fallido') {
          this.generando.set(false);
          this.error.set(mensajeErrorTarea(f.errorCodigo));
        }
      },
      error: () => {
        this.generando.set(false);
        this.error.set('El borrador tarda demasiado. Revísalo más tarde en el caso.');
      }
    });
  }

  alVolverDeRevision(): void {
    this.revisando.set(null);
    this.recarga.update((v) => v + 1);
  }
}
