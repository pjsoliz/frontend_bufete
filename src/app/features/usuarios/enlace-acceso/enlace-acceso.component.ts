import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideAngularModule } from 'lucide-angular';
import { EnlaceAcceso, UsuariosService } from '../../../core/services/usuarios.service';

/** Genera y muestra el enlace con el que el abogado crea su contraseña. El administrador lo entrega, no la conoce. */
@Component({
  standalone: true,
  selector: 'app-enlace-acceso',
  imports: [DatePipe, LucideAngularModule],
  templateUrl: './enlace-acceso.component.html',
  styleUrl: './enlace-acceso.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EnlaceAccesoComponent implements OnInit {
  private readonly usuarios = inject(UsuariosService);
  private readonly destroyRef = inject(DestroyRef);

  readonly usuarioId = input.required<string>();
  readonly nombre = input.required<string>();
  readonly cerrar = output<void>();

  readonly enlace = signal<EnlaceAcceso | null>(null);
  readonly error = signal('');
  readonly copiado = signal(false);
  /** El token va tras «#»: el navegador no lo envía a ningún servidor ni queda en sus registros. */
  readonly direccion = computed(() => {
    const e = this.enlace();
    return e?.token ? `${window.location.origin}/auth/acceso#${e.token}` : '';
  });

  ngOnInit(): void { this.generar(); }

  generar(): void {
    this.error.set('');
    this.usuarios.crearEnlaceAcceso(this.usuarioId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (e) => this.enlace.set(e),
      error: (e: HttpErrorResponse) => this.error.set(e.status === 502 ? 'No se pudo enviar el correo. Inténtalo de nuevo en unos minutos.' : 'No se pudo generar el enlace.')
    });
  }

  async copiar(campo: HTMLInputElement): Promise<void> {
    campo.select();
    try {
      await navigator.clipboard.writeText(this.direccion());
      this.copiado.set(true);
    } catch {
      // Sin permiso para el portapapeles: el texto queda seleccionado para copiarlo a mano.
      this.copiado.set(false);
    }
  }
}
