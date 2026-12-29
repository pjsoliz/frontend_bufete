import { ChangeDetectionStrategy, Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';

let contador = 0;
let ordenGlobal = 0;

/**
 * Modal centrado: `<dialog>` nativo con fondo desenfocado. El padre controla `abierto` y reacciona a `cerrado`
 * (Esc, clic en el fondo o botón X). Se pueden apilar varios: el último abierto queda encima. El contenido
 * proyectado debe ir dentro de un `@if` del padre; las acciones van en un elemento con el atributo `modalPie`.
 */
@Component({
  standalone: true,
  selector: 'app-modal',
  imports: [LucideAngularModule],
  templateUrl: './modal.component.html',
  styleUrl: './modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ModalComponent {
  readonly abierto = input(false);
  readonly titulo = input('');
  readonly tamano = input<'sm' | 'md' | 'lg' | 'xl'>('md');
  /** Sin botón X: para lo que hay que responder. */
  readonly fijo = input(false);
  readonly cerrado = output<void>();

  readonly idTitulo = `modal-titulo-${++contador}`;
  private readonly dialogo = viewChild<ElementRef<HTMLDialogElement>>('dialogo');

  constructor() {
    effect(() => {
      const el = this.dialogo()?.nativeElement;
      if (!el) return;
      if (this.abierto() && !el.open) {
        el.dataset['orden'] = String(++ordenGlobal);
        el.showModal();
      } else if (!this.abierto() && el.open) {
        el.close();
      }
    });
  }

  /** Esc: se evita el cierre nativo y lo decide el padre. Si hay una alerta encima, Esc es para la alerta. */
  alCancelar(evento: Event): void {
    evento.preventDefault();
    if (document.querySelector('.swal2-container')) return;
    this.cerrado.emit();
  }

  /**
   * El navegador puede cerrar el diálogo por su cuenta (un segundo Esc no se puede cancelar). Se avisa al padre y, si
   * decide mantenerlo abierto, se vuelve a mostrar: así lo que se ve coincide siempre con `abierto`.
   */
  alCerrarse(): void {
    if (!this.abierto()) return;
    if (!document.querySelector('.swal2-container')) this.cerrado.emit();
    setTimeout(() => {
      const el = this.dialogo()?.nativeElement;
      if (el && this.abierto() && !el.open) el.showModal();
    });
  }

  /** Clic sobre el fondo (el propio `<dialog>`, no su contenido). */
  alPulsar(evento: MouseEvent): void {
    if (evento.target === this.dialogo()?.nativeElement) this.cerrado.emit();
  }
}
