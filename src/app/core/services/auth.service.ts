import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { StorageService } from './storage.service';

export interface AuthCredentials { email: string; password: string; }
export interface AuthResponse { access_token: string; user: UserPayload; }
/** La contraseña es correcta, pero la cuenta pide además un código. */
export interface DesafioDosPasos { requiereCodigo: true; desafio: string; }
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

  login(credentials: AuthCredentials): Observable<AuthResponse | DesafioDosPasos> {
    return this.http.post<AuthResponse | DesafioDosPasos>(`${this.apiUrl}/auth/login`, credentials).pipe(
      tap((r) => { if ('access_token' in r) this.guardarSesion(r); })
    );
  }

  loginConCodigo(desafio: string, codigo: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/auth/login/codigo`, { desafio, codigo }).pipe(tap((r) => this.guardarSesion(r)));
  }

  private guardarSesion(r: AuthResponse): void {
    this.storage.setItem('token', r.access_token);
    this.storage.setJson('user', r.user);
  }

  /** ¿El servidor puede enviar por correo el enlace para recuperar la contraseña? */
  opciones(): Observable<{ recuperarPorCorreo: boolean }> {
    return this.http.get<{ recuperarPorCorreo: boolean }>(`${this.apiUrl}/auth/opciones`);
  }

  /** Responde igual exista o no la cuenta. */
  recuperar(email: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/auth/recuperar`, { email });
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
    return rol === 'admin';
  }

  /** PUT /auth/perfil: 409 con `codigo: 'email_en_uso'` si el correo ya existe. Guarda el usuario devuelto. */
  actualizarPerfil(datos: { nombreCompleto?: string; email?: string; actual?: string }): Observable<UserPayload> {
    return this.http.put<UserPayload>(`${this.apiUrl}/auth/perfil`, datos).pipe(
      tap((usuario) => this.storage.setJson('user', { ...this.getUser(), ...usuario }))
    );
  }

  /** POST /auth/definir-contrasena: 204, o 400 con `codigo: 'enlace_invalido'` si el enlace ya se usó o caducó. */
  definirContrasena(datos: { token: string; nueva: string }): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/auth/definir-contrasena`, datos);
  }

  /** PUT /auth/contrasena: 204, o 400 con `codigo: 'contrasena_actual_incorrecta'`. Los tokens anteriores dejan de valer. */
  cambiarContrasena(datos: { actual: string; nueva: string }): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/auth/contrasena`, datos);
  }
}
