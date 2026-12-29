import { ChangeDetectionStrategy, Component, DestroyRef, inject, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { MiCuentaService, mensajeErrorCuenta } from '../../../core/services/mi-cuenta.service';
import { descargarBlob } from '../../../core/utils/descargar';
import { hoyBolivia } from '../../../core/utils/fechas';

/** Pide la contraseña y descarga el ZIP con los datos del abogado. */
@Component({
  standalone: true,
  selector: 'app-exportar-form',
  imports: [FormsModule, LucideAngularModule],
  templateUrl: './exportar-form.component.html',
  styleUrl: '../../suscripciones/formularios.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ExportarFormComponent {
  private readonly cuenta = inject(MiCuentaService);
  private readonly destroyRef = inject(DestroyRef);

  readonly cerrar = output<void>();
  readonly exportado = output<void>();
  readonly contrasena = signal('');
  readonly enviando = signal(false);
  readonly error = signal('');

  enviar(): void {
    if (this.enviando()) return;
    if (!this.contrasena()) { this.error.set('Escribe tu contraseña.'); return; }
    this.enviando.set(true);
    this.error.set('');
    this.cuenta.exportar(this.contrasena()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: zip => { descargarBlob(zip, `mis-datos-${hoyBolivia()}.zip`); this.exportado.emit(); },
      error: (e: HttpErrorResponse) => { this.enviando.set(false); this.error.set(mensajeErrorCuenta(e)); }
    });
  }
}
