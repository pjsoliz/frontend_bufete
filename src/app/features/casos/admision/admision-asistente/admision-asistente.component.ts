import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AdmisionesService } from '../../../../core/services/admisiones.service';
import { SwalService } from '../../../../core/services/swal.service';
import { AdmisionDetalle } from '../../../../core/models/admision.model';
import { mensajeErrorAdmision } from '../../../../core/utils/admision-errores';
import { CasoDocumentosComponent } from '../../caso-documentos/caso-documentos.component';
import { PasoRevisionComponent } from '../pasos/paso-revision.component';
import { PasoAnalisisComponent } from '../pasos/paso-analisis.component';
import { PasoPropuestaComponent } from '../pasos/paso-propuesta.component';

interface DefPaso { numero: number; titulo: string; }

const PASOS: readonly DefPaso[] = [
  { numero: 1, titulo: 'Documentos' },
  { numero: 2, titulo: 'Revisión' },
  { numero: 3, titulo: 'Analizar con IA' },
  { numero: 4, titulo: 'Propuesta' }
];

@Component({
  standalone: true,
  selector: 'app-admision-asistente',
  imports: [LucideAngularModule, CasoDocumentosComponent, PasoRevisionComponent, PasoAnalisisComponent, PasoPropuestaComponent],
  templateUrl: './admision-asistente.component.html',
  styleUrls: ['../admision.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdmisionAsistenteComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(AdmisionesService);
  private swal = inject(SwalService);
  private destroyRef = inject(DestroyRef);

  readonly pasos = PASOS;
  readonly id = signal('');
  readonly detalle = signal<AdmisionDetalle | null>(null);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly paso = signal(1);
  readonly descartando = signal(false);

  readonly documentos = computed(() => this.detalle()?.documentos ?? []);
  readonly hayDocumentos = computed(() => this.documentos().length > 0);
  readonly analizada = computed(() => {
    const t = this.detalle()?.ultimaTarea;
    return !!t && t.estado === 'completada';
  });

  ngOnInit(): void {
    this.id.set(this.route.snapshot.paramMap.get('id') ?? '');
    const paso = Number(this.route.snapshot.queryParamMap.get('paso'));
    if (paso >= 1 && paso <= 4) this.paso.set(paso);
    this.cargar(true);
  }

  cargar(conSpinner = false): void {
    if (conSpinner) this.cargando.set(true);
    this.error.set(null);
    this.service.obtener(this.id()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (d) => {
        this.detalle.set(d);
        this.cargando.set(false);
        if (this.paso() === 4 && !this.puedeIr(4)) this.paso.set(1);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        if (err.status === 404) {
          this.alNoExistir();
          return;
        }
        this.error.set(mensajeErrorAdmision(err));
      }
    });
  }

  alNoExistir(): void {
    this.swal.toast('La admisión ya no existe', 'error');
    this.router.navigate(['/casos/admision']);
  }

  puedeIr(numero: number): boolean {
    if (numero === 1) return true;
    if (numero === 4) return this.analizada();
    return this.hayDocumentos();
  }

  ir(numero: number): void {
    if (this.puedeIr(numero)) this.paso.set(numero);
  }

  alTerminarAnalisis(): void {
    this.cargar();
  }

  async descartar(): Promise<void> {
    if (this.descartando()) return;
    const ok = await this.swal.confirmDelete(
      '¿Descartar admisión?',
      'Se borrarán sus documentos y archivos del servidor. No se puede deshacer.'
    );
    if (!ok) return;
    this.descartando.set(true);
    this.service.descartar(this.id()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.swal.toast('Admisión descartada');
        this.router.navigate(['/casos/admision']);
      },
      error: (err: HttpErrorResponse) => {
        this.descartando.set(false);
        if (err.status === 404) {
          this.router.navigate(['/casos/admision']);
          return;
        }
        this.swal.error('No se pudo descartar', mensajeErrorAdmision(err));
      }
    });
  }

  volver(): void {
    this.router.navigate(['/casos/admision']);
  }
}
