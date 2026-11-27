import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { StorageService } from './storage.service';

export interface AuthCredentials { email: string; password: string; }
export interface AuthResponse { access_token: string; user: UserPayload; }
export interface UserPayload {
  id: string;
  nombreCompleto?: string;
  email: string;
  rol: string;
  avatar?: string;
  nombre?: string;
  [key: string]: unknown;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private apiUrl = environment.apiUrl;
  private http = inject(HttpClient);
  private router = inject(Router);
  private storage = inject(StorageService);

  login(credentials: AuthCredentials): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/auth/login`, credentials).pipe(
      tap((response) => {
        this.storage.setItem('token', response.access_token);
        this.storage.setJson('user', response.user);
      }),
      catchError(error => throwError(() => error))
    );
  }

  recuperarContrasena(email: string): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/auth/recuperar-contrasena`, { email }).pipe(
      catchError(error => throwError(() => error))
    );
  }

  restablecerContrasena(token: string, nuevaContrasena: string): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/auth/restablecer-contrasena`, { token, nuevaContrasena }).pipe(
      catchError(error => throwError(() => error))
    );
  }

  register(userData: Record<string, unknown>): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/auth/register`, userData).pipe(
      catchError(error => throwError(() => error))
    );
  }

  logout(): void {
    this.storage.removeItem('token');
    this.storage.removeItem('user');
    this.router.navigate(['/auth/login']);
  }

  isAuthenticated(): boolean {
    return !!this.storage.getItem('token');
  }

  getToken(): string | null {
    return this.storage.getItem('token');
  }

  getUser(): UserPayload | null {
    return this.storage.getJson<UserPayload>('user');
  }

  getCurrentUser(): UserPayload | null { return this.getUser(); }
  getUsuarioActual(): UserPayload | null { return this.getUser(); }

  getUserRole(): string | null {
    return this.getUser()?.rol ?? null;
  }

  getUserId(): string | null {
    return this.getUser()?.id ?? null;
  }

  isAdmin(): boolean {
    const rol = this.getUserRole();
    return rol === 'admin' || rol === 'administrador';
  }

  isAsistente(): boolean {
    const rol = this.getUserRole();
    return rol === 'asistente_legal' || rol === 'asistente';
  }

  updateUser(userData: Partial<UserPayload>): Observable<UserPayload> {
    const userId = this.getUserId();
    return this.http.put<UserPayload>(`${this.apiUrl}/usuarios/${userId}`, userData).pipe(
      tap((response) => {
        const currentUser = this.getUser();
        if (currentUser) {
          this.storage.setJson('user', { ...currentUser, ...response });
        }
      }),
      catchError(error => throwError(() => error))
    );
  }
}
