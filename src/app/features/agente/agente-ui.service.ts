import { Injectable, signal } from '@angular/core';
import { RevisionVista } from '../../core/models/revision.model';
import { TipoEscrito } from '../../core/models/redaccion.model';
import { Intencion } from './acciones-rapidas';

export type VistaModal =
  | { tipo: 'analisis'; casoId: string; documentoId: string; analisisId: string; esAdmision?: boolean }
  | { tipo: 'borrador'; casoId: string; borradorId: string }
  | { tipo: 'revision'; revision: RevisionVista }
  | { tipo: 'anonimizacion'; casoId: string; documentoId: string; volver?: 'admision' };

/** Petición a la caja de mensaje: activar una acción rápida, con tipo de escrito y texto iniciales. */
export interface SolicitudComposer {
  intencion: Intencion | null;
  tipoEscrito?: TipoEscrito;
  texto?: string;
}

/**
 * Estado de interfaz compartido por las piezas del Agente: pila de ventanas (modales apilables),
 * peticiones a la caja de mensaje y señal de refresco de documentos. Se reinicia al salir de la pantalla.
 */
@Injectable({ providedIn: 'root' })
export class AgenteUiService {
  readonly pila = signal<VistaModal[]>([]);
  readonly solicitud = signal<SolicitudComposer | null>(null);
  /** Sube cada vez que se cierra una revisión de anonimización: los documentos deben recargarse. */
  readonly refrescoDocumentos = signal(0);
  /** Admisión cuya tarjeta de pasos espera al abogado (null si no hay ninguna). */
  readonly admisionPendiente = signal<string | null>(null);
  /** Sube cada vez que se pide enfocar la tarjeta de pasos de la admisión pendiente. */
  readonly enfocarAdmision = signal(0);

  abrir(vista: VistaModal): void {
    this.pila.update((p) => [...p, vista]);
  }

  cerrarUltima(): void {
    const ultima = this.pila().at(-1);
    this.pila.update((p) => p.slice(0, -1));
    if (ultima?.tipo === 'anonimizacion') this.refrescoDocumentos.update((n) => n + 1);
  }

  pedir(solicitud: SolicitudComposer): void {
    this.solicitud.set(solicitud);
  }

  reiniciar(): void {
    this.pila.set([]);
    this.solicitud.set(null);
    this.admisionPendiente.set(null);
    this.enfocarAdmision.set(0);
  }
}
