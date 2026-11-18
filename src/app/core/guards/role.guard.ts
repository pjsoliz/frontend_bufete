import { inject, Injectable } from '@angular/core';
import { CanActivateFn, CanActivate, ActivatedRouteSnapshot, Router } from '@angular/router';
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

  router.navigate(['/dashboard']);
  return false;
};

@Injectable({
  providedIn: 'root'
})
export class RoleGuard implements CanActivate {
  private authService = inject(AuthService);
  private router = inject(Router);

  canActivate(route: ActivatedRouteSnapshot): boolean {
    const allowedRoles = (route.data?.['roles'] as string[]) || [];
    const userRole = this.authService.getUserRole();

    if (!this.authService.isAuthenticated() || !userRole) {
      this.router.navigate(['/auth/login']);
      return false;
    }

    if (allowedRoles.length === 0 || allowedRoles.includes(userRole)) {
      return true;
    }

    this.router.navigate(['/dashboard']);
    return false;
  }
}
