import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { Observable } from 'rxjs';
import { DosPasosService, EstadoDosPasos, SecretoDosPasos } from '../../../core/services/dos-pasos.service';
import { SwalService } from '../../../core/services/swal.service';
import { descargarBlob } from '../../../core/utils/descargar';
import { mensajeErrorCodigo } from '../../auth/codigo/codigo.component';

type Paso = 'estado' | 'contrasena' | 'escanear' | 'respaldo' | 'desactivar';

/** Activa o quita la verificación en dos pasos: contraseña, QR, código y códigos de respaldo. */
@Component({
  standalone: true,
  selector: 'app-dos-pasos',
  imports: [DatePipe, FormsModule, LucideAngularModule],
  templateUrl: './dos-pasos.component.html',
  styleUrls: ['../configuracion.component.css', './dos-pasos.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DosPasosComponent {
  private readonly servicio = inject(DosPasosService);
  private readonly swal = inject(SwalService);
  private readonly destroyRef = inject(DestroyRef);

  readonly estado = signal<EstadoDosPasos | null>(null);
  readonly paso = signal<Paso>('estado');
  readonly secreto = signal<SecretoDosPasos | null>(null);
  readonly codigos = signal<string[]>([]);
  readonly contrasena = signal('');
  readonly codigo = signal('');
  readonly error = signal('');
  readonly enviando = signal(false);

  constructor() { this.cargar(); }

  cargar(): void {
    this.error.set('');
    this.servicio.estado().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: e => this.estado.set(e),
      error: () => this.error.set('No se pudo consultar la verificación en dos pasos.')
    });
  }

  ir(paso: Paso): void {
    this.paso.set(paso);
    this.contrasena.set('');
    this.codigo.set('');
    this.error.set('');
    if (paso === 'estado') { this.secreto.set(null); this.codigos.set([]); }
  }

  iniciar(): void {
    this.pedir(this.servicio.iniciar(this.contrasena()), s => { this.secreto.set(s); this.ir('escanear'); });
  }

  activar(): void {
    this.pedir(this.servicio.activar(this.codigo().replace(/\s/g, '')), c => { this.codigos.set(c); this.secreto.set(null); this.ir('respaldo'); this.cargar(); });
  }

  desactivar(): void {
    this.pedir(this.servicio.desactivar(this.contrasena(), this.codigo().replace(/\s/g, '')), () => {
      this.ir('estado');
      this.cargar();
      this.swal.toast('Verificación en dos pasos desactivada');
    });
  }

  descargarCodigos(): void {
    const texto = ['Códigos de respaldo · Genesis Integrales', 'Cada uno vale una sola vez. Guárdalos fuera del teléfono.', '', ...this.codigos()].join('\r\n');
    descargarBlob(new Blob([texto], { type: 'text/plain;charset=utf-8' }), 'codigos-de-respaldo.txt');
  }

  private pedir<T>(peticion: Observable<T>, listo: (valor: T) => void): void {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.error.set('');
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: v => { this.enviando.set(false); listo(v); },
      error: (e: HttpErrorResponse) => { this.enviando.set(false); this.error.set(mensajeErrorCodigo(e)); }
    });
  }
}
