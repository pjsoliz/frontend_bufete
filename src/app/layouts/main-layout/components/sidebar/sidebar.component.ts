import { Component, OnInit, input, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { AuthService, UserPayload } from '../../../../core/services/auth.service';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  standalone: true,
  selector: 'app-sidebar',
  imports: [CommonModule, RouterModule, LucideAngularModule],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SidebarComponent implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);

  readonly isCollapsed = input<boolean>(false);
  
  readonly currentUser = signal<UserPayload | null>(null);
  readonly userRole = signal<string>('');

  readonly isAdmin = computed(() => 
    this.userRole() === 'admin' || this.userRole() === 'administrador'
  );

  readonly isAsistente = computed(() => 
    this.userRole() === 'asistente_legal' || this.userRole() === 'asistente'
  );

  ngOnInit(): void {
    this.cargarUsuarioActual();
  }

  private cargarUsuarioActual(): void {
    this.currentUser.set(this.authService.getUser());
    this.userRole.set(this.authService.getUserRole() || '');
  }

  getUserIcon(): string {
    const role = this.userRole();
    const icons: { [key: string]: string } = {
      'admin': 'shield',
      'administrador': 'shield',
      'abogado': 'scale',
      'asistente_legal': 'clipboard-list',
      'asistente': 'clipboard-list'
    };
    return icons[role] || 'user';
  }

  getRolTexto(): string {
    const role = this.userRole();
    const textos: { [key: string]: string } = {
      'admin': 'Administrador',
      'administrador': 'Administrador',
      'abogado': 'Abogado',
      'asistente_legal': 'Asistente Legal',
      'asistente': 'Asistente Legal'
    };
    return textos[role] || 'Usuario';
  }

  cerrarSesion(): void {
    if (confirm('¿Está seguro de cerrar sesión?')) {
      this.authService.logout();
      this.router.navigate(['/auth/login']);
    }
  }
}
