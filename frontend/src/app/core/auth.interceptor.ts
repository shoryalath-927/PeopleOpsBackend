import { Injectable } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/** Endpoints the backend permits without a token (SecurityConfig.permitAll). */
const PUBLIC_ENDPOINTS = ['/api/auth/login', '/api/auth/register', '/api/invitations/validate', '/api/invitations/accept'];

/** Adds `Authorization: Bearer <jwt>` to API calls; signs out on 401 from protected endpoints. */
@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private auth: AuthService, private router: Router) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const isAuthCall = PUBLIC_ENDPOINTS.some(p => req.url.startsWith(p));
    const token = this.auth.token;
    const request = token && !isAuthCall
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

    return next.handle(request).pipe(
      catchError((e: HttpErrorResponse) => {
        if (e.status === 401 && !isAuthCall) {
          this.auth.logout();
          this.router.navigateByUrl('/login');
        }
        return throwError(() => e);
      }),
    );
  }
}
