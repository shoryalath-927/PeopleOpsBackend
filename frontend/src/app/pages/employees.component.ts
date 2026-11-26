import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService, ApiResponse } from '../core/auth.service';
import { apiErrorMessage } from '../core/api-error';
import { PeopleApiService, RoleOption } from '../core/people-api.service';

export interface EmployeeFull {
  id: number; empCode: string; name: string; email: string;
  roleName: string; department: string | null; managerId: number | null;
  joiningDate: string | null; active: boolean; onProbation: boolean;
}

interface AttRec { date: string; checkIn: string | null; checkOut: string | null; status: string; employeeId: number; }
interface TicketRec { id: number; subject: string; category: string; priority: string; status: string; createdAt: string; }

interface DrawerData {
  present: number; late: number; absent: number; onLeave: number; pct: number;
  recentAtt: AttRec[];
  tickets: TicketRec[];
}

@Component({
  selector: 'app-employees',
  template: `
  <div class="page">
    <div class="page-head">
      <div>
        <h2>Employee Management</h2>
        <p>{{ total }} employees · {{ active }} active · {{ inactive }} inactive</p>
      </div>
    </div>

    <div class="banner ok" *ngIf="notice">
      <app-icon name="checkCircle" [size]="16"></app-icon>{{ notice }}
      <button class="banner-x" (click)="notice = ''"><app-icon name="x" [size]="14"></app-icon></button>
    </div>

    <div class="filters" *ngIf="!loading && !loadError">
      <div class="search-box">
        <app-icon name="search" [size]="16"></app-icon>
        <input [(ngModel)]="query" placeholder="Search name, email or code" />
      </div>
      <select class="select" [(ngModel)]="roleFilter">
        <option value="">All roles</option>
        <option *ngFor="let r of roles" [value]="r.roleName">{{ r.roleName }}</option>
      </select>
      <select class="select" [(ngModel)]="statusFilter">
        <option value="all">All status</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </select>
      <span class="muted">{{ shown.length }} shown</span>
    </div>

    <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading employees…</div>
    <div class="card state error-state" *ngIf="loadError">
      <app-icon name="alert" [size]="18"></app-icon>{{ loadError }}
      <button class="btn" (click)="load()">Retry</button>
    </div>

    <div class="card" *ngIf="!loading && !loadError">
      <table class="table">
        <thead>
          <tr>
            <th>Employee</th><th>Code</th><th>Role</th><th>Department</th><th>Joined</th><th>Status</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let e of shown" [class.row-inactive]="!e.active" [class.row-selected]="drawer?.id === e.id"
              style="cursor:pointer" (click)="openDrawer(e)">
            <td>
              <div class="emp-name-cell">
                <span class="avatar sm">{{ initials(e.name) }}</span>
                <div>
                  <div class="h-name">{{ e.name }}</div>
                  <div class="h-sub">{{ e.email }}</div>
                </div>
              </div>
            </td>
            <td class="mono">{{ e.empCode }}</td>
            <td>
              <ng-container *ngIf="editingRole === e.id; else roleTag">
                <div class="inline-select-group" (click)="$event.stopPropagation()">
                  <select [(ngModel)]="pendingRole" class="select select-sm">
                    <option *ngFor="let r of roles" [value]="r.roleName">{{ r.roleName }}</option>
                  </select>
                  <button class="btn btn-sm btn-primary" [disabled]="busyId === e.id" (click)="saveRole(e)">
                    <span class="spinner" *ngIf="busyId === e.id"></span>Save
                  </button>
                  <button class="btn btn-sm" (click)="editingRole = null">Cancel</button>
                </div>
              </ng-container>
              <ng-template #roleTag>
                <span class="tag role-tag">{{ e.roleName }}</span>
                <button class="icon-btn" title="Change role" (click)="$event.stopPropagation(); startEditRole(e)">
                  <app-icon name="pencil" [size]="14"></app-icon>
                </button>
              </ng-template>
            </td>
            <td class="muted">{{ e.department || '—' }}</td>
            <td class="muted">{{ e.joiningDate | date:'d MMM y' }}</td>
            <td>
              <span class="tag" [ngClass]="e.active ? 'Approved' : 'Rejected'">{{ e.active ? 'Active' : 'Inactive' }}</span>
              <span class="tag Pending" *ngIf="e.onProbation" style="margin-left:4px">Probation</span>
            </td>
            <td class="row-actions" (click)="$event.stopPropagation()">
              <button *ngIf="e.active && e.id !== selfId" class="btn btn-sm"
                [disabled]="busyId === e.id" (click)="deactivate(e)">Deactivate</button>
              <button *ngIf="!e.active" class="btn btn-sm btn-primary"
                [disabled]="busyId === e.id" (click)="reactivate(e)">Reactivate</button>
            </td>
          </tr>
          <tr *ngIf="!shown.length"><td colspan="7" class="empty-row">No employees match your filters.</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <!-- Right drawer overlay -->
  <div class="drawer-overlay" *ngIf="drawer" (click)="closeDrawer()"></div>

  <!-- Employee profile drawer -->
  <div class="emp-drawer" [class.open]="drawer">
    <ng-container *ngIf="drawer">

      <!-- Drawer header -->
      <div class="dr-header">
        <span class="avatar lg">{{ initials(drawer.name) }}</span>
        <div class="dr-header-info">
          <div class="dr-name">{{ drawer.name }}</div>
          <div class="dr-sub">{{ drawer.email }}</div>
          <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
            <span class="tag role-tag">{{ drawer.roleName }}</span>
            <span class="tag" [ngClass]="drawer.active ? 'Approved' : 'Rejected'">{{ drawer.active ? 'Active' : 'Inactive' }}</span>
            <span class="tag Pending" *ngIf="drawer.onProbation">Probation</span>
          </div>
        </div>
        <button class="icon-btn dr-close" (click)="closeDrawer()"><app-icon name="x" [size]="18"></app-icon></button>
      </div>

      <!-- Personal info -->
      <div class="dr-section">
        <div class="dr-section-title">Personal Information</div>
        <div class="dr-info-grid">
          <div class="dr-info-row"><span class="dr-label">Emp Code</span><span class="mono">{{ drawer.empCode }}</span></div>
          <div class="dr-info-row"><span class="dr-label">Department</span><span>{{ drawer.department || '—' }}</span></div>
          <div class="dr-info-row"><span class="dr-label">Joined</span><span>{{ drawer.joiningDate | date:'d MMMM y' }}</span></div>
          <div class="dr-info-row"><span class="dr-label">Manager ID</span><span>{{ drawer.managerId || '—' }}</span></div>
        </div>
      </div>

      <!-- Loading state -->
      <div class="card state" *ngIf="drawerLoading" style="margin:16px"><span class="spinner dark"></span>Loading profile…</div>

      <ng-container *ngIf="!drawerLoading && drawerData">

        <!-- Attendance summary -->
        <div class="dr-section">
          <div class="dr-section-title">This Month · Attendance</div>
          <div class="dr-stat-row">
            <div class="dr-stat"><div class="dr-stat-val">{{ drawerData.present }}</div><div class="dr-stat-label">Present</div></div>
            <div class="dr-stat"><div class="dr-stat-val">{{ drawerData.late }}</div><div class="dr-stat-label">Late</div></div>
            <div class="dr-stat"><div class="dr-stat-val">{{ drawerData.absent }}</div><div class="dr-stat-label">Absent</div></div>
            <div class="dr-stat"><div class="dr-stat-val">{{ drawerData.onLeave }}</div><div class="dr-stat-label">On leave</div></div>
            <div class="dr-stat"><div class="dr-stat-val">{{ drawerData.pct }}<small>%</small></div><div class="dr-stat-label">Attendance</div></div>
          </div>
        </div>

        <!-- Recent attendance log -->
        <div class="dr-section" *ngIf="drawerData.recentAtt.length">
          <div class="dr-section-title">Recent Logs</div>
          <table class="table" style="font-size:12px">
            <thead><tr><th>Date</th><th>In</th><th>Out</th><th>Status</th></tr></thead>
            <tbody>
              <tr *ngFor="let r of drawerData.recentAtt | slice:0:8">
                <td class="mono">{{ r.date | date:'d MMM' }}</td>
                <td class="mono">{{ fmtT(r.checkIn) }}</td>
                <td class="mono">{{ fmtT(r.checkOut) }}</td>
                <td><span class="tag" style="font-size:10px" [ngClass]="attClass(r.status)">{{ attLabel(r.status) }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="dr-section" *ngIf="!drawerData.recentAtt.length">
          <div class="dr-section-title">Recent Logs</div>
          <div class="empty-row" style="font-size:12px;padding:8px 0">No attendance records this month.</div>
        </div>

        <!-- Tickets -->
        <div class="dr-section">
          <div class="dr-section-title">Support Tickets</div>
          <div *ngIf="!drawerData.tickets.length" class="empty-row" style="font-size:12px;padding:8px 0">No tickets raised.</div>
          <div class="dr-ticket" *ngFor="let t of drawerData.tickets">
            <div class="dr-ticket-top">
              <span class="mono" style="font-size:11px;color:var(--text-3)">#{{ t.id }}</span>
              <span class="tag" style="font-size:10px" [ngClass]="ticketStatusClass(t.status)">{{ t.status | titlecase }}</span>
            </div>
            <div class="dr-ticket-subject">{{ t.subject }}</div>
            <div class="dr-ticket-meta">{{ t.category }} · {{ t.priority }} · {{ t.createdAt | date:'d MMM y' }}</div>
          </div>
        </div>

      </ng-container>
    </ng-container>
  </div>`,
  styles: [`
    .row-inactive td { opacity: 0.55; }
    .row-selected td { background: var(--primary-soft, #eff6ff) !important; }
    .emp-name-cell { display: flex; align-items: center; gap: 10px; }
    .role-tag { font-size: 11px; }
    .inline-select-group { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .select-sm { font-size: 12px; padding: 3px 6px; }

    /* Drawer */
    .drawer-overlay { position:fixed;inset:0;background:rgba(0,0,0,.18);z-index:200; }
    .emp-drawer {
      position:fixed;top:0;right:0;bottom:0;width:420px;max-width:100vw;
      background:var(--bg,#fff);z-index:201;overflow-y:auto;
      transform:translateX(100%);transition:transform .25s ease;
      box-shadow:-4px 0 32px rgba(0,0,0,.12);
      display:flex;flex-direction:column;
    }
    .emp-drawer.open { transform:translateX(0); }

    .dr-header { display:flex;align-items:flex-start;gap:14px;padding:24px 20px 20px;border-bottom:1px solid var(--border); }
    .avatar.lg { width:52px;height:52px;font-size:18px;flex-shrink:0; }
    .dr-header-info { flex:1;min-width:0; }
    .dr-name { font-size:16px;font-weight:700;color:var(--text-1); }
    .dr-sub { font-size:12px;color:var(--text-3);margin-top:2px;word-break:break-all; }
    .dr-close { margin-left:auto;flex-shrink:0; }

    .dr-section { padding:16px 20px;border-bottom:1px solid var(--border); }
    .dr-section:last-child { border-bottom:none; }
    .dr-section-title { font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--text-3);margin-bottom:12px; }

    .dr-info-grid { display:flex;flex-direction:column;gap:8px; }
    .dr-info-row { display:flex;justify-content:space-between;align-items:center;font-size:13px; }
    .dr-label { color:var(--text-3);font-size:12px; }

    .dr-stat-row { display:flex;gap:0;border:1px solid var(--border);border-radius:8px;overflow:hidden; }
    .dr-stat { flex:1;text-align:center;padding:10px 6px;border-right:1px solid var(--border); }
    .dr-stat:last-child { border-right:none; }
    .dr-stat-val { font-size:18px;font-weight:700;color:var(--text-1); }
    .dr-stat-val small { font-size:11px;font-weight:400; }
    .dr-stat-label { font-size:10px;color:var(--text-3);margin-top:2px; }

    .dr-ticket { padding:10px 0;border-bottom:1px solid var(--border); }
    .dr-ticket:last-child { border-bottom:none; }
    .dr-ticket-top { display:flex;align-items:center;justify-content:space-between;margin-bottom:4px; }
    .dr-ticket-subject { font-size:13px;font-weight:500;color:var(--text-1); }
    .dr-ticket-meta { font-size:11px;color:var(--text-3);margin-top:3px; }
  `],
})
export class EmployeesComponent implements OnInit {
  employees: EmployeeFull[] = [];
  roles: RoleOption[] = [];
  loading = true;
  loadError = '';
  notice = '';

  query = '';
  roleFilter = '';
  statusFilter = 'active';

  editingRole: number | null = null;
  pendingRole = '';
  busyId: number | null = null;

  drawer: EmployeeFull | null = null;
  drawerLoading = false;
  drawerData: DrawerData | null = null;

  constructor(private http: HttpClient, private people: PeopleApiService, public auth: AuthService) {}

  get selfId(): number | undefined { return this.auth.session?.employeeId; }

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true; this.loadError = '';
    forkJoin({
      employees: this.http.get<ApiResponse<EmployeeFull[]>>('/api/employees').pipe(map(r => r.data ?? [])),
      roles: this.people.roles(),
    }).subscribe({
      next: ({ employees, roles }) => { this.employees = employees; this.roles = roles; this.loading = false; },
      error: e => { this.loadError = apiErrorMessage(e, "Couldn't load employees."); this.loading = false; },
    });
  }

  openDrawer(emp: EmployeeFull): void {
    this.drawer = emp;
    this.drawerData = null;
    this.drawerLoading = true;
    const now = new Date();
    const year = now.getFullYear(), month = now.getMonth() + 1;
    forkJoin({
      att: this.http.get<ApiResponse<AttRec[]>>('/api/attendance/team', { params: { year, month } })
        .pipe(map(r => (r.data ?? []).filter(a => a.employeeId === emp.id))),
      tickets: this.http.get<ApiResponse<TicketRec[]>>('/api/tickets', { params: { employeeId: emp.id } })
        .pipe(map(r => r.data ?? [])),
    }).subscribe({
      next: ({ att, tickets }) => {
        const present = att.filter(r => r.status === 'PRESENT').length;
        const half    = att.filter(r => r.status === 'HALF_DAY').length;
        const late    = att.filter(r => r.checkIn && r.checkIn > r.date + 'T10:30:00').length;
        const absent  = att.filter(r => r.status === 'ABSENT').length;
        const onLeave = att.filter(r => r.status === 'ON_LEAVE').length;
        const worked  = present + half;
        const total   = att.filter(r => r.status !== 'HOLIDAY').length || 1;
        this.drawerData = {
          present: worked, late, absent, onLeave,
          pct: Math.round((worked / total) * 100),
          recentAtt: [...att].sort((a, b) => b.date.localeCompare(a.date)),
          tickets,
        };
        this.drawerLoading = false;
      },
      error: () => { this.drawerLoading = false; },
    });
  }

  closeDrawer(): void { this.drawer = null; this.drawerData = null; }

  get shown(): EmployeeFull[] {
    const q = this.query.trim().toLowerCase();
    return this.employees.filter(e =>
      (!q || e.name.toLowerCase().includes(q) || e.email.toLowerCase().includes(q) || e.empCode.toLowerCase().includes(q)) &&
      (!this.roleFilter || e.roleName === this.roleFilter) &&
      (this.statusFilter === 'all' || (this.statusFilter === 'active' ? e.active : !e.active))
    );
  }

  get total(): number { return this.employees.length; }
  get active(): number { return this.employees.filter(e => e.active).length; }
  get inactive(): number { return this.employees.filter(e => !e.active).length; }

  initials(name: string): string {
    return (name || '?').split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();
  }

  fmtT(dt: string | null): string {
    if (!dt) return '—';
    try { return new Date(dt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }); }
    catch { return '—'; }
  }

  attClass(s: string): string {
    return { PRESENT: 'Approved', ABSENT: 'Rejected', HALF_DAY: 'Pending', ON_LEAVE: 'Leave', HOLIDAY: '' }[s] ?? '';
  }
  attLabel(s: string): string {
    return { PRESENT: 'Present', ABSENT: 'Absent', HALF_DAY: 'Half day', ON_LEAVE: 'On leave', HOLIDAY: 'Holiday' }[s] ?? s;
  }
  ticketStatusClass(s: string): string {
    return { OPEN: 'Pending', IN_PROGRESS: 'Leave', RESOLVED: 'Approved', CLOSED: '' }[s] ?? '';
  }

  startEditRole(e: EmployeeFull): void { this.editingRole = e.id; this.pendingRole = e.roleName; }

  saveRole(e: EmployeeFull): void {
    const role = this.roles.find(r => r.roleName === this.pendingRole);
    if (!role || role.roleName === e.roleName) { this.editingRole = null; return; }
    this.busyId = e.id;
    this.http.patch<ApiResponse<EmployeeFull>>(`/api/employees/${e.id}/role`, { roleId: role.roleId })
      .pipe(map(r => r.data!))
      .subscribe({
        next: updated => {
          this.busyId = null; this.editingRole = null;
          const idx = this.employees.findIndex(x => x.id === e.id);
          if (idx >= 0) this.employees[idx] = { ...this.employees[idx], roleName: updated.roleName };
          if (this.drawer?.id === e.id) this.drawer = { ...this.drawer, roleName: updated.roleName };
          this.notice = `${e.name}'s role updated to ${updated.roleName}.`;
        },
        error: err => { this.busyId = null; alert(apiErrorMessage(err, "Couldn't update role.")); },
      });
  }

  deactivate(e: EmployeeFull): void {
    if (!confirm(`Deactivate ${e.name}? They will no longer be able to log in.`)) return;
    this.busyId = e.id;
    this.http.patch<ApiResponse<EmployeeFull>>(`/api/employees/${e.id}/deactivate`, {}).pipe(map(r => r.data!))
      .subscribe({
        next: updated => {
          this.busyId = null;
          const idx = this.employees.findIndex(x => x.id === e.id);
          if (idx >= 0) this.employees[idx] = { ...this.employees[idx], active: updated.active };
          if (this.drawer?.id === e.id) this.drawer = { ...this.drawer, active: false };
          this.notice = `${e.name} has been deactivated.`;
        },
        error: err => { this.busyId = null; alert(apiErrorMessage(err, "Couldn't deactivate.")); },
      });
  }

  reactivate(e: EmployeeFull): void {
    this.busyId = e.id;
    this.http.patch<ApiResponse<EmployeeFull>>(`/api/employees/${e.id}/reactivate`, {}).pipe(map(r => r.data!))
      .subscribe({
        next: updated => {
          this.busyId = null;
          const idx = this.employees.findIndex(x => x.id === e.id);
          if (idx >= 0) this.employees[idx] = { ...this.employees[idx], active: updated.active };
          if (this.drawer?.id === e.id) this.drawer = { ...this.drawer, active: true };
          this.notice = `${e.name} has been reactivated.`;
        },
        error: err => { this.busyId = null; alert(apiErrorMessage(err, "Couldn't reactivate.")); },
      });
  }
}
