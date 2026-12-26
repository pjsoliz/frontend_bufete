import { Injectable, Injector, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CasosService } from './casos.service';
import { SwalService } from './swal.service';

/** Registro de la autorización del cliente para usar IA en su caso. */
@Injectable({ providedIn: 'root' })
export class ConsentimientoIaService {
  // Lo usa un interceptor HTTP: los servicios que dependen de HttpClient se piden al momento para no crear un ciclo.
  private injector = inject(Injector);
  private swal = inject(SwalService);
  private readonly pendientes = new Map<string, Promise<boolean>>();

  /** Pregunta al abogado y, si confirma, lo registra. Varias peticiones del mismo caso comparten la pregunta. */
  pedir(casoId: string): Promise<boolean> {
    const enCurso = this.pendientes.get(casoId);
    if (enCurso) return enCurso;
    const pregunta = this.preguntar(casoId).finally(() => this.pendientes.delete(casoId));
    this.pendientes.set(casoId, pregunta);
    return pregunta;
  }

  private async preguntar(casoId: string): Promise<boolean> {
    const si = await this.swal.confirm(
      '¿El cliente autorizó usar IA en este caso?',
      'Los documentos se envían sin nombres ni datos personales, pero el cliente debe haberlo autorizado. Quedará registrado en el caso con tu usuario y la fecha.',
      'Sí, lo autorizó'
    );
    if (!si) return false;
    try {
      await firstValueFrom(this.injector.get(CasosService).registrarConsentimientoIa(casoId, true));
      return true;
    } catch {
      return false;
    }
  }
}
