import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AdmisionesService } from '../../../../core/services/admisiones.service';
import { SwalService } from '../../../../core/services/swal.service';
import { ConfirmarAdmision, PropuestaAdmision } from '../../../../core/models/admision.model';
import { mensajeErrorAdmision } from '../../../../core/utils/admision-errores';
import { PropuestaDatosComponent } from './propuesta-datos.component';
import { PropuestaFormularioComponent } from './propuesta-formulario.component';

/** Paso 4: propuesta de la IA (solo en memoria), selector de cliente y confirmación. */
@Component({
  standalone: true,
  selector: 'app-admision-paso-propuesta',
  imports: [FormsModule, LucideAngularModule, PropuestaDatosComponent, PropuestaFormularioComponent],
  styleUrls: ['../admision.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card">
      <div class="panel-cuerpo">
        <h2 class="card-title">Propuesta</h2>
        <div class="alert alert-warning" role="note">
          <i-lucide name="alert-triangle" [size]="16"></i-lucide>
          <span>Propuesta generada por IA (proveedor de prueba). Revisa cada dato antes de confirmar.</span>
        </div>

        @if (propuesta(); as p) {
          @if (error(); as e) {
            <div class="alert alert-danger" role="alert">
              <i-lucide name="alert-circle" [size]="16"></i-lucide>
              <span>{{ e }}</span>
              <button type="button" class="btn btn-secondary btn-sm" (click)="cargar(parteSolicitada())">Reintentar</button>
            </div>
          }
          @if (p.partes.length > 0) {
            @for (k of claveSelector(); track k) {
              <div class="form-group">
                <label class="form-label" for="pp-parte">¿Quién es el cliente?</label>
                <select id="pp-parte" class="form-control" [ngModel]="parte()" (ngModelChange)="cambiarParte($event)"
                  [disabled]="enviando() || cargando()">
                  @for (par of p.partes; track $index) {
                    <option [ngValue]="$index">{{ par.rol || 'Parte' }}: {{ par.nombre || 'sin nombre' }}</option>
                  }
                </select>
              </div>
            }
          }
          @if (cargando()) {
            <div class="fila-acciones text-muted" role="status" aria-live="polite">
              <div class="spinner spinner-sm spinner-gold"></div>
              <span>Cargando la parte elegida…</span>
            </div>
          }
          @for (k of claveFormulario(); track k) {
            <app-propuesta-datos [propuesta]="p" />
            <app-propuesta-formulario [propuesta]="p" [enviando]="enviando()" (confirmar)="confirmar($event)" />
          }
        } @else if (cargando()) {
          <div class="estado-centro" role="status">
            <div class="spinner spinner-gold"></div>
            <p class="text-muted">Preparando la propuesta...</p>
          </div>
        } @else if (error(); as e) {
          <div class="alert alert-danger" role="alert">
            <i-lucide name="alert-circle" [size]="16"></i-lucide>
            <span>{{ e }}</span>
            @if (sinAnalisis()) {
              <button type="button" class="btn btn-secondary btn-sm" (click)="irAAnalisis.emit()">Ir a analizar</button>
            } @else {
              <button type="button" class="btn btn-secondary btn-sm" (click)="cargar(parteSolicitada())">Reintentar</button>
            }
          </div>
        }
      </div>
    </div>
  `
})
export class PasoPropuestaComponent implements OnInit {
  private service = inject(AdmisionesService);
  private swal = inject(SwalService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  readonly admisionId = input.required<string>();
  readonly irAAnalisis = output<void>();
  readonly admisionInexistente = output<void>();

  readonly propuesta = signal<PropuestaAdmision | null>(null);
  /** Parte mostrada ahora (la de la propuesta cargada). */
  readonly parte = signal<number | undefined>(undefined);
  /** Última parte pedida al servidor; es la que usa «Reintentar». */
  readonly parteSolicitada = signal<number | undefined>(undefined);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly sinAnalisis = signal(false);
  readonly enviando = signal(false);
  /** Al cambiar la clave se recrea el bloque (selector o formulario con datos nuevos). */
  private readonly versionSelector = signal(0);
  private readonly versionFormulario = signal(0);
  readonly claveSelector = computed(() => [this.versionSelector()]);
  readonly claveFormulario = computed(() => [this.versionFormulario()]);

  private readonly formulario = viewChild(PropuestaFormularioComponent);
  private peticion: Subscription | null = null;

  ngOnInit(): void {
    this.cargar();
  }

  cargar(parte?: number): void {
    this.peticion?.unsubscribe();
    this.parteSolicitada.set(parte);
    this.cargando.set(true);
    this.error.set(null);
    this.sinAnalisis.set(false);
    this.peticion = this.service.propuesta(this.admisionId(), parte).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        this.parte.set(parte ?? p.parteCliente ?? undefined);
        this.propuesta.set(p);
        this.versionFormulario.update((v) => v + 1);
        this.versionSelector.update((v) => v + 1);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        if (err.status === 404) {
          this.swal.toast('La admisión ya no existe', 'error');
          this.admisionInexistente.emit();
          return;
        }
        // Se conserva la propuesta anterior; el selector vuelve a la parte que sigue mostrada
        this.versionSelector.update((v) => v + 1);
        this.sinAnalisis.set(err.status === 409);
        this.error.set(mensajeErrorAdmision(err));
      }
    });
  }

  async cambiarParte(indice: number): Promise<void> {
    if (this.enviando() || this.cargando()) return;
    if (this.formulario()?.form.dirty) {
      const ok = await this.swal.confirm(
        '¿Cambiar de parte?',
        'Perderás los cambios que hiciste en el formulario.',
        'Sí, cambiar'
      );
      if (!ok) {
        this.versionSelector.update((v) => v + 1);
        return;
      }
    }
    this.cargar(indice);
  }

  confirmar(cuerpo: ConfirmarAdmision): void {
    if (this.enviando()) return;
    this.swal.confirm(
      '¿Confirmar y crear el caso?',
      'Se creará el caso con estos datos y se vincularán los documentos.',
      'Sí, crear caso'
    ).then((ok) => {
      if (!ok || this.enviando()) return;
      this.enviando.set(true);
      this.service.confirmar(this.admisionId(), cuerpo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (caso) => {
          this.enviando.set(false);
          this.swal.toast('Caso creado desde la admisión');
          this.router.navigate(['/casos', caso.id]);
        },
        error: (err: HttpErrorResponse) => {
          this.enviando.set(false);
          this.swal.error('No se pudo crear el caso', mensajeErrorAdmision(err));
        }
      });
    });
  }
}
