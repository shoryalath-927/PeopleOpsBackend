import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { ApiResponse } from './auth.service';
import { EmployeeDto } from './leave-api.service';

// ---- Shapes from com.peopleops.invitation.* and com.peopleops.employee.* ----

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED';

export interface InvitationDto {
  id: number;
  email: string;
  roleName: string;
  status: InvitationStatus;
  expiresAt: string;
  inviteLink: string | null;
}

export interface SendInvitationBody {
  email: string;
  roleId: number;
  managerId: number | null;
  department: string | null;
}

/** GET /api/invitations/validate?token= */
export interface InvitationPreview {
  email: string;
  orgName: string;
  orgCode: string;
  roleName: string;
  department: string | null;
  expiresAt: string;
}

/** GET /api/employees/hierarchy */
export interface HierarchyNode {
  id: number;
  name: string;
  email: string;
  roleName: string;
  department: string | null;
  active: boolean;
  reports: HierarchyNode[];
}

export interface RoleOption { roleId: number; roleName: string; description?: string; }

/** Full role detail — used by RolesComponent */
export interface RoleDetail {
  id: number;
  roleName: string;
  description: string | null;
  moduleCount: number;
  userCount: number;
  createdAt: string;
  editable: boolean;
}

/**
 * Roles seeded by V3 (ids 1–3) and V10 (auto-increment, 4–7 on a fresh DB).
 * Used when /api/roles is not readable — it requires a ROLES_READ authority that
 * the JWT filter currently never grants.
 */
export const SEEDED_ROLES: RoleOption[] = [
  { roleId: 4, roleName: 'CEO', description: 'Top of the hierarchy' },
  { roleId: 5, roleName: 'VP', description: 'Reports to CEO' },
  { roleId: 6, roleName: 'DIRECTOR', description: 'Reports to CEO' },
  { roleId: 1, roleName: 'HR_ADMIN', description: 'Full access' },
  { roleId: 2, roleName: 'MANAGER', description: 'Reports to VP / Director' },
  { roleId: 7, roleName: 'TEAM_LEAD', description: 'Reports to a Manager' },
  { roleId: 3, roleName: 'EMPLOYEE', description: 'Reports to a Manager' },
];

/** Hierarchy rules: which roles a given role normally reports to (empty = top of tree). */
export const REPORTS_TO: Record<string, string[]> = {
  CEO: [],
  VP: ['CEO'],
  DIRECTOR: ['CEO'],
  MANAGER: ['VP', 'DIRECTOR'],
  TEAM_LEAD: ['MANAGER'],
  EMPLOYEE: ['MANAGER', 'TEAM_LEAD'],
  HR_ADMIN: ['CEO', 'VP', 'DIRECTOR'],
};

@Injectable({ providedIn: 'root' })
export class PeopleApiService {
  constructor(private http: HttpClient) {}

  // ---------- invitations ----------

  sendInvitation(body: SendInvitationBody): Observable<InvitationDto> {
    return this.http.post<ApiResponse<InvitationDto>>('/api/invitations', body).pipe(map(r => r.data!));
  }

  invitations(): Observable<InvitationDto[]> {
    return this.http.get<ApiResponse<InvitationDto[]>>('/api/invitations').pipe(map(r => r.data ?? []));
  }

  revokeInvitation(id: number): Observable<void> {
    return this.http.delete<ApiResponse<void>>(`/api/invitations/${id}`).pipe(map(() => undefined));
  }

  /** Public — no auth needed. */
  validateInvitation(token: string): Observable<InvitationPreview> {
    return this.http
      .get<ApiResponse<InvitationPreview>>('/api/invitations/validate', { params: { token } })
      .pipe(map(r => r.data!));
  }

  // ---------- employees ----------

  hierarchy(): Observable<HierarchyNode[]> {
    return this.http.get<ApiResponse<HierarchyNode[]>>('/api/employees/hierarchy').pipe(map(r => r.data ?? []));
  }

  myTeam(): Observable<EmployeeDto[]> {
    return this.http.get<ApiResponse<EmployeeDto[]>>('/api/employees/my-team').pipe(map(r => r.data ?? []));
  }

  /** Real roles if readable, otherwise the seeded list. */
  roles(): Observable<RoleOption[]> {
    return this.http
      .get<ApiResponse<RoleOption[]>>('/api/roles/list', { params: { page: 0, size: 50 } })
      .pipe(
        map(r => (r.data?.length ? r.data : SEEDED_ROLES)),
        catchError(() => of(SEEDED_ROLES)),
      );
  }
}
