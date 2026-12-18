import { Injectable, signal } from '@angular/core';

export type ContenidoPanelCaso =
  | { tipo: 'analisis'; casoId: string; documentoId: string; analisisId?: string }
  | { tipo: 'borrador'; casoId: string; borradorId: string };

/** Estado del panel lateral de la pantalla del caso (análisis y borradores sin cambiar de ruta). */
@Injectable({ providedIn: 'root' })
export class CasoPanelService {
  readonly contenido = signal<ContenidoPanelCaso | null>(null);
  /** Sube cada vez que se cierra el panel: las listas del caso se refrescan. */
  readonly cierres = signal(0);

  abrirAnalisis(casoId: string, documentoId: string, analisisId?: string): void {
    this.contenido.set({ tipo: 'analisis', casoId, documentoId, analisisId });
  }

  abrirBorrador(casoId: string, borradorId: string): void {
    this.contenido.set({ tipo: 'borrador', casoId, borradorId });
  }

  cerrar(): void {
    if (this.contenido() === null) return;
    this.contenido.set(null);
    this.cierres.update((n) => n + 1);
  }
}
