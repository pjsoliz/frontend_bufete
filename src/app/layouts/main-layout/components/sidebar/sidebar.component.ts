import { Component, OnInit, input, output, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { AuthService, UserPayload } from '../../../../core/services/auth.service';
import { ActividadAgenteService } from '../../../../core/services/actividad-agente.service';
import { LucideAngularModule } from 'lucide-angular';

interface EnlaceMenu { ruta: string; icono: string; texto: string; ayuda: string; }

const INICIO_ADMIN: EnlaceMenu = { ruta: '/dashboard', icono: 'layout-dashboard', texto: 'Dashboard', ayuda: 'Panel de control' };
const INICIO_ABOGADO: EnlaceMenu = { ruta: '/desempeno', icono: 'trending-up', texto: 'Mi desempeño', ayuda: 'Métricas de mi práctica' };
const PRINCIPAL: EnlaceMenu[] = [
  { ruta: '/citas', icono: 'calendar', texto: 'Citas Jurídicas', ayuda: 'Citas jurídicas' },
  { ruta: '/casos', icono: 'briefcase', texto: 'Casos', ayuda: 'Casos' },
  { ruta: '/agente', icono: 'bot', texto: 'Agente', ayuda: 'Agente jurídico' },
  { ruta: '/clientes', icono: 'user', texto: 'Clientes', ayuda: 'Clientes' }
];
const ADMINISTRACION: EnlaceMenu[] = [
  { ruta: '/desempeno', icono: 'trending-up', texto: 'Desempeño', ayuda: 'Desempeño por abogado' },
  { ruta: '/reportes', icono: 'chart-no-axes-combined', texto: 'Analíticas', ayuda: 'Analíticas y reportes' },
  { ruta: '/usuarios', icono: 'users', texto: 'Usuarios', ayuda: 'Usuarios del sistema' }
];
const SOPORTE: EnlaceMenu[] = [
  { ruta: '/configuracion', icono: 'settings', texto: 'Configuración', ayuda: 'Configuración' },
  { ruta: '/ayuda', icono: 'help-circle', texto: 'Centro de Ayuda', ayuda: 'Centro de ayuda' }
];

@Component({
  standalone: true,
  selector: 'app-sidebar',
  imports: [RouterModule, LucideAngularModule],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SidebarComponent implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);

  /** Escritorio: menú comprimido a solo iconos. */
  readonly isCollapsed = input<boolean>(false);
  /** Móvil: panel deslizante abierto. */
  readonly mobileOpen = input<boolean>(false);
  readonly actividad = inject(ActividadAgenteService);
  readonly navegado = output<void>();
  /** Pide plegar o desplegar el menú (escritorio). */
  readonly alternar = output<void>();

  readonly administracion = ADMINISTRACION;
  readonly soporte = SOPORTE;

  readonly currentUser = signal<UserPayload | null>(this.authService.getUser());
  readonly userRole = signal<string>(this.authService.getUserRole() || '');

  readonly isAdmin = computed(() =>
    this.userRole() === 'admin'
  );

  ngOnInit(): void {
    this.currentUser.set(this.authService.getUser());
    this.userRole.set(this.authService.getUserRole() || '');
  }

  /** El abogado no tiene Dashboard: su inicio es «Mi desempeño». */
  readonly principal = computed(() => [this.isAdmin() ? INICIO_ADMIN : INICIO_ABOGADO, ...PRINCIPAL]);

  getUserIcon(): string {
    return this.isAdmin() ? 'shield' : this.userRole() === 'abogado' ? 'scale' : 'user';
  }

  getRolTexto(): string {
    return this.isAdmin() ? 'Administrador' : this.userRole() === 'abogado' ? 'Abogado' : 'Usuario';
  }

  cerrarSesion(): void {
    if (confirm('¿Está seguro de cerrar sesión?')) {
      this.authService.logout();
      this.router.navigate(['/auth/login']);
    }
  }
}
