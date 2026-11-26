import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { ApiResponse } from './auth.service';

// ---- Shapes returned by the Spring backend (com.peopleops.leave.*) ----

export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface LeaveTypeDto {
  id: number;
  orgId: number;
  code: string;               // CASUAL / SICK / EARNED / custom
  name: string;
  annualQuota: number;
  maxConsecutiveDays: number;
  carryForwardLimit: number;
  allowedInProbation: boolean;
  requiresDocumentAfterDays: number | null;
  applicableGender: 'MALE' | 'FEMALE' | 'OTHER' | null;
}

export interface LeaveBalanceDto {
  id: number;
  orgId: number;
  employeeId: number;
  leaveTypeId: number;
  year: number;
  allocated: number;
  used: number;               // incremented only on APPROVE
  carriedForward: number;
}

export interface HolidayDto {
  id: number;
  orgId: number;
  date: string;               // yyyy-MM-dd
  name: string;
}

export interface LeaveRequestDto {
  id: number;
  employeeId: number;
  leaveTypeId: number;
  startDate: string;
  endDate: string;
  days: number;               // working days, computed by the server
  reason: string | null;
  status: LeaveStatus;
  decidedBy: number | null;
  decidedAt: string | null;
  createdAt: string;
}

/** GET /api/employees (EmployeeResponse) */
export interface EmployeeDto {
  id: number;
  empCode: string;
  name: string;
  email: string;
  roleName: string;
  department: string | null;
  managerId: number | null;
  active: boolean;
  onProbation: boolean;
}

export interface ApplyLeaveBody {
  leaveTypeId: number;
  startDate: string;          // yyyy-MM-dd
  endDate: string;
  reason: string;
}

/** Thin client for /api/leaves, /api/leave-types and /api/holidays. */
@Injectable({ providedIn: 'root' })
export class LeaveApiService {
  /** Pending requests the current user can decide on (drives the sidebar badge). */
  readonly pendingToDecide$ = new BehaviorSubject<number>(0);

  private names = new Map<number, Observable<string>>();

  constructor(private http: HttpClient) {}

  types(): Observable<LeaveTypeDto[]> {
    return this.http.get<ApiResponse<LeaveTypeDto[]>>('/api/leave-types').pipe(map(r => r.data ?? []));
  }

  balances(): Observable<LeaveBalanceDto[]> {
    return this.http.get<ApiResponse<LeaveBalanceDto[]>>('/api/leaves/balances').pipe(map(r => r.data ?? []));
  }

  holidays(): Observable<HolidayDto[]> {
    return this.http.get<ApiResponse<HolidayDto[]>>('/api/holidays').pipe(map(r => r.data ?? []));
  }

  /** Employee: own requests · Manager: team's · HR_ADMIN: whole org. */
  requests(): Observable<LeaveRequestDto[]> {
    return this.http.get<ApiResponse<LeaveRequestDto[]>>('/api/leaves').pipe(
      map(r => (r.data ?? []).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
    );
  }

  apply(body: ApplyLeaveBody): Observable<LeaveRequestDto> {
    return this.http.post<ApiResponse<LeaveRequestDto>>('/api/leaves/apply', body).pipe(map(r => r.data!));
  }

  approve(id: number, reason?: string): Observable<LeaveRequestDto> {
    return this.decide(id, 'approve', reason);
  }

  reject(id: number, reason?: string): Observable<LeaveRequestDto> {
    return this.decide(id, 'reject', reason);
  }

  cancel(id: number): Observable<LeaveRequestDto> {
    return this.http.patch<ApiResponse<LeaveRequestDto>>(`/api/leaves/${id}/cancel`, {}).pipe(map(r => r.data!));
  }

  /** GET /api/employees — HR_ADMIN only. Also warms the name cache. */
  employees(): Observable<EmployeeDto[]> {
    return this.http.get<ApiResponse<EmployeeDto[]>>('/api/employees').pipe(
      map(r => r.data ?? []),
      tap(list => list.forEach(e => this.names.set(e.id, of(e.name)))),
    );
  }

  /** GET /api/employees/{id} → name, cached; falls back to "Employee #id". */
  employeeName(id: number): Observable<string> {
    if (!this.names.has(id)) {
      this.names.set(id, this.http.get<ApiResponse<{ name: string }>>(`/api/employees/${id}`).pipe(
        map(r => r.data?.name || `Employee #${id}`),
        catchError(() => of(`Employee #${id}`)),
        shareReplay(1),
      ));
    }
    return this.names.get(id)!;
  }

  /** All roles: team / colleague leaves that are upcoming or active today. */
  colleagues(): Observable<LeaveRequestDto[]> {
    return this.http.get<ApiResponse<LeaveRequestDto[]>>('/api/leaves/colleagues').pipe(
      map(r => (r.data ?? []).slice().sort((a, b) => a.startDate.localeCompare(b.startDate))),
    );
  }

  /** Refreshes the sidebar badge: pending requests not raised by `selfId`. */
  refreshPending(selfId?: number): Observable<LeaveRequestDto[]> {
    return this.requests().pipe(
      tap(list => this.pendingToDecide$.next(list.filter(r => r.status === 'PENDING' && r.employeeId !== selfId).length)),
    );
  }

  private decide(id: number, action: 'approve' | 'reject', reason?: string): Observable<LeaveRequestDto> {
    return this.http
      .patch<ApiResponse<LeaveRequestDto>>(`/api/leaves/${id}/${action}`, reason ? { reason } : {})
      .pipe(map(r => r.data!));
  }
}
