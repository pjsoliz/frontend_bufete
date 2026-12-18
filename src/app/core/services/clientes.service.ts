import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface Cliente {
  id: string;
  nombreCompleto: string;
  telefono: string | null;
  email?: string;
  plataforma?: string;
  userIdPlataforma?: string;
  abogadoId?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ClienteCreate {
  nombreCompleto: string;
  telefono: string | null;
  email?: string;
  plataforma?: string;
  userIdPlataforma?: string;
  abogadoId?: string | null;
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

  getClientes(): Observable<Cliente[]> {
    return this.http.get<ClienteRaw[]>(this.apiUrl).pipe(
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

  deleteCliente(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
