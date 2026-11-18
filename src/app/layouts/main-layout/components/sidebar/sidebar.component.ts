import { Component, OnInit, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { AppIconsModule } from '../../../../shared/icons.module';

@Component({
  standalone: true,
  selector: 'app-sidebar',
  imports: [CommonModule, RouterModule, AppIconsModule],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css']
})
export class SidebarComponent implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);

  @Input() isCollapsed = false;
  
  currentUser: any = null;
  userRole: string = '';

  ngOnInit(): void {
    this.cargarUsuarioActual();
    this.loadCollapsedState();
  }

  /**
   * Carga el usuario actual desde AuthService
   */
  private cargarUsuarioActual(): void {
    this.currentUser = this.authService.getUser();
    this.userRole = this.authService.getUserRole() || '';
  }

  /**
   * Carga el estado colapsado del localStorage
   */
  private loadCollapsedState(): void {
    const savedState = localStorage.getItem('sidebarCollapsed');
    if (savedState !== null) {
      this.isCollapsed = savedState === 'true';
    }
  }

  /**
   * Toggle del estado colapsado del sidebar
   */
  toggleCollapse(): void {
    this.isCollapsed = !this.isCollapsed;
    localStorage.setItem('sidebarCollapsed', String(this.isCollapsed));
  }

  /**
   * Obtiene el icono según el rol del usuario
   */
  getUserIcon(): string {
    const icons: { [key: string]: string } = {
      'admin': 'shield',
      'administrador': 'shield',
      'asistente_legal': 'clipboard-list',
      'asistente': 'clipboard-list'
    };
    return icons[this.userRole] || 'user';
  }

  /**
   * Obtiene el texto del rol
   */
  getRolTexto(): string {
    const textos: { [key: string]: string } = {
      'admin': 'Administrador',
      'administrador': 'Administrador',
      'asistente_legal': 'Asistente Legal',
      'asistente': 'Asistente Legal'
    };
    return textos[this.userRole] || 'Usuario';
  }

  /**
   *  VERIFICA SI ES ADMIN
   */
  get isAdmin(): boolean {
    return this.userRole === 'admin' || this.userRole === 'administrador';
  }

  /**
   *  VERIFICA SI ES ASISTENTE
   */
  get isAsistente(): boolean {
    return this.userRole === 'asistente_legal' || this.userRole === 'asistente';
  }

  /**
   * Cerrar sesión
   */
  cerrarSesion(): void {
    if (confirm('¿Está seguro de cerrar sesión?')) {
      this.authService.logout();
      this.router.navigate(['/auth/login']);
    }
  }
}
