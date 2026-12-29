import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { RecuentoDatos, resumirDatos } from '../../../core/models/suscripcion.model';
import { MiCuentaService, mensajeErrorCuenta } from '../../../core/services/mi-cuenta.service';

const PALABRA = 'BORRAR';

/** Borrado definitivo: hay que escribir la palabra y la contraseña. */
@Component({
  standalone: true,
  selector: 'app-borrar-form',
  imports: [FormsModule, LucideAngularModule],
  templateUrl: './borrar-form.component.html',
  styleUrl: '../../suscripciones/formularios.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BorrarFormComponent {
  private readonly cuenta = inject(MiCuentaService);
  private readonly destroyRef = inject(DestroyRef);

  readonly datos = input.required<RecuentoDatos>();
  /** Todavía no descargó ninguna copia: se le advierte. */
  readonly sinCopia = input(false);
  readonly cerrar = output<void>();
  readonly borrado = output<RecuentoDatos>();

  readonly resumir = resumirDatos;
  readonly palabra = PALABRA;
  readonly confirmacion = signal('');
  readonly contrasena = signal('');
  readonly enviando = signal(false);
  readonly error = signal('');

  enviar(): void {
    if (this.enviando()) return;
    if (this.confirmacion() !== PALABRA) { this.error.set(`Escribe ${PALABRA} en mayúsculas para confirmar.`); return; }
    if (!this.contrasena()) { this.error.set('Escribe tu contraseña.'); return; }
    this.enviando.set(true);
    this.error.set('');
    this.cuenta.borrarDatos(this.contrasena(), PALABRA).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => this.borrado.emit(r),
      error: (e: HttpErrorResponse) => { this.enviando.set(false); this.error.set(mensajeErrorCuenta(e)); }
    });
  }
}
