import { Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { Caso, CasosService } from './casos.service';
import { Cliente, ClientesService } from './clientes.service';
import { SwalService } from './swal.service';

/** Archivar y restaurar casos y clientes, con su confirmación y sus avisos. Devuelven true si se hizo. */
@Injectable({ providedIn: 'root' })
export class ArchivoService {
  private casos = inject(CasosService);
  private clientes = inject(ClientesService);
  private swal = inject(SwalService);

  async archivarCaso(caso: Caso): Promise<boolean> {
    const si = await this.swal.confirm('¿Archivar el caso?', `«${caso.codigoCaso} · ${caso.titulo}» dejará de verse en la lista. No se borra nada y puedes restaurarlo.`, 'Archivar');
    return si && this.ejecutar(this.casos.updateEstado(caso.id, 'archivado'), 'Caso archivado');
  }

  restaurarCaso(caso: Caso): Promise<boolean> {
    return this.ejecutar(this.casos.updateEstado(caso.id, 'en_proceso'), 'Caso restaurado, en proceso');
  }

  async archivarCliente(cliente: Cliente): Promise<boolean> {
    const si = await this.swal.confirm('¿Archivar al cliente?', `«${cliente.nombreCompleto}» dejará de verse en la lista. No se borra nada y puedes restaurarlo.`, 'Archivar');
    return si && this.ejecutar(this.clientes.archivar(cliente.id), 'Cliente archivado');
  }

  restaurarCliente(cliente: Cliente): Promise<boolean> {
    return this.ejecutar(this.clientes.restaurar(cliente.id), 'Cliente restaurado');
  }

  private async ejecutar(peticion: Observable<unknown>, exito: string): Promise<boolean> {
    try {
      await firstValueFrom(peticion);
      this.swal.toast(exito);
      return true;
    } catch (e: unknown) {
      const mensaje = e instanceof HttpErrorResponse ? (e.error as { message?: unknown } | null)?.message : null;
      this.swal.error('No se pudo completar', typeof mensaje === 'string' ? mensaje : 'Inténtalo de nuevo.');
      return false;
    }
  }
}
