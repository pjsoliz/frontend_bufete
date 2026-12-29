import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Usuario {
  id: string;
  nombreCompleto: string;
  email: string;
  rol: 'admin' | 'abogado';
  activo: boolean;
  ultimoAcceso?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

/** Enlace de un solo uso con el que el dueño de la cuenta crea su contraseña. */
/** `enviadoA` si salió por correo; `token` si hay que entregarlo a mano. */
export interface EnlaceAcceso { caduca: string; token?: string; enviadoA?: string; }

/** Sin contraseña: la crea el dueño de la cuenta. */
export interface UsuarioCreate {
  nombreCompleto: string;
  email: string;
  rol: 'admin' | 'abogado';
  activo?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class UsuariosService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/usuarios`;

  getUsuarios(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(this.apiUrl);
  }

  getUsuarioById(id: string): Observable<Usuario> {
    return this.http.get<Usuario>(`${this.apiUrl}/${id}`);
  }

  createUsuario(usuario: UsuarioCreate): Observable<Usuario> {
    return this.http.post<Usuario>(this.apiUrl, usuario);
  }

  updateUsuario(id: string, usuario: Partial<UsuarioCreate>): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.apiUrl}/${id}`, usuario);
  }

  crearEnlaceAcceso(id: string): Observable<EnlaceAcceso> {
    return this.http.post<EnlaceAcceso>(`${this.apiUrl}/${id}/enlace-acceso`, {});
  }

  deleteUsuario(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  cambiarEstadoUsuario(id: string, activo: boolean): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.apiUrl}/${id}`, { activo });
  }
}
