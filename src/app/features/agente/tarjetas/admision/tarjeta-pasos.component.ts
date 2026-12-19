import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, of, switchMap, takeUntil, takeWhile, throwError, timer } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AdmisionesService } from '../../../../core/services/admisiones.service';
import { IaService } from '../../../../core/services/ia.service';
import { SwalService } from '../../../../core/services/swal.service';
import { AdmisionDetalle, ConfirmarPasos, ConfirmarPasosRespuesta } from '../../../../core/models/admision.model';
import { mensajeErrorAdmision, mensajeErrorPasos } from '../../../../core/utils/admision-errores';
import { bloqueoDeGuardia, mensajeErrorTarea } from '../../../../core/utils/ia-errores';
import { PasoCasoComponent } from './paso-caso.component';
import { PasoCitaComponent } from './paso-cita.component';
import { PasoClienteComponent } from './paso-cliente.component';
import { PasosAdmisionEstado } from './pasos-admision.state';
import { ResumenAdmisionComponent } from './resumen-admision.component';

const SONDEO_MS = 2000;
const TOPE_MS = 4 * 60 * 1000;
const enCurso = (d: AdmisionDetalle): boolean => !d.ultimaTarea || d.ultimaTarea.estado === 'en_cola' || d.ultimaTarea.estado === 'procesando';

/**
 * «¿Qué hacemos con este documento?»: pasos independientes y opcionales (cliente, caso, cita) y un único «Guardar».
 * Primero prepara la propuesta (tarea `admision` sobre los documentos revisados) y luego deja elegir.
 */
@Component({
  standalone: true,
  selector: 'app-tarjeta-pasos',
  imports: [LucideAngularModule, PasoClienteComponent, PasoCasoComponent, PasoCitaComponent, ResumenAdmisionComponent],
  providers: [PasosAdmisionEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../tarjeta.css', './admision.css'],
  template: `
    <article class="ta-tarjeta" aria-label="¿Qué hacemos con este documento?">
      <header class="ta-cabecera">
        <h4 class="ta-titulo titulo-icono"><i-lucide name="file-plus" [size]="17"></i-lucide><span>¿Qué hacemos con este documento?</span></h4>
        @if (resultado()) { <span class="badge badge-success">Guardado</span> } @else if (descartada()) { <span class="badge badge-neutral">Descartado</span> }
      </header>

      @if (resultado(); as r) {
        <app-resumen-admision [resultado]="r" />
      } @else if (descartada()) {
        <p class="ta-vacia"><i-lucide name="info" [size]="15"></i-lucide> Se descartó el documento con su análisis. No se guardó nada.</p>
      } @else if (error(); as e) {
        <div class="alert alert-danger" role="alert"><i-lucide name="alert-circle" [size]="16"></i-lucide><span>{{ e }}</span></div>
        @if (reintentable()) { <div class="ta-acciones"><button type="button" class="btn btn-secondary btn-sm" (click)="preparar(true)">Reintentar</button></div> }
      } @else if (sinPreparar()) {
        <p class="pa-nota"><i-lucide name="info" [size]="13"></i-lucide> Este documento aún no tiene los datos preparados para guardar el cliente, el caso o la cita.</p>
        <div class="ta-acciones"><button type="button" class="btn btn-primary btn-sm" (click)="preparar(true)"><i-lucide name="sparkles" [size]="15"></i-lucide><span>Preparar guardado</span></button></div>
      } @else if (estado.errorPropuesta(); as e) {
        <div class="alert alert-danger" role="alert"><i-lucide name="alert-circle" [size]="16"></i-lucide><span>{{ e }}</span></div>
        <div class="ta-acciones"><button type="button" class="btn btn-secondary btn-sm" (click)="estado.cargarPropuesta()">Reintentar</button></div>
      } @else if (!estado.propuesta()) {
        <div class="ta-estado" role="status" aria-live="polite"><div class="spinner spinner-sm spinner-gold"></div><span>Buscando si el cliente ya existe y preparando los datos…</span></div>
      } @else {
        <p class="pa-nota"><i-lucide name="info" [size]="13"></i-lucide> Propuesta de la IA (proveedor de prueba). Elige qué hacer en cada paso y corrige lo que haga falta; no se guarda nada hasta pulsar «Guardar».</p>
        <app-paso-cliente />
        <app-paso-caso />
        <app-paso-cita />
        @if (errorGuardar(); as e) {
          <div class="alert alert-danger" role="alert"><i-lucide name="alert-circle" [size]="16"></i-lucide><span>{{ e }}</span></div>
        }
        <div class="ta-acciones">
          <button type="button" class="btn btn-primary" [disabled]="!estado.puedeGuardar() || enviando()" (click)="guardar()">
            <i-lucide name="save" [size]="16"></i-lucide><span>{{ enviando() ? 'Guardando…' : 'Guardar' }}</span>
          </button>
          <button type="button" class="btn btn-secondary" [disabled]="enviando()" (click)="descartar()">
            <i-lucide name="trash-2" [size]="16"></i-lucide><span>Solo estaba probando, descartar</span>
          </button>
        </div>
        @if (!estado.puedeGuardar() && !enviando()) { <small class="ag-muted">Para guardar, decide el cliente y qué hacer con el caso.</small> }
      }
    </article>
  `
})
export class TarjetaPasosComponent implements OnInit {
  private admisiones = inject(AdmisionesService);
  private ia = inject(IaService);
  private swal = inject(SwalService);
  private destroyRef = inject(DestroyRef);
  readonly estado = inject(PasosAdmisionEstado);

  readonly admisionId = input.required<string>();
  /** La admisión se consumió (guardada o descartada): el resto de la tarjeta ya no aplica. */
  readonly consumida = output<ConfirmarPasosRespuesta | null>();
  /** Solo en la sesión en que se analizó el documento se crea la tarea de IA sola; en tarjetas antiguas se pide con un botón. */
  readonly crearAuto = input(false);
  readonly sinPreparar = signal(false);

  readonly error = signal<string | null>(null);
  readonly reintentable = signal(false);
  readonly errorGuardar = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly resultado = signal<ConfirmarPasosRespuesta | null>(null);
  readonly descartada = signal(false);

  ngOnInit(): void {
    this.preparar(this.crearAuto());
  }

  /** Asegura la tarea `admision` (la crea si no hay o falló) y espera a que termine para pedir la propuesta. */
  preparar(crear: boolean): void {
    this.error.set(null);
    this.sinPreparar.set(false);
    const id = this.admisionId();
    this.admisiones.obtener(id).pipe(
      switchMap((d) => this.asegurarTarea(d, crear)),
      switchMap(() => timer(0, SONDEO_MS).pipe(
        switchMap(() => this.admisiones.obtener(id)),
        takeWhile(enCurso, true),
        takeUntil(timer(TOPE_MS).pipe(switchMap(() => throwError(() => new Error('tiempo_espera')))))
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (d) => {
        if (enCurso(d)) return;
        if (d.ultimaTarea?.estado === 'completada') this.estado.iniciar(id);
        else this.fallar(mensajeErrorTarea(d.ultimaTarea?.errorCodigo ?? null), true);
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) this.fallar(err.status === 404 ? 'Esta admisión ya se guardó o se descartó.' : bloqueoDeGuardia(err)?.mensaje ?? mensajeErrorAdmision(err), err.status !== 404);
        else if (err instanceof Error && err.message === 'sin_documento_revisado') this.fallar('No hay un documento con la anonimización revisada. Revísala y vuelve a intentarlo.', false);
        else this.fallar('La IA tardó demasiado. Inténtalo de nuevo.', true);
      }
    });
  }

  private asegurarTarea(d: AdmisionDetalle, crear: boolean): Observable<AdmisionDetalle> {
    const t = d.ultimaTarea;
    if (t && !(t.estado === 'fallida' && crear)) return of(d);
    if (!crear) {
      this.sinPreparar.set(true);
      return EMPTY;
    }
    const documentoIds = d.documentos.filter((x) => x.estadoAnonimizacion === 'revisado').map((x) => x.id);
    if (documentoIds.length === 0) return throwError(() => new Error('sin_documento_revisado'));
    return this.ia.crearTarea(d.id, 'admision', documentoIds).pipe(switchMap(() => of(d)));
  }

  guardar(): void {
    const cliente = this.estado.cliente();
    const caso = this.estado.caso();
    if (!cliente || !caso || !this.estado.puedeGuardar() || this.enviando()) return;
    const cita = this.estado.cita();
    const cuerpo: ConfirmarPasos = { cliente, caso, cita: cita ? { datos: cita } : null };
    this.enviando.set(true);
    this.errorGuardar.set(null);
    this.admisiones.confirmarPasos(this.admisionId(), cuerpo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this.enviando.set(false);
        this.resultado.set(r);
        this.consumida.emit(r);
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.errorGuardar.set(mensajeErrorPasos(err));
      }
    });
  }

  async descartar(): Promise<void> {
    const ok = await this.swal.confirm('¿Descartar este documento?', 'Se eliminarán el documento y su análisis. No se guardará ningún cliente, caso ni cita.', 'Sí, descartar');
    if (!ok) return;
    this.enviando.set(true);
    this.errorGuardar.set(null);
    this.admisiones.descartar(this.admisionId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.enviando.set(false);
        this.descartada.set(true);
        this.consumida.emit(null);
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.errorGuardar.set(mensajeErrorPasos(err));
      }
    });
  }

  private fallar(mensaje: string, reintentable: boolean): void {
    this.error.set(mensaje);
    this.reintentable.set(reintentable);
  }
}
