import { Injectable, inject } from '@angular/core';
import { Observable, switchMap } from 'rxjs';
import { AgenteService } from '../../core/services/agente.service';
import { AnalisisService } from '../../core/services/analisis.service';
import { RedaccionService } from '../../core/services/redaccion.service';
import { RevisionesService } from '../../core/services/revisiones.service';
import { MensajeVista } from '../../core/models/agente.model';
import { NuevoFlujo, PrevisualizacionInstrucciones } from '../../core/models/redaccion.model';

/**
 * Lanza las acciones del Agente con las rutas ya existentes y deja constancia en la conversación (vínculo).
 * Cada acción devuelve el mensaje de tipo `accion` creado; la tarjeta del hilo sigue el progreso por su cuenta.
 */
@Injectable({ providedIn: 'root' })
export class ChatAccionesService {
  private agente = inject(AgenteService);
  private analisis = inject(AnalisisService);
  private redaccion = inject(RedaccionService);
  private revisiones = inject(RevisionesService);

  analizar(conversacionId: string, casoId: string, documentoId: string): Observable<MensajeVista> {
    return this.analisis.crear(casoId, documentoId, false).pipe(
      switchMap((a) => this.agente.vincular(conversacionId, 'analisis', a.id))
    );
  }

  previsualizar(casoId: string, instrucciones: string): Observable<PrevisualizacionInstrucciones> {
    return this.redaccion.previsualizarInstrucciones(casoId, instrucciones);
  }

  redactar(conversacionId: string, casoId: string, datos: NuevoFlujo): Observable<MensajeVista> {
    return this.redaccion.crearFlujo(casoId, datos).pipe(
      switchMap((f) => this.agente.vincular(conversacionId, 'flujo', f.id))
    );
  }

  revisar(conversacionId: string, casoId: string, documentoId: string): Observable<MensajeVista> {
    return this.revisiones.crear(casoId, { documentoId }).pipe(
      switchMap((r) => this.agente.vincular(conversacionId, 'revision', r.id))
    );
  }

  /**
   * Documento sin caso: se analiza con las rutas de análisis usando la admisión como `casoId` (sin respuesta propuesta)
   * y la conversación guarda el vínculo con la admisión; su tarjeta muestra el análisis y los pasos.
   */
  analizarSinCaso(conversacionId: string, admisionId: string, documentoId: string): Observable<MensajeVista> {
    return this.analisis.crear(admisionId, documentoId, false).pipe(
      switchMap(() => this.agente.vincular(conversacionId, 'admision', admisionId))
    );
  }
}
