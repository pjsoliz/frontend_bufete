import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';

interface AuthCredentials { email: string; password: string; }
interface AuthResponse { access_token: string; user: UserPayload; }
interface UserPayload {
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

  login(credentials: AuthCredentials): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/auth/login`, credentials).pipe(
      tap((response) => {
        localStorage.setItem('token', response.access_token);
        localStorage.setItem('user', JSON.stringify(response.user));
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
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }

  isAuthenticated(): boolean {
    return !!localStorage.getItem('token');
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  getUser(): UserPayload | null {
    const userData = localStorage.getItem('user');
    return userData ? (JSON.parse(userData) as UserPayload) : null;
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
          localStorage.setItem('user', JSON.stringify({ ...currentUser, ...response }));
        }
      }),
      catchError(error => throwError(() => error))
    );
  }
}
