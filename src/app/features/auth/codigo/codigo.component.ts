import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../core/services/auth.service';

/** Segundo paso del acceso: el código de la app o uno de respaldo. */
@Component({
  standalone: true,
  selector: 'app-codigo',
  imports: [FormsModule, LucideAngularModule],
  templateUrl: './codigo.component.html',
  styleUrls: ['../login/login.component.css', '../acceso/acceso.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CodigoComponent {
  private readonly auth = inject(AuthService);
  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');

  readonly desafio = input.required<string>();
  readonly aceptado = output<void>();
  /** Vuelve a la contraseña; lleva el motivo si fue por tiempo agotado. */
  readonly volver = output<string>();

  readonly codigo = signal('');
  readonly enviando = signal(false);
  readonly error = signal('');

  constructor() { afterNextRender(() => this.campo().nativeElement.focus()); }

  enviar(): void {
    const codigo = this.codigo().replace(/\s/g, '');
    if (this.enviando()) return;
    if (!codigo) { this.error.set('Escribe el código.'); return; }
    this.enviando.set(true);
    this.error.set('');
    this.auth.loginConCodigo(this.desafio(), codigo).subscribe({
      next: () => this.aceptado.emit(),
      error: (e: HttpErrorResponse) => {
        this.enviando.set(false);
        if (e.status === 401) { this.volver.emit('Se agotó el tiempo. Escribe tu contraseña otra vez.'); return; }
        this.codigo.set('');
        this.error.set(mensajeErrorCodigo(e));
      }
    });
  }
}

export function mensajeErrorCodigo(e: HttpErrorResponse): string {
  const mensaje = (e.error as { message?: string | string[] } | null)?.message;
  if (e.status === 0) return 'No se pudo conectar con el servidor.';
  return (e.status === 400 || e.status === 429) && typeof mensaje === 'string' ? mensaje : 'No se pudo comprobar el código. Inténtalo de nuevo.';
}
