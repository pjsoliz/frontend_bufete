import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../core/services/auth.service';
import { SelectorAbogadoComponent } from '../compartido/selector-abogado.component';
import { AdmisionesService } from '../../../core/services/admisiones.service';
import { SwalService } from '../../../core/services/swal.service';
import { TipoVinculo } from '../../../core/models/agente.model';
import { AdmisionDetalle, ConfirmarTodoRespuesta, PropuestaAdmision } from '../../../core/models/admision.model';
import { DocumentoResumen } from '../../../core/models/documento.model';
import { mensajeErrorAdmision } from '../../../core/utils/admision-errores';
import { PasoAnalisisComponent } from '../../casos/admision/pasos/paso-analisis.component';
import { PropuestaDatosComponent } from '../../casos/admision/pasos/propuesta-datos.component';
import { AnonimizacionRevisionComponent } from '../../casos/anonimizacion-revision/anonimizacion-revision.component';
import { SubidaDocumentosComponent } from '../compartido/subida-documentos.component';
import { AdmisionClientesComponent, ClientesElegidos } from './admision-clientes.component';
import { AdmisionCasoCitaComponent, CasoYCita } from './admision-caso-cita.component';

/** Panel «Nuevo asunto desde documento»: documento → análisis → clientes, caso y cita en una sola confirmación. */
@Component({
  standalone: true,
  selector: 'app-accion-admision',
  imports: [LucideAngularModule, SelectorAbogadoComponent, SubidaDocumentosComponent, PasoAnalisisComponent, PropuestaDatosComponent, AnonimizacionRevisionComponent, AdmisionClientesComponent, AdmisionCasoCitaComponent],
  templateUrl: './accion-admision.component.html',
  styleUrl: './accion-admision.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AccionAdmisionComponent implements OnInit {
  private admisiones = inject(AdmisionesService);
  private swal = inject(SwalService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  readonly esAdmin = inject(AuthService).isAdmin();
  readonly abogadoElegido = signal('');

  readonly vinculo = output<{ tipo: TipoVinculo; id: string }>();
  readonly cerrar = output<void>();

  readonly pasos = ['Documento', 'Análisis', 'Confirmar'];
  readonly admisionId = signal('');
  readonly paso = signal(1);
  readonly detalle = signal<AdmisionDetalle | null>(null);
  readonly documentos = signal<DocumentoResumen[]>([]);
  readonly revisando = signal<string | null>(null);
  readonly recarga = signal(0);
  readonly propuesta = signal<PropuestaAdmision | null>(null);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly clientes = signal<ClientesElegidos | null>(null);
  readonly casoCita = signal<CasoYCita | null>(null);
  readonly enviando = signal(false);
  readonly creado = signal<ConfirmarTodoRespuesta | null>(null);

  readonly todosRevisados = computed(() => this.documentos().length > 0 && this.documentos().every((d) => d.estadoAnonimizacion === 'revisado'));
  readonly analizada = computed(() => this.detalle()?.ultimaTarea?.estado === 'completada');
  readonly puedeConfirmar = computed(() => !!this.clientes() && !!this.casoCita() && !this.enviando());

  constructor() {
    this.destroyRef.onDestroy(() => this.descartarSiVacia());
  }

  ngOnInit(): void {
    // El admin debe elegir primero a qué abogado pertenece la admisión.
    if (this.esAdmin) this.cargando.set(false);
    else this.iniciar();
  }

  iniciar(): void {
    if (this.esAdmin && !this.abogadoElegido()) return;
    this.cargando.set(true);
    this.error.set(null);
    this.admisiones.crear(this.esAdmin ? this.abogadoElegido() : undefined).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (a) => {
        this.admisionId.set(a.id);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.error.set(mensajeErrorAdmision(err));
      }
    });
  }

  /** Una admisión sin documentos ni caso no sirve de nada: se borra al cerrar el panel. */
  private descartarSiVacia(): void {
    const id = this.admisionId();
    if (id && !this.creado() && this.documentos().length === 0) this.admisiones.descartar(id).subscribe({ error: () => undefined });
  }

  irAnalisis(): void {
    this.paso.set(2);
    this.cargarDetalle();
  }

  cargarDetalle(): void {
    this.admisiones.obtener(this.admisionId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (d) => {
        this.detalle.set(d);
        this.documentos.set(d.documentos);
      },
      error: () => this.error.set('No se pudo actualizar la admisión.')
    });
  }

  verPropuesta(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.admisiones.propuesta(this.admisionId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        this.propuesta.set(p);
        this.cargando.set(false);
        this.paso.set(3);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.error.set(mensajeErrorAdmision(err));
      }
    });
  }

  alVolverDeRevision(): void {
    this.revisando.set(null);
    this.recarga.update((v) => v + 1);
    this.cargarDetalle();
  }

  async confirmar(): Promise<void> {
    const c = this.clientes();
    const k = this.casoCita();
    if (!c || !k || this.enviando()) return;
    const ok = await this.swal.confirm(
      '¿Crear cliente(s), caso y cita?',
      'Se creará todo con los datos que ves y se vincularán los documentos.',
      'Sí, crear'
    );
    if (!ok) return;
    this.enviando.set(true);
    this.error.set(null);
    this.admisiones.confirmarTodo(this.admisionId(), {
      cliente: c.principal,
      ...(c.adicionales.length > 0 ? { clientesAdicionales: c.adicionales } : {}),
      caso: k.caso,
      ...(k.cita ? { cita: k.cita } : {})
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this.enviando.set(false);
        this.creado.set(r);
        this.vinculo.emit({ tipo: 'admision', id: this.admisionId() });
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        const codigo = (err.error as { codigo?: string } | null)?.codigo;
        this.error.set(err.status === 409 && codigo === 'cita_no_disponible'
          ? 'Ese horario no está disponible. No se creó nada: elige otra fecha u hora.'
          : mensajeErrorAdmision(err));
      }
    });
  }

  verCaso(id: string): void {
    this.cerrar.emit();
    this.router.navigate(['/casos', id]);
  }
}
