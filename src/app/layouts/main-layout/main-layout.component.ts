import { Component, signal, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { PreferenciasService } from '../../core/services/preferencias.service';

const CONSULTA_MOVIL = '(max-width: 768px)';

@Component({
  standalone: true,
  selector: 'app-main-layout',
  imports: [RouterOutlet, NavbarComponent, SidebarComponent],
  templateUrl: './main-layout.component.html',
  styleUrls: ['./main-layout.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MainLayoutComponent {
  readonly preferencias = inject(PreferenciasService);
  /** En móvil el menú es un panel deslizante: abierto/cerrado. */
  readonly menuMovilAbierto = signal(false);

  /** En escritorio pliega/despliega el menú (y recuerda la preferencia); en móvil abre/cierra el panel. */
  toggleSidebar(): void {
    if (window.matchMedia(CONSULTA_MOVIL).matches) {
      this.menuMovilAbierto.update(v => !v);
    } else {
      this.preferencias.alternarMenu();
    }
  }

  cerrarMenuMovil(): void {
    this.menuMovilAbierto.set(false);
  }
}
