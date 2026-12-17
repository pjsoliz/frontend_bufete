import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AdmisionesService } from '../../../../core/services/admisiones.service';
import { Abogado, AbogadosService } from '../../../../core/services/abogados.service';
import { AuthService } from '../../../../core/services/auth.service';
import { SwalService } from '../../../../core/services/swal.service';
import { AdmisionResumen, EstadoAnonimizacionAdmision } from '../../../../core/models/admision.model';
import { mensajeErrorAdmision } from '../../../../core/utils/admision-errores';
import { fechaParaMostrar } from '../../../../core/utils/fechas';
import { ESTADO_ANON } from '../../caso-documentos/anonimizar-documento-boton.component';

const ESTADO_TAREA: Record<string, string> = {
  en_cola: 'En cola',
  procesando: 'Analizando',
  completada: 'Análisis listo',
  fallida: 'Análisis fallido'
};

@Component({
  standalone: true,
  selector: 'app-admision-list',
  imports: [FormsModule, LucideAngularModule],
  templateUrl: './admision-list.component.html',
  styleUrls: ['../admision.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdmisionListComponent implements OnInit {
  private service = inject(AdmisionesService);
  private abogadosService = inject(AbogadosService);
  private router = inject(Router);
  private swal = inject(SwalService);
  private destroyRef = inject(DestroyRef);
  readonly esAdmin = inject(AuthService).isAdmin();

  readonly admisiones = signal<AdmisionResumen[]>([]);
  readonly cargando = signal(true);
  readonly errorCarga = signal(false);
  readonly creando = signal(false);
  readonly descartando = signal<ReadonlySet<string>>(new Set());

  readonly abogados = signal<Abogado[]>([]);
  readonly eligiendoAbogado = signal(false);
  readonly abogadoElegido = signal('');
  readonly errorAbogados = signal(false);

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(false);
    this.service.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (lista) => {
        this.admisiones.set(Array.isArray(lista) ? lista : []);
        this.cargando.set(false);
      },
      error: () => {
        this.errorCarga.set(true);
        this.cargando.set(false);
      }
    });
  }

  nueva(): void {
    if (this.creando()) return;
    if (!this.esAdmin) {
      this.crear();
      return;
    }
    this.eligiendoAbogado.set(true);
    if (this.abogados().length > 0) return;
    this.errorAbogados.set(false);
    this.abogadosService.getAbogados().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (lista) => this.abogados.set(lista.filter((a) => a.activo !== false)),
      error: () => this.errorAbogados.set(true)
    });
  }

  cancelarEleccion(): void {
    this.eligiendoAbogado.set(false);
    this.abogadoElegido.set('');
  }

  crear(): void {
    const abogadoId = this.esAdmin ? this.abogadoElegido() : undefined;
    if (this.esAdmin && !abogadoId) return;
    this.creando.set(true);
    this.service.crear(abogadoId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (a) => {
        this.creando.set(false);
        this.router.navigate(['/casos/admision', a.id]);
      },
      error: (err: HttpErrorResponse) => {
        this.creando.set(false);
        this.swal.error('No se pudo crear la admisión', mensajeErrorAdmision(err));
      }
    });
  }

  continuar(a: AdmisionResumen): void {
    this.router.navigate(['/casos/admision', a.id]);
  }

  async descartar(a: AdmisionResumen): Promise<void> {
    if (this.descartando().has(a.id)) return;
    const ok = await this.swal.confirmDelete(
      '¿Descartar admisión?',
      'Se borrarán sus documentos y archivos del servidor. No se puede deshacer.'
    );
    if (!ok) return;
    this.descartando.update((s) => new Set(s).add(a.id));
    const quitar = (): void => {
      this.descartando.update((s) => { const c = new Set(s); c.delete(a.id); return c; });
    };
    this.service.descartar(a.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        quitar();
        this.admisiones.update((l) => l.filter((x) => x.id !== a.id));
        this.swal.toast('Admisión descartada');
      },
      error: (err: HttpErrorResponse) => {
        quitar();
        if (err.status === 404) {
          this.admisiones.update((l) => l.filter((x) => x.id !== a.id));
          return;
        }
        this.swal.error('No se pudo descartar', mensajeErrorAdmision(err));
      }
    });
  }

  fecha(valor: string): string {
    return fechaParaMostrar(valor).toLocaleDateString('es-ES', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  anon(estado: EstadoAnonimizacionAdmision): { etiqueta: string; clase: string } {
    const conocido = estado === 'sin_documentos' ? undefined : ESTADO_ANON[estado];
    return conocido ?? { etiqueta: 'Sin documentos', clase: 'badge-neutral' };
  }

  tarea(estado?: string | null): string {
    return estado ? ESTADO_TAREA[estado] ?? estado : 'Sin analizar';
  }
}
