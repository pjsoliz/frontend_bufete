import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, Subscription, catchError, switchMap } from 'rxjs';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { LucideAngularModule } from 'lucide-angular';
import { RevisionesService, confirmacionDeRevision, mensajeErrorRevision } from '../../../core/services/revisiones.service';
import { EvaluacionJuez, InformeContraparte } from '../../../core/models/redaccion.model';
import { ORDEN_SEVERIDAD, RevisionVista, SEVERIDAD } from '../../../core/models/revision.model';
import { ConfirmarAnonimizacion } from '../../../core/models/agente.model';
import { mensajeErrorTarea } from '../../../core/utils/ia-errores';
import { fechaParaMostrar } from '../../../core/utils/fechas';
import { RevisionHallazgosComponent } from '../../../shared/revision-hallazgos/revision-hallazgos.component';
import { BorradorContraparteComponent } from './borrador-contraparte.component';
import { BorradorJuezComponent } from './borrador-juez.component';

/**
 * Pestaña «Revisión crítica»: hallazgos por severidad con los revisores que coinciden, y botón para pedir otra revisión.
 * Los informes del flujo de redacción (contraparte y juez) se muestran debajo como «Revisión del flujo».
 */
@Component({
  standalone: true,
  selector: 'app-borrador-revision',
  imports: [LucideAngularModule, ModalComponent, RevisionHallazgosComponent, BorradorContraparteComponent, BorradorJuezComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./borrador-detalle.component.css'],
  template: `
    <div class="bd-pagina">
      <div class="bd-acciones">
        <button type="button" class="btn btn-primary btn-sm" (click)="pedir()" [disabled]="pidiendo() || enCurso() || !puedePedir()">
          <i-lucide name="shield-check" [size]="15"></i-lucide><span>{{ revision() ? 'Pedir nueva revisión' : 'Pedir revisión crítica' }}</span>
        </button>
        @if (revision(); as r) { <span class="bd-aviso text-muted">Revisión del {{ fecha(r.createdAt) }}</span> }
        @for (c of conteo(); track c.clave) { <span class="badge" [class]="c.clase">{{ c.total }} {{ c.etiqueta }}</span> }
      </div>
      <p class="bd-aviso text-muted">Un catedrático, un abogado contrario y un juez revisan el borrador de forma independiente. Tú decides qué cambiar.</p>

      @if (mensaje(); as m) {
        <div class="alert alert-info" role="status"><i-lucide name="info" [size]="16"></i-lucide><span>{{ m }}</span></div>
      }
      @if (enCurso()) {
        <div class="bd-centro" role="status" aria-live="polite"><div class="spinner spinner-gold"></div><p>Los revisores están trabajando…</p></div>
      } @else if (revision()?.resultado; as r) {
        <app-revision-hallazgos [resultado]="r" />
      } @else if (!cargando() && !mensaje()) {
        <div class="bd-centro">
          <i-lucide name="shield-check" [size]="30"></i-lucide>
          <p>Todavía no hay una revisión crítica de este borrador. Pídela para ver qué podría objetar la otra parte o el juez.</p>
        </div>
      }

      @if (confirmacion(); as c) {
        <app-modal [abierto]="true" titulo="Confirma el texto que verá la IA" tamano="lg" (cerrado)="cancelar()">
          <p class="bd-aviso">Editaste este borrador a mano. Esto es exactamente lo que verá la IA, con los datos personales reemplazados. Revísalo antes de enviarlo.</p>
          <pre class="bd-previa">{{ c.textoAnonimo }}</pre>
          <div modalPie>
            <button type="button" class="btn btn-secondary btn-sm" (click)="cancelar()">Cancelar</button>
            <button type="button" class="btn btn-primary btn-sm" (click)="pedir(c.huella)" [disabled]="pidiendo()">Enviar así a revisión</button>
          </div>
        </app-modal>
      }

      <details class="bd-flujo">
        <summary>Revisión del flujo (contraparte y juez)</summary>
        <h3 class="bd-sub">Contraparte</h3>
        <app-borrador-contraparte [informe]="informe()" />
        <h3 class="bd-sub">Juez</h3>
        <app-borrador-juez [evaluacion]="evaluacion()" />
      </details>
    </div>
  `
})
export class BorradorRevisionComponent {
  private service = inject(RevisionesService);
  private destroyRef = inject(DestroyRef);
  private sondeo: Subscription | null = null;

  readonly casoId = input.required<string>();
  readonly borradorId = input.required<string>();
  readonly informe = input<InformeContraparte | null | undefined>(null);
  readonly evaluacion = input<EvaluacionJuez | null | undefined>(null);
  /** Falso si el borrador está descartado o sigue redactándose. */
  readonly puedePedir = input(true);

  readonly revision = signal<RevisionVista | null>(null);
  readonly cargando = signal(true);
  readonly pidiendo = signal(false);
  readonly mensaje = signal<string | null>(null);
  readonly confirmacion = signal<ConfirmarAnonimizacion | null>(null);
  readonly enCurso = computed(() => this.revision()?.estado === 'en_curso');
  readonly conteo = computed(() => {
    const c = this.revision()?.conteo;
    return c ? ORDEN_SEVERIDAD.map((clave) => ({ clave, etiqueta: SEVERIDAD[clave].etiqueta, clase: SEVERIDAD[clave].clase, total: c[clave] })).filter((x) => x.total > 0) : [];
  });

  constructor() {
    // Las revisiones anteriores se leen en silencio: si falla, se muestra el estado vacío.
    toObservable(computed(() => ({ caso: this.casoId(), id: this.borradorId() }))).pipe(
      switchMap(({ caso, id }) => {
        this.sondeo?.unsubscribe();
        this.mensaje.set(null);
        this.cargando.set(true);
        this.revision.set(null);
        return this.service.deBorrador(caso, id).pipe(
          switchMap((lista) => {
            const ultima = [...lista].sort((a, b) => fechaParaMostrar(b.createdAt).getTime() - fechaParaMostrar(a.createdAt).getTime())[0];
            if (!ultima) {
              this.cargando.set(false);
              return EMPTY;
            }
            return this.service.obtener(caso, ultima.id);
          }),
          catchError(() => {
            this.cargando.set(false);
            return EMPTY;
          })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((r) => this.seguir(r.id, r));
  }

  cancelar(): void {
    this.confirmacion.set(null);
  }

  /** Sin `huella` es la petición normal; si el borrador se editó a mano el servidor pide confirmar el texto anonimizado (409). */
  pedir(huella?: string): void {
    this.pidiendo.set(true);
    this.mensaje.set(null);
    this.service.crear(this.casoId(), { borradorId: this.borradorId(), ...(huella ? { huella } : {}) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this.pidiendo.set(false);
        this.confirmacion.set(null);
        this.seguir(r.id, r);
      },
      error: (err: HttpErrorResponse) => {
        this.pidiendo.set(false);
        const c = confirmacionDeRevision(err);
        if (c) {
          this.confirmacion.set(c);
          return;
        }
        this.confirmacion.set(null);
        this.mensaje.set(mensajeErrorRevision(err));
        if ((err.error as { codigo?: string } | null)?.codigo === 'texto_cambio') this.recargar();
      }
    });
  }

  /** El texto cambió: se vuelve a leer la última revisión para no mostrar datos viejos. */
  private recargar(): void {
    this.service.deBorrador(this.casoId(), this.borradorId()).pipe(
      switchMap((lista) => (lista[0] ? this.service.obtener(this.casoId(), lista[0].id) : EMPTY)),
      catchError(() => EMPTY),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((r) => this.seguir(r.id, r));
  }

  private seguir(id: string, inicial: RevisionVista): void {
    this.sondeo?.unsubscribe();
    this.revision.set(inicial);
    this.cargando.set(false);
    if (inicial.estado === 'fallido') this.mensaje.set(mensajeErrorTarea(inicial.errorCodigo));
    if (inicial.estado !== 'en_curso') return;
    this.sondeo = this.service.seguir(this.casoId(), id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this.revision.set(r);
        if (r.estado === 'fallido') this.mensaje.set(mensajeErrorTarea(r.errorCodigo));
      },
      error: () => this.mensaje.set('La revisión tarda demasiado. Vuelve a abrir el borrador más tarde.')
    });
  }

  fecha(valor: string): string {
    return fechaParaMostrar(valor).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
}
