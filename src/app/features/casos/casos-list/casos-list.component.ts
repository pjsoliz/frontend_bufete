import { Component, DestroyRef, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, debounce, switchMap, timer } from 'rxjs';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { EstadoFicha, tituloFicha } from '../../../shared/modal/estado-ficha';
import { CasoDetalleComponent } from '../caso-detalle/caso-detalle.component';
import { CasoFormComponent } from '../caso-form/caso-form.component';
import { FormsModule } from '@angular/forms';
import { CasosService, Caso } from '../../../core/services/casos.service';
import { ArchivoService } from '../../../core/services/archivo.service';
import { POR_PAGINA } from '../../../core/models/listado.model';
import { PaginadorComponent } from '../../../shared/paginador/paginador.component';
import { SwalService } from '../../../core/services/swal.service';
import { LucideAngularModule } from 'lucide-angular';
import { diasHasta, fechaParaMostrar } from '../../../core/utils/fechas';

const ESTADO_LABELS: Record<string, string> = {
  en_evaluacion: 'En Evaluación',
  en_proceso: 'En Proceso',
  audiencia: 'Audiencia',
  sentencia: 'Sentencia',
  cerrado: 'Cerrado',
  archivado: 'Archivado'
};

const ESTADO_CLASES: Record<string, string> = {
  en_evaluacion: 'badge-warning',
  en_proceso: 'badge-info',
  audiencia: 'badge-primary',
  sentencia: 'badge-secondary',
  cerrado: 'badge-success',
  archivado: 'badge-neutral'
};

@Component({
  standalone: true,
  selector: 'app-casos-list',
  imports: [CommonModule, RouterModule, FormsModule, LucideAngularModule, ModalComponent, CasoDetalleComponent, CasoFormComponent, PaginadorComponent],
  templateUrl: './casos-list.component.html',
  styleUrls: ['./casos-list.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CasosListComponent {
  private casosService = inject(CasosService);
  readonly ficha = signal<EstadoFicha | null>(null);
  readonly tituloModal = computed(() => tituloFicha(this.ficha(), 'caso', 'el'));
  private swal = inject(SwalService);
  private archivo = inject(ArchivoService);
  private destroyRef = inject(DestroyRef);

  readonly casos = signal<Caso[]>([]);
  readonly loading = signal(true);
  readonly filtroEstado = signal('todos');
  readonly filtroBusqueda = signal('');
  readonly orden = signal<'reciente' | 'vencimiento'>('reciente');

  readonly pagina = signal(1);
  readonly total = signal(0);
  readonly porPagina = POR_PAGINA;
  private readonly version = signal(0);

  constructor() {
    // El servidor busca, filtra, ordena y pagina. Al teclear se espera un momento para no pedir por cada letra.
    toObservable(computed(() => ({ pagina: this.pagina(), estado: this.filtroEstado(), busqueda: this.filtroBusqueda(), orden: this.orden(), v: this.version() }))).pipe(
      debounce((f) => timer(f.busqueda ? 250 : 0)),
      switchMap((f) => this.casosService.getPagina(f).pipe(catchError(() => {
        this.loading.set(false);
        this.swal.error('Error de carga', 'No se pudieron obtener los casos jurídicos.');
        return EMPTY;
      }))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(({ filas, total }) => {
      this.casos.set(filas);
      this.total.set(total);
      this.loading.set(false);
      // Se archivó lo último de la página final: se vuelve a la anterior.
      if (filas.length === 0 && this.pagina() > 1) this.pagina.update((p) => p - 1);
    });
  }

  cargarCasos(): void { this.version.update((v) => v + 1); }
  buscar(valor: string): void { this.filtroBusqueda.set(valor); this.pagina.set(1); }
  cambiarEstado(valor: string): void { this.filtroEstado.set(valor); this.pagina.set(1); }
  cambiarOrden(valor: 'reciente' | 'vencimiento'): void { this.orden.set(valor); this.pagina.set(1); }

  /** Vencimiento del caso: rojo si ya pasó, ámbar si faltan 7 días o menos. Los casos cerrados o archivados no se marcan. */
  vence(caso: Caso): { texto: string; clase: string } | null {
    if (!caso.fechaProximoVencimiento) return null;
    const texto = fechaParaMostrar(caso.fechaProximoVencimiento).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
    if (caso.estado === 'cerrado' || caso.estado === 'archivado') return { texto, clase: '' };
    const dias = diasHasta(caso.fechaProximoVencimiento);
    return { texto, clase: dias < 0 ? 'badge badge-danger' : dias <= 7 ? 'badge badge-warning' : '' };
  }

  nuevoCaso(): void { this.ficha.set({ modo: 'nuevo' }); }
  cerrarFicha(): void { this.ficha.set(null); }
  /** Tras guardar o eliminar desde el modal: se cierra y se recarga la lista. */
  alCambiar(): void {
    this.ficha.set(null);
    this.cargarCasos();
  }
  verDetalle(id: string): void { this.ficha.set({ modo: 'ver', id }); }
  editarCaso(id: string, event: Event): void {
    event.stopPropagation();
    this.ficha.set({ modo: 'editar', id });
  }

  async archivar(caso: Caso): Promise<void> {
    const hecho = caso.estado === 'archivado' ? await this.archivo.restaurarCaso(caso) : await this.archivo.archivarCaso(caso);
    if (hecho) this.cargarCasos();
  }

  getEstadoTexto(estado: string): string { return ESTADO_LABELS[estado] ?? estado; }
  getEstadoClass(estado: string): string { return ESTADO_CLASES[estado] ?? 'badge-neutral'; }

  formatearFecha(fecha?: string | null): string {
    if (!fecha) return '-';
    return new Date(fecha + 'T00:00:00').toLocaleDateString('es-ES', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  }
}
