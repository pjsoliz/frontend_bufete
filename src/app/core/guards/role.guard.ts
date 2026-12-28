import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Modern Functional Guard for Angular 21
 */
export const roleGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const allowedRoles = (route.data?.['roles'] as string[]) || [];
  const userRole = authService.getUserRole();

  if (!authService.isAuthenticated() || !userRole) {
    router.navigate(['/auth/login']);
    return false;
  }

  if (allowedRoles.length === 0 || allowedRoles.includes(userRole)) {
    return true;
  }

  // Cada rol vuelve a su pantalla de inicio. Un rol desconocido va al login (evita bucles de redirección).
  if (userRole === 'admin' || userRole === 'abogado') return router.parseUrl('/analiticas');
  return router.parseUrl('/auth/login');
};

/** Elige entre dos rutas con la misma dirección según el rol. */
export const soloAdmin: CanMatchFn = () => inject(AuthService).isAdmin();
