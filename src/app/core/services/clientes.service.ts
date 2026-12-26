import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { Listado, POR_PAGINA, comoListado } from '../models/listado.model';
import { FiltroEstadoCliente } from '../models/cliente.model';

export interface Cliente {
  id: string;
  nombreCompleto: string;
  telefono: string | null;
  email?: string;
  abogadoId?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
  ci?: string | null;
  ciExtension?: string | null;
  direccion?: string | null;
  /** YYYY-MM-DD */
  fechaNacimiento?: string | null;
  estadoCivil?: string | null;
  ocupacion?: string | null;
  /** Cuándo se archivó; null = vigente. */
  archivadoEn?: string | null;
  /** Solo llega en `GET /clientes/:id`. */
  notas?: string | null;
  /** Solo en la lista: casos que no están cerrados ni archivados. */
  casosActivos?: number;
  activo?: boolean;
  /** Solo en la lista: lo más reciente entre el cliente, sus casos, actuaciones y citas (ISO). */
  ultimaActividad?: string | null;
}

export interface ClienteCreate {
  nombreCompleto: string;
  telefono: string | null;
  email?: string;
  abogadoId?: string | null;
  ci?: string | null;
  ciExtension?: string | null;
  direccion?: string | null;
  fechaNacimiento?: string | null;
  estadoCivil?: string | null;
  ocupacion?: string | null;
  notas?: string | null;
  /** Crear aunque el servidor avise de un posible duplicado. */
  forzar?: boolean;
}

export interface ClienteCandidato {
  id: string;
  nombreCompleto: string;
  ci: string | null;
  telefono: string | null;
}

type ClienteRaw = Omit<Cliente, 'nombreCompleto'> & {
  nombreCompleto?: string;
  nombre?: string;
  apellido?: string;
};

@Injectable({
  providedIn: 'root'
})
export class ClientesService {
  private apiUrl = `${environment.apiUrl}/clientes`;
  private http = inject(HttpClient);

  private construirNombreCompleto(cliente: ClienteRaw): string {
    if (cliente.nombreCompleto) return cliente.nombreCompleto;
    if (cliente.nombre && cliente.apellido) return `${cliente.nombre} ${cliente.apellido}`;
    return cliente.nombre || cliente.apellido || 'Sin nombre';
  }

  private transformarCliente(cliente: ClienteRaw): Cliente {
    return {
      ...cliente,
      nombreCompleto: this.construirNombreCompleto(cliente)
    };
  }

  /** Una página del listado, con el mismo orden que `getClientes`. */
  getPagina(f: { pagina: number; estado: FiltroEstadoCliente; busqueda: string }): Observable<Listado<Cliente>> {
    const params = { pagina: f.pagina, porPagina: POR_PAGINA, estado: f.estado, ...(f.busqueda.trim() ? { busqueda: f.busqueda.trim() } : {}) };
    return this.http.get<ClienteRaw[]>(this.apiUrl, { params, observe: 'response' }).pipe(
      map((r) => {
        const { filas, total } = comoListado(r);
        return { filas: filas.map((c) => this.transformarCliente(c)), total };
      })
    );
  }

  /** El servidor ordena: activos primero y, dentro de cada grupo, la actividad más reciente primero. */
  getClientes(estado: FiltroEstadoCliente = 'todos'): Observable<Cliente[]> {
    return this.http.get<ClienteRaw[]>(this.apiUrl, { params: { estado } }).pipe(
      map(clientes => clientes.map(cliente => this.transformarCliente(cliente)))
    );
  }

  getClienteById(id: string): Observable<Cliente> {
    return this.http.get<ClienteRaw>(`${this.apiUrl}/${id}`).pipe(
      map(cliente => this.transformarCliente(cliente))
    );
  }

  createCliente(cliente: ClienteCreate): Observable<Cliente> {
    return this.http.post<ClienteRaw>(this.apiUrl, cliente).pipe(
      map(c => this.transformarCliente(c))
    );
  }

  updateCliente(id: string, cliente: Partial<ClienteCreate>): Observable<Cliente> {
    return this.http.put<ClienteRaw>(`${this.apiUrl}/${id}`, cliente).pipe(
      map(c => this.transformarCliente(c))
    );
  }

  archivar(id: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/${id}/archivar`, {});
  }

  restaurar(id: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/${id}/restaurar`, {});
  }
}
