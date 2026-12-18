import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, catchError, forkJoin, of } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { RedaccionService } from '../../../core/services/redaccion.service';
import { SwalService } from '../../../core/services/swal.service';
import { BorradorDetalle, CitaVerificada, FlujoRedaccion, EstadoCita, VersionBorrador } from '../../../core/models/redaccion.model';
import { ESTADO_BORRADOR, RIESGO, mensajeDelServidor } from '../../../core/utils/redaccion';
import { fechaParaMostrar } from '../../../core/utils/fechas';
import { BorradorContraparteComponent } from './borrador-contraparte.component';
import { BorradorJuezComponent } from './borrador-juez.component';

type Pestana = 'borrador' | 'contraparte' | 'juez' | 'historial';

const PESTANAS: ReadonlyArray<{ clave: Pestana; etiqueta: string }> = [
  { clave: 'borrador', etiqueta: 'Borrador' },
  { clave: 'contraparte', etiqueta: 'Contraparte' },
  { clave: 'juez', etiqueta: 'Juez' },
  { clave: 'historial', etiqueta: 'Historial' }
];

const ESTADO_CITA: Record<EstadoCita, { etiqueta: string; icono: string }> = {
  verificada: { etiqueta: 'Verificada', icono: 'check-circle' },
  no_verificada: { etiqueta: 'NO VERIFICADO', icono: 'x-circle' },
  derogada: { etiqueta: 'Derogada', icono: 'alert-triangle' }
};

@Component({
  standalone: true,
  selector: 'app-borrador-detalle',
  imports: [FormsModule, RouterLink, LucideAngularModule, BorradorContraparteComponent, BorradorJuezComponent],
  templateUrl: './borrador-detalle.component.html',
  styleUrls: ['./borrador-detalle.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BorradorDetalleComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private redaccion = inject(RedaccionService);
  private swal = inject(SwalService);
  private destroyRef = inject(DestroyRef);

  readonly pestanas = PESTANAS;
  readonly estadosCita = ESTADO_CITA;
  readonly estados = ESTADO_BORRADOR;
  readonly riesgos = RIESGO;

  readonly casoId = signal('');
  readonly borrador = signal<BorradorDetalle | null>(null);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly pestana = signal<Pestana>('borrador');
  readonly editando = signal(false);
  readonly textoEdicion = signal('');
  readonly ocupado = signal(false);

  readonly versiones = computed<VersionBorrador[]>(() => [...(this.borrador()?.versiones ?? [])].sort((a, b) => b.version - a.version));
  readonly flujoEnCurso = signal(false);
  private carga: Subscription | null = null;

  readonly puedeEditar = computed(() => this.borrador()?.estado === 'borrador' && !this.flujoEnCurso());
  readonly puedeAprobar = computed(() => this.borrador()?.estado === 'borrador' && !this.flujoEnCurso());
  readonly citas = computed<CitaVerificada[]>(() => this.borrador()?.citas ?? []);
  readonly hayNoVerificadas = computed(() => this.citas().some((c) => c.estado !== 'verificada'));
  readonly contenido = computed(() => this.borrador()?.contenido ?? null);
  readonly riesgo = computed(() => {
    const r = this.borrador()?.evaluacionJuez?.riesgo ?? this.borrador()?.riesgo;
    return r ? RIESGO[r] ?? null : null;
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      this.casoId.set(p.get('id') ?? '');
      this.cargar(p.get('borradorId') ?? '');
    });
  }

  private cargar(id: string): void {
    this.cargando.set(true);
    this.error.set(null);
    this.editando.set(false);
    this.borrador.set(null);
    this.flujoEnCurso.set(false);
    this.carga?.unsubscribe();
    this.carga = forkJoin({
      b: this.redaccion.obtenerBorrador(this.casoId(), id),
      flujos: this.redaccion.listarFlujos(this.casoId()).pipe(catchError(() => of([] as FlujoRedaccion[])))
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ b, flujos }) => {
        this.borrador.set(b);
        this.flujoEnCurso.set(flujos.some((f) => f.estado === 'en_curso' && f.id === b.flujoId));
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(err.status === 404 ? 'El borrador ya no existe.' : 'No se pudo cargar el borrador.');
        this.cargando.set(false);
      }
    });
  }

  elegir(p: Pestana): void {
    this.pestana.set(p);
  }

  alTeclearPestana(evento: KeyboardEvent, indice: number): void {
    const paso = evento.key === 'ArrowRight' ? 1 : evento.key === 'ArrowLeft' ? -1 : 0;
    if (!paso) return;
    evento.preventDefault();
    const nueva = PESTANAS[(indice + paso + PESTANAS.length) % PESTANAS.length].clave;
    this.pestana.set(nueva);
    document.getElementById('bd-tab-' + nueva)?.focus();
  }

  volver(): void {
    this.router.navigate(['/casos', this.casoId()]);
  }

  empezarEdicion(): void {
    const b = this.borrador();
    if (!b || !this.puedeEditar()) return;
    this.textoEdicion.set(b.texto);
    this.editando.set(true);
  }

  guardar(): void {
    const b = this.borrador();
    const texto = this.textoEdicion().trim();
    if (!b || this.ocupado() || !texto) return;
    this.ocupado.set(true);
    this.redaccion.editarBorrador(this.casoId(), b.id, texto).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (nuevo) => {
        this.ocupado.set(false);
        this.swal.toast('Se guardó una versión nueva');
        if (nuevo?.id) this.router.navigate(['/casos', this.casoId(), 'borradores', nuevo.id]);
        else this.volver();
      },
      error: (err: HttpErrorResponse) => {
        this.ocupado.set(false);
        this.swal.error('No se pudo guardar', mensajeDelServidor(err, 'Inténtalo de nuevo.'));
      }
    });
  }

  async aprobar(): Promise<void> {
    const b = this.borrador();
    if (!b || this.ocupado()) return;
    if (this.hayNoVerificadas()) {
      if (!(await this.confirmarCitas())) return;
      this.enviarAprobacion(b.id, true);
    } else if (await this.swal.confirm('¿Aprobar este borrador?', 'Las versiones aprobadas ya no se pueden editar.', 'Sí, aprobar')) {
      this.enviarAprobacion(b.id, false);
    }
  }

  private confirmarCitas(): Promise<boolean> {
    const noVerificadas = this.citas().filter((c) => c.estado === 'no_verificada').length;
    const derogadas = this.citas().filter((c) => c.estado === 'derogada').length;
    const partes: string[] = [];
    if (noVerificadas) partes.push(`${noVerificadas} no verificada${noVerificadas === 1 ? '' : 's'} (no se encontraron en el corpus)`);
    if (derogadas) partes.push(`${derogadas} derogada${derogadas === 1 ? '' : 's'} (el artículo ya no está vigente)`);
    return this.swal.confirm(
      'Hay citas sin verificar',
      `Citas con problemas: ${partes.join(' y ')}. Confirma que las revisaste y quieres aprobar de todos modos.`,
      'Aprobar con citas sin verificar'
    );
  }

  private enviarAprobacion(id: string, aceptar: boolean): void {
    this.ocupado.set(true);
    this.redaccion.aprobar(this.casoId(), id, aceptar).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.ocupado.set(false);
        this.swal.toast('Borrador aprobado');
        this.cargar(id);
      },
      error: async (err: HttpErrorResponse) => {
        this.ocupado.set(false);
        const codigo = (err.error as { codigo?: string } | null)?.codigo;
        if (err.status === 409 && codigo === 'citas_no_verificadas' && !aceptar) {
          if (await this.confirmarCitas()) this.enviarAprobacion(id, true);
          return;
        }
        this.swal.error('No se pudo aprobar', mensajeDelServidor(err, 'Inténtalo de nuevo.'));
      }
    });
  }

  async descartar(): Promise<void> {
    const b = this.borrador();
    if (!b || this.ocupado()) return;
    if (!(await this.swal.confirm('¿Descartar este borrador?', 'Quedará marcado como descartado.', 'Sí, descartar'))) return;
    this.ocupado.set(true);
    this.redaccion.descartar(this.casoId(), b.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.ocupado.set(false);
        this.swal.toast('Borrador descartado');
        this.cargar(b.id);
      },
      error: (err: HttpErrorResponse) => {
        this.ocupado.set(false);
        this.swal.error('No se pudo descartar', mensajeDelServidor(err, 'Inténtalo de nuevo.'));
      }
    });
  }

  exportar(): void {
    const b = this.borrador();
    if (!b || this.ocupado()) return;
    this.ocupado.set(true);
    this.redaccion.descargarDocx(this.casoId(), b.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (blob) => {
        this.ocupado.set(false);
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `borrador-v${b.version}.docx`;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (err: HttpErrorResponse) => {
        this.ocupado.set(false);
        this.swal.error('No se pudo exportar', mensajeDelServidor(err, 'Inténtalo de nuevo.'));
      }
    });
  }

  fecha(valor: string): string {
    return fechaParaMostrar(valor).toLocaleDateString('es-ES', { year: 'numeric', month: 'short', day: 'numeric' });
  }
}
