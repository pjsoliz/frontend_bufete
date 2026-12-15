import { Component, OnInit, output, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../../core/services/auth.service';
import { LucideAngularModule } from 'lucide-angular';

interface Notification {
  id: number;
  message: string;
  time: string;
  type: 'success' | 'warning' | 'error' | 'info';
  read: boolean;
}

@Component({
  standalone: true,
  selector: 'app-navbar',
  imports: [CommonModule, RouterModule, FormsModule, LucideAngularModule],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NavbarComponent implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);

  readonly sidebarToggle = output<void>();

  // Usuario (Signals)
  userName = signal('');
  userEmail = signal('');
  userRole = signal('');
  userAvatar = signal('');

  // Estados de dropdowns (Signals)
  showNotifications = signal(false);
  showUserMenu = signal(false);

  // Búsqueda
  searchQuery = signal('');

  // Notificaciones (Signals + Computed)
  notifications = signal<Notification[]>([
    {
      id: 1,
      message: 'Nueva cita agendada para el 25 de octubre',
      time: 'Hace 5 minutos',
      type: 'info',
      read: false
    },
    {
      id: 2,
      message: 'El caso #1234 ha sido actualizado',
      time: 'Hace 15 minutos',
      type: 'success',
      read: false
    },
    {
      id: 3,
      message: 'Recordatorio: Audiencia mañana a las 10:00 AM',
      time: 'Hace 1 hora',
      type: 'warning',
      read: false
    },
    {
      id: 4,
      message: 'Documento pendiente de revisión',
      time: 'Hace 2 horas',
      type: 'error',
      read: true
    }
  ]);

  readonly unreadNotifications = computed(() => 
    this.notifications().filter(n => !n.read).length
  );

  ngOnInit(): void {
    this.loadUserData();
    this.setupClickOutsideListeners();
  }

  private loadUserData(): void {
    const currentUser = this.authService.getCurrentUser();
    if (currentUser) {
      this.userName.set(currentUser.nombre || 'Usuario');
      this.userEmail.set(currentUser.email || '');
      this.userRole.set(currentUser.rol || '');
      this.userAvatar.set(currentUser.avatar || '');
    }
  }

  getRoleLabel(role: string): string {
    const roles: { [key: string]: string } = {
      'ADMIN': 'Administrador',
      'ABOGADO': 'Abogado',
      'ASISTENTE_LEGAL': 'Asistente Legal',
      'CLIENTE': 'Cliente'
    };
    return roles[role] || role;
  }

  toggleSidebar(): void {
    this.sidebarToggle.emit();
  }

  toggleNotifications(): void {
    this.showNotifications.update(v => !v);
    this.showUserMenu.set(false);
  }

  toggleUserMenu(): void {
    this.showUserMenu.update(v => !v);
    this.showNotifications.set(false);
  }

  onSearch(): void {
    const query = this.searchQuery().trim();
    if (query) {
      this.router.navigate(['/buscar'], { queryParams: { q: query } });
      this.searchQuery.set('');
    }
  }

  markAllAsRead(): void {
    this.notifications.update(list => list.map(n => ({ ...n, read: true })));
  }

  markAsRead(notification: Notification): void {
    this.notifications.update(list => 
      list.map(n => n.id === notification.id ? { ...n, read: true } : n)
    );
  }

  getNotificationIcon(type: string): string {
    const icons: { [key: string]: string } = {
      'success': 'check-circle',
      'warning': 'alert-triangle',
      'error': 'x-circle',
      'info': 'info'
    };
    return icons[type] || 'bell';
  }

  logout(): void {
    if (confirm('¿Estás seguro de que deseas cerrar sesión?')) {
      this.authService.logout();
      this.router.navigate(['/auth/login']);
    }
  }

  private setupClickOutsideListeners(): void {
    document.addEventListener('click', (event: Event) => {
      const target = event.target as HTMLElement;
      if (this.showNotifications() && !target.closest('.navbar-item')) {
        this.showNotifications.set(false);
      }
      if (this.showUserMenu() && !target.closest('.user-menu')) {
        this.showUserMenu.set(false);
      }
    });
  }
}
