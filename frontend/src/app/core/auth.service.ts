import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, Observable, catchError, map, of, switchMap, throwError } from 'rxjs';
import { apiErrorMessage } from './api-error';

/** Wrapper every backend endpoint returns (com.peopleops.config.ApiResponse). */
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  errorCode?: string;
  timestamp?: string;
}

export interface LoginRequest { email: string; password: string; }
export interface RegisterRequest { orgName: string; orgCode: string; empName: string; email: string; password: string; }

/** POST /api/auth/login → data */
interface LoginResponse { token: string; employeeId: number; orgId: number; name: string; email: string; roleName: string; }

/** POST /api/auth/register → data (note: backend currently returns emp = null) */
interface JwtResponse { token: string; tokenType: string; expiresAt: string; emp: { id: number; name: string; email: string; role: string } | null; }

/** GET /api/auth/me → data */
interface MeResponse { employeeId: number; orgId: number; email: string; roleId: number; roleName: string; permissions: string[]; }

export interface Session {
  token: string;
  name: string;
  email: string;
  role: string;                 // HR_ADMIN / MANAGER / EMPLOYEE
  employeeId?: number;
  orgId?: number;
  orgName?: string;
  permissions?: string[];
}

const KEY = 'peopleops.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private sessionSubject = new BehaviorSubject<Session | null>(this.restore());
  readonly session$ = this.sessionSubject.asObservable();

  constructor(private http: HttpClient) {}

  get session(): Session | null { return this.sessionSubject.value; }
  get token(): string | null { return this.session?.token ?? null; }
  get isLoggedIn(): boolean { return !!this.token; }
  /** 'HR_ADMIN' | 'MANAGER' | 'EMPLOYEE' — anything unknown is treated as EMPLOYEE. */
  get role(): 'HR_ADMIN' | 'MANAGER' | 'EMPLOYEE' {
    const r = (this.session?.role ?? '').toUpperCase().replace(/\s+/g, '_');
    if (r === 'HR_ADMIN' || r === 'HRADMIN' || r === 'ADMIN') return 'HR_ADMIN';
    if (r === 'MANAGER') return 'MANAGER';
    return 'EMPLOYEE';
  }

  hasRole(...roles: string[]): boolean { return roles.includes(this.role); }

  /** Managers and HR admins can approve / reject leave. */
  get canApprove(): boolean { return this.hasRole('MANAGER', 'HR_ADMIN'); }

  login(body: LoginRequest): Observable<Session> {
    return this.http.post<ApiResponse<LoginResponse>>('/api/auth/login', body).pipe(
      map(res => {
        const d = res.data!;
        return this.save({ token: d.token, name: d.name, email: d.email, role: d.roleName, employeeId: d.employeeId, orgId: d.orgId });
      }),
      switchMap(() => this.loadMe()),
      catchError(e => this.fail(e)),
    );
  }

  register(body: RegisterRequest): Observable<Session> {
    return this.http.post<ApiResponse<JwtResponse>>('/api/auth/register', body).pipe(
      map(res => {
        const d = res.data!;
        return this.save({
          token: d.token,
          name: d.emp?.name ?? body.empName,
          email: d.emp?.email ?? body.email,
          role: d.emp?.role ?? 'HR_ADMIN',     // first user of a new org is HR_ADMIN
          employeeId: d.emp?.id,
          orgName: body.orgName,
        });
      }),
      switchMap(() => this.loadMe()),
      catchError(e => this.fail(e)),
    );
  }

  /**
   * POST /api/invitations/accept → data is the JWT string. The employee is now logged in;
   * name comes from the form, org from the invitation preview, the rest from /api/auth/me.
   */
  acceptInvitation(body: { token: string; name: string; password: string }, orgName?: string): Observable<Session> {
    return this.http.post<ApiResponse<string>>('/api/invitations/accept', body).pipe(
      map(res => this.save({ token: res.data!, name: body.name, email: '', role: 'EMPLOYEE', orgName })),
      switchMap(() => this.loadMe()),
      catchError((e: HttpErrorResponse) => {
        this.logout();
        const msg = e.status === 400
          ? apiErrorMessage(e, 'Check your name and password (at least 6 characters).')
          : apiErrorMessage(e, 'This invitation is no longer valid. Ask your HR team for a new link.');
        return throwError(() => new Error(msg));
      }),
    );
  }

  /** Fills employeeId / orgId / role / permissions from the token. Non-fatal if it fails. */
  loadMe(): Observable<Session> {
    return this.http.get<ApiResponse<MeResponse>>('/api/auth/me').pipe(
      map(res => {
        const me = res.data!;
        return this.save({ ...this.session!, employeeId: me.employeeId, orgId: me.orgId, role: me.roleName, email: me.email, permissions: me.permissions });
      }),
      catchError(() => of(this.session!)),
    );
  }

  logout(): void {
    try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
    this.sessionSubject.next(null);
  }

  private save(s: Session): Session {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
    this.sessionSubject.next(s);
    return s;
  }

  private restore(): Session | null {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  private fail(e: HttpErrorResponse): Observable<never> {
    this.logout();
    let msg = apiErrorMessage(e);
    if (e.status === 401) msg = 'Incorrect email or password.';
    // Backend currently maps register conflicts (ResponseStatusException) to a generic 500.
    else if (e.status === 409 || e.status === 500) msg = apiErrorMessage(e, 'That email or organisation code may already be registered.');
    return throwError(() => new Error(msg));
  }
}
