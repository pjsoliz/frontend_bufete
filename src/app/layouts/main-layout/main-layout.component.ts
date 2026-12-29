import { Component, DestroyRef, signal, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { AvisoSuscripcionComponent } from './components/aviso-suscripcion/aviso-suscripcion.component';
import { AceptarLegalComponent } from './components/aceptar-legal/aceptar-legal.component';
import { AuthService } from '../../core/services/auth.service';
import { MiCuentaService } from '../../core/services/mi-cuenta.service';
import { ActividadAgenteService } from '../../core/services/actividad-agente.service';
import { PreferenciasService } from '../../core/services/preferencias.service';

const CONSULTA_MOVIL = '(max-width: 768px)';

@Component({
  standalone: true,
  selector: 'app-main-layout',
  imports: [RouterOutlet, NavbarComponent, SidebarComponent, AvisoSuscripcionComponent, AceptarLegalComponent],
  templateUrl: './main-layout.component.html',
  styleUrls: ['./main-layout.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MainLayoutComponent {
  readonly preferencias = inject(PreferenciasService);
  readonly esAbogado = inject(AuthService).getUserRole() === 'abogado';
  /** En móvil el menú es un panel deslizante: abierto/cerrado. */
  readonly menuMovilAbierto = signal(false);

  constructor() {
    // Esta pantalla solo se destruye al cerrar sesión.
    const actividad = inject(ActividadAgenteService);
    const cuenta = inject(MiCuentaService);
    inject(DestroyRef).onDestroy(() => { actividad.olvidar(); cuenta.olvidar(); });
  }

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
