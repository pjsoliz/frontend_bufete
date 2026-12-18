import { ChangeDetectionStrategy, Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';

let contador = 0;

/**
 * Panel lateral: `<dialog>` modal nativo que se desliza desde la derecha.
 * El padre controla `abierto` y reacciona a `cerrado` (Esc, fondo o botón).
 * El contenido proyectado debe ir dentro de un `@if` del padre para no crearse cerrado.
 */
@Component({
  standalone: true,
  selector: 'app-panel-lateral',
  imports: [LucideAngularModule],
  templateUrl: './panel-lateral.component.html',
  styleUrl: './panel-lateral.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PanelLateralComponent {
  readonly abierto = input(false);
  readonly titulo = input('');
  readonly ancho = input<'md' | 'lg'>('md');
  readonly cerrado = output<void>();

  readonly idTitulo = `panel-lateral-titulo-${++contador}`;
  private readonly dialogo = viewChild<ElementRef<HTMLDialogElement>>('dialogo');

  constructor() {
    effect(() => {
      const el = this.dialogo()?.nativeElement;
      if (!el) return;
      if (this.abierto() && !el.open) el.showModal();
      else if (!this.abierto() && el.open) el.close();
    });
  }

  /** Esc: se evita el cierre nativo y se deja decidir al padre. */
  alCancelar(evento: Event): void {
    evento.preventDefault();
    this.cerrado.emit();
  }

  /** Clic sobre el fondo (el propio `<dialog>`, no su contenido). */
  alPulsar(evento: MouseEvent): void {
    if (evento.target === this.dialogo()?.nativeElement) this.cerrado.emit();
  }
}
