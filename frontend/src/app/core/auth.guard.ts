import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export type Role = 'HR_ADMIN' | 'MANAGER' | 'EMPLOYEE';

/** Only signed-in users reach the app. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn || inject(Router).parseUrl('/login');
};

/**
 * Lets the route through only for the given roles; everyone else lands on /dashboard.
 * The role comes from the stored session (login response, refreshed from /api/auth/me).
 */
export const roleGuard = (allowedRoles: Role[]): CanActivateFn => () => {
  const auth = inject(AuthService);
  return allowedRoles.includes(auth.role) || inject(Router).createUrlTree(['/dashboard']);
};
