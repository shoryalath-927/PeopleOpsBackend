import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { apiErrorMessage } from '../core/api-error';
import { EmployeeDto, LeaveApiService, LeaveRequestDto, LeaveStatus, LeaveTypeDto } from '../core/leave-api.service';

type Mode = 'team' | 'all';
type StatusFilter = LeaveStatus | 'ALL';

/**
 * /leaves/team (MANAGER, HR_ADMIN) — requests from my direct reports, focused on approving.
 * /leaves/all  (HR_ADMIN)          — every request in the organisation, filterable table.
 */
@Component({
  selector: 'app-leave-requests',
  template: `
  <div class="page">
    <div class="page-head">
      <div>
        <h2>{{ mode === 'team' ? 'Team Requests' : 'All Org Leaves' }}</h2>
        <p>{{ mode === 'team' ? 'Leave requests from people who report to you' : 'Every leave request in your organisation' }} · decisions are logged</p>
      </div>
      <div class="auth-tabs small">
        <a *ngFor="let s of statusTabs" [class.active]="status === s" (click)="status = s">
          {{ s === 'ALL' ? 'All' : (s | titlecase) }}<ng-container *ngIf="s === 'PENDING'"> ({{ count('PENDING') }})</ng-container>
        </a>
      </div>
    </div>

    <div class="banner ok" *ngIf="notice"><app-icon name="checkCircle" [size]="16"></app-icon>{{ notice }}<button class="banner-x" (click)="notice = ''"><app-icon name="x" [size]="14"></app-icon></button></div>

    <div class="filters" *ngIf="mode === 'all' && !loading && !loadError">
      <div class="search-box"><app-icon name="search" [size]="16"></app-icon><input [(ngModel)]="query" placeholder="Search employee or reason" /></div>
      <select class="select" [(ngModel)]="typeFilter">
        <option [ngValue]="null">All leave types</option>
        <option *ngFor="let t of types" [ngValue]="t.id">{{ t.name }}</option>
      </select>
      <span class="muted">{{ shown.length }} request{{ shown.length === 1 ? '' : 's' }}</span>
    </div>

    <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading requests…</div>
    <div class="card state error-state" *ngIf="loadError"><app-icon name="alert" [size]="18"></app-icon>{{ loadError }}<button class="btn" (click)="load()">Retry</button></div>
    <div class="card state" *ngIf="!loading && !loadError && !shown.length">
      <app-icon name="checkCircle" [size]="18"></app-icon>{{ status === 'PENDING' ? 'You’re all caught up — nothing to approve.' : 'No requests match.' }}
    </div>

    <!-- Team: card list -->
    <div class="approval-list" *ngIf="mode === 'team' && !loading && !loadError">
      <div class="card approval" *ngFor="let r of shown">
        <ng-container *ngIf="nameOf(r.employeeId) | async as name">
          <span class="avatar">{{ initials(name) }}</span>
          <div class="grow">
            <div class="approval-name">{{ name }} <span class="muted">· #{{ r.id }}</span></div>
            <div class="approval-sub">
              {{ typeName(r.leaveTypeId) }} · {{ r.startDate | date:'d MMM' }}{{ r.endDate !== r.startDate ? ' – ' + (r.endDate | date:'d MMM y') : '' }}
              · {{ r.days }} day{{ r.days === 1 ? '' : 's' }}<ng-container *ngIf="r.reason"> — “{{ r.reason }}”</ng-container>
            </div>
            <div class="approval-meta">Applied {{ r.createdAt | date:'d MMM, h:mm a' }}</div>
            <input *ngIf="r.status === 'PENDING' && noteFor === r.id" class="note-input" [(ngModel)]="note"
              placeholder="Optional note (saved to the audit log)" (keydown.escape)="noteFor = null" />
          </div>
          <ng-container *ngIf="r.status === 'PENDING'; else teamDone">
            <button class="icon-btn" title="Add a note" (click)="toggleNote(r.id)"><app-icon name="pencil" [size]="16"></app-icon></button>
            <button class="btn" [disabled]="busyId === r.id" (click)="decide(r, 'reject')">Reject</button>
            <button class="btn btn-primary" [disabled]="busyId === r.id" (click)="decide(r, 'approve')">
              <span class="spinner" *ngIf="busyId === r.id"></span>Approve
            </button>
          </ng-container>
          <ng-template #teamDone><span class="tag" [ngClass]="r.status">{{ r.status | titlecase }}</span></ng-template>
        </ng-container>
      </div>
    </div>

    <!-- All: table -->
    <div class="card" *ngIf="mode === 'all' && !loading && !loadError && shown.length">
      <table class="table">
        <thead><tr><th>ID</th><th>Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Applied</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let r of shown">
            <td class="mono">#{{ r.id }}</td>
            <td><b>{{ nameOf(r.employeeId) | async }}</b><div class="h-sub" *ngIf="empById(r.employeeId)?.department as d">{{ d }}</div></td>
            <td>{{ typeName(r.leaveTypeId) }}</td>
            <td>{{ r.startDate | date:'d MMM' }}{{ r.endDate !== r.startDate ? ' – ' + (r.endDate | date:'d MMM yy') : '' }}</td>
            <td>{{ r.days }}</td>
            <td class="muted">{{ r.reason || '—' }}</td>
            <td class="muted">{{ r.createdAt | date:'d MMM' }}</td>
            <td><span class="tag" [ngClass]="r.status">{{ r.status | titlecase }}</span></td>
            <td class="row-actions">
              <ng-container *ngIf="r.status === 'PENDING' && r.employeeId !== selfId">
                <button class="btn btn-sm" [disabled]="busyId === r.id" (click)="decide(r, 'reject')">Reject</button>
                <button class="btn btn-sm btn-primary" [disabled]="busyId === r.id" (click)="decide(r, 'approve')">Approve</button>
              </ng-container>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>`,
})
export class LeaveRequestsComponent implements OnInit {
  mode: Mode = 'team';
  status: StatusFilter = 'PENDING';
  statusTabs: StatusFilter[] = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'ALL'];
  query = '';
  typeFilter: number | null = null;

  loading = true;
  loadError = '';
  notice = '';
  busyId: number | null = null;
  noteFor: number | null = null;
  note = '';

  requests: LeaveRequestDto[] = [];
  types: LeaveTypeDto[] = [];
  employees: EmployeeDto[] = [];

  constructor(private route: ActivatedRoute, public auth: AuthService, private api: LeaveApiService) {}

  get selfId(): number | undefined { return this.auth.session?.employeeId; }

  ngOnInit(): void {
    this.route.data.subscribe(d => {
      this.mode = d['mode'] ?? 'team';
      this.status = 'PENDING';
      this.load();
    });
  }

  load(): void {
    this.loading = true;
    this.loadError = '';
    forkJoin({
      requests: this.api.refreshPending(this.selfId),
      types: this.api.types(),
      // HR admins can list employees: gives names in one call and lets us work out direct reports.
      employees: this.auth.hasRole('HR_ADMIN') ? this.api.employees() : of([] as EmployeeDto[]),
    }).subscribe({
      next: d => { Object.assign(this, d); this.loading = false; },
      error: e => { this.loadError = apiErrorMessage(e, 'Couldn’t load requests.'); this.loading = false; },
    });
  }

  /**
   * Backend scope: MANAGER → team only; HR_ADMIN → whole org.
   * Team view for HR_ADMIN therefore narrows to employees whose managerId is me.
   */
  private get scoped(): LeaveRequestDto[] {
    const others = this.requests.filter(r => this.mode === 'all' || r.employeeId !== this.selfId);
    if (this.mode === 'team' && this.auth.hasRole('HR_ADMIN')) {
      const reports = new Set(this.employees.filter(e => e.managerId === this.selfId).map(e => e.id));
      return others.filter(r => reports.has(r.employeeId));
    }
    return others;
  }

  get shown(): LeaveRequestDto[] {
    const q = this.query.trim().toLowerCase();
    return this.scoped.filter(r =>
      (this.status === 'ALL' || r.status === this.status) &&
      (this.typeFilter === null || r.leaveTypeId === this.typeFilter) &&
      (!q || (this.empById(r.employeeId)?.name ?? '').toLowerCase().includes(q) || (r.reason ?? '').toLowerCase().includes(q)),
    );
  }

  count(s: LeaveStatus): number { return this.scoped.filter(r => r.status === s).length; }

  empById(id: number): EmployeeDto | undefined { return this.employees.find(e => e.id === id); }
  nameOf(id: number): Observable<string> { return this.api.employeeName(id); }
  typeName(id: number): string { return this.types.find(t => t.id === id)?.name ?? `Type #${id}`; }
  initials(n: string): string { return n.replace(/#\d+/, '').split(/\s+/).filter(Boolean).map(p => p[0]).join('').slice(0, 2).toUpperCase() || '?'; }

  toggleNote(id: number): void {
    this.noteFor = this.noteFor === id ? null : id;
    this.note = '';
  }

  decide(r: LeaveRequestDto, action: 'approve' | 'reject'): void {
    const reason = this.noteFor === r.id ? this.note.trim() : '';
    this.busyId = r.id;
    const call = action === 'approve' ? this.api.approve(r.id, reason) : this.api.reject(r.id, reason);
    call.subscribe({
      next: updated => {
        this.busyId = null;
        this.noteFor = null;
        this.requests = this.requests.map(x => (x.id === updated.id ? updated : x));
        this.api.pendingToDecide$.next(this.requests.filter(x => x.status === 'PENDING' && x.employeeId !== this.selfId).length);
        this.notice = `Request #${r.id} ${action === 'approve' ? 'approved' : 'rejected'}.`;
      },
      error: e => { this.busyId = null; alert(apiErrorMessage(e, `Couldn’t ${action} the request.`)); },
    });
  }
}
