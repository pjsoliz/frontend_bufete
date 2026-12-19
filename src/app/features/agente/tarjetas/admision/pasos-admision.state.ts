import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Subscription, forkJoin } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { AdmisionesService } from '../../../../core/services/admisiones.service';
import { CitaConfirmar, PasoCaso, PasoCliente, PropuestaAdmision } from '../../../../core/models/admision.model';
import { mensajeErrorAdmision } from '../../../../core/utils/admision-errores';

export interface ItemCatalogo { id: string; nombre: string; }
export interface CasoOpcion { id: string; codigoCaso: string; titulo: string; estado: string; tipoCaso?: string | null; }
export interface TipoCatalogo extends ItemCatalogo { areaDerechoId: string; activo: boolean; }

/**
 * Estado compartido de la tarjeta «¿Qué hacemos con este documento?»: la propuesta, los catálogos y la decisión
 * de cada paso. Cada subcomponente de paso publica aquí su decisión (o `null` si está incompleta). Se provee en
 * la tarjeta, así que vive solo mientras ella exista.
 */
@Injectable()
export class PasosAdmisionEstado {
  private admisiones = inject(AdmisionesService);
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);
  private pedidoPropuesta?: Subscription;
  private pedidoCatalogos?: Subscription;

  readonly admisionId = signal('');
  readonly propuesta = signal<PropuestaAdmision | null>(null);
  readonly errorPropuesta = signal<string | null>(null);
  /** Falló el cambio de parte: se conserva la propuesta anterior y se avisa. */
  readonly errorParte = signal<string | null>(null);
  /** Casos del cliente existente elegido (los publica el paso 2). */
  readonly casosCliente = signal<CasoOpcion[]>([]);
  readonly areas = signal<ItemCatalogo[]>([]);
  readonly tipos = signal<TipoCatalogo[]>([]);
  readonly tiposCita = signal<ItemCatalogo[]>([]);

  /** Decisiones (null = sin decidir o incompleta). */
  readonly cliente = signal<PasoCliente | null>(null);
  readonly nombreCliente = signal('');
  readonly caso = signal<PasoCaso | null>(null);
  readonly cita = signal<CitaConfirmar | null>(null);
  /** La cita está activada pero le faltan datos: bloquea «Guardar». */
  readonly citaIncompleta = signal(false);

  readonly sinCaso = computed(() => this.caso()?.modo === 'omitir');
  /** La cita debe indicar área y tipo de caso: sin caso, o con un caso sin área o tipo. */
  readonly pideAreaTipo = computed(() => {
    const c = this.caso();
    if (!c) return false;
    if (c.modo === 'omitir') return true;
    if (c.modo === 'nuevo') return !c.datos.areaDerechoId || !c.datos.tipoCasoId;
    return !this.casosCliente().find((x) => x.id === c.casoId)?.tipoCaso;
  });
  readonly puedeGuardar = computed(() => !!this.cliente() && !!this.caso() && !this.citaIncompleta());

  iniciar(admisionId: string): void {
    this.admisionId.set(admisionId);
    this.pedidoCatalogos?.unsubscribe();
    this.pedidoCatalogos = forkJoin({
      areas: this.http.get<ItemCatalogo[]>(`${environment.apiUrl}/areas-derecho`),
      tipos: this.http.get<TipoCatalogo[]>(`${environment.apiUrl}/tipos-caso`, { params: { activo: 'true' } }),
      tiposCita: this.http.get<ItemCatalogo[]>(`${environment.apiUrl}/tipos-cita`)
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (c) => {
        this.areas.set(c.areas);
        this.tipos.set(c.tipos);
        this.tiposCita.set(c.tiposCita);
      },
      error: () => undefined // los catálogos son opcionales: sin ellos solo se pierden las listas
    });
    this.cargarPropuesta();
  }

  /** `parte` cambia qué parte del documento se toma como cliente. */
  cargarPropuesta(parte?: number): void {
    this.pedidoPropuesta?.unsubscribe();
    this.errorPropuesta.set(null);
    this.errorParte.set(null);
    this.pedidoPropuesta = this.admisiones.propuesta(this.admisionId(), parte).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => this.propuesta.set(p),
      error: (err: HttpErrorResponse) => {
        const m = mensajeErrorAdmision(err);
        if (this.propuesta()) this.errorParte.set(`No se pudo cambiar de cliente: ${m}`);
        else this.errorPropuesta.set(m);
      }
    });
  }

  tiposDelArea(areaId: string): TipoCatalogo[] {
    return this.tipos().filter((t) => t.activo && t.areaDerechoId === areaId);
  }
}
