import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../../core/services/auth.service';
import { SwalService } from '../../../../core/services/swal.service';
import { AvisosComponent } from '../avisos/avisos.component';

const ETIQUETAS_ROL: Record<string, string> = { admin: 'Administrador', abogado: 'Abogado' };

@Component({
  standalone: true,
  selector: 'app-navbar',
  imports: [RouterLink, LucideAngularModule, AvisosComponent],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:click)': 'cerrarSiFuera($event)' }
})
export class NavbarComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly swal = inject(SwalService);

  readonly sidebarToggle = output<void>();

  readonly userName = signal('');
  readonly userEmail = signal('');
  readonly userRole = signal('');
  readonly userAvatar = signal('');
  readonly showUserMenu = signal(false);

  constructor() {
    this.cargarUsuario();
  }

  getRoleLabel(rol: string): string {
    return ETIQUETAS_ROL[rol] ?? rol;
  }

  toggleSidebar(): void {
    this.sidebarToggle.emit();
  }

  toggleUserMenu(): void {
    this.cargarUsuario();
    this.showUserMenu.update(v => !v);
  }

  cerrarSiFuera(evento: Event): void {
    const destino = evento.target;
    if (this.showUserMenu() && destino instanceof Element && !destino.closest('.user-menu')) this.showUserMenu.set(false);
  }

  async logout(): Promise<void> {
    if (!await this.swal.confirm('¿Cerrar sesión?', undefined, 'Cerrar sesión')) return;
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }

  /** Se vuelve a leer al abrir el menú: el nombre puede haber cambiado en Configuración. */
  private cargarUsuario(): void {
    const usuario = this.authService.getCurrentUser();
    this.userName.set(usuario?.nombreCompleto || usuario?.nombre || '');
    this.userEmail.set(usuario?.email ?? '');
    this.userRole.set(usuario?.rol ?? '');
    this.userAvatar.set(usuario?.avatar ?? '');
  }
}
