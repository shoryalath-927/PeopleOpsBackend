import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService, ApiResponse } from '../core/auth.service';
import { apiErrorMessage } from '../core/api-error';
import { PeopleApiService, RoleOption } from '../core/people-api.service';

export interface EmployeeFull {
  id: number;
  empCode: string;
  name: string;
  email: string;
  roleName: string;
  department: string | null;
  managerId: number | null;
  joiningDate: string | null;
  active: boolean;
  onProbation: boolean;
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

    <!-- Filters -->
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

    <!-- Table -->
    <div class="card" *ngIf="!loading && !loadError">
      <table class="table">
        <thead>
          <tr>
            <th>Employee</th>
            <th>Code</th>
            <th>Role</th>
            <th>Department</th>
            <th>Joined</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let e of shown" [class.row-inactive]="!e.active">
            <td>
              <div class="emp-name-cell">
                <span class="avatar sm" [attr.data-role]="e.roleName">{{ initials(e.name) }}</span>
                <div>
                  <div class="h-name">{{ e.name }}</div>
                  <div class="h-sub">{{ e.email }}</div>
                </div>
              </div>
            </td>
            <td class="mono">{{ e.empCode }}</td>
            <td>
              <!-- Inline role picker -->
              <ng-container *ngIf="editingRole === e.id; else roleTag">
                <div class="inline-select-group">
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
                <button class="icon-btn" title="Change role" (click)="startEditRole(e)">
                  <app-icon name="pencil" [size]="14"></app-icon>
                </button>
              </ng-template>
            </td>
            <td class="muted">{{ e.department || '—' }}</td>
            <td class="muted">{{ e.joiningDate | date:'d MMM y' }}</td>
            <td>
              <span class="tag" [ngClass]="e.active ? 'Approved' : 'Rejected'">
                {{ e.active ? 'Active' : 'Inactive' }}
              </span>
              <span class="tag Pending" *ngIf="e.onProbation" style="margin-left:4px">Probation</span>
            </td>
            <td class="row-actions">
              <button *ngIf="e.active && e.id !== selfId"
                class="btn btn-sm"
                [disabled]="busyId === e.id"
                (click)="deactivate(e)">Deactivate</button>
              <button *ngIf="!e.active"
                class="btn btn-sm btn-primary"
                [disabled]="busyId === e.id"
                (click)="reactivate(e)">Reactivate</button>
            </td>
          </tr>
          <tr *ngIf="!shown.length">
            <td colspan="7" class="empty-row">No employees match your filters.</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>`,
  styles: [`
    .row-inactive td { opacity: 0.55; }
    .emp-name-cell { display: flex; align-items: center; gap: 10px; }
    .role-tag { font-size: 11px; }
    .inline-select-group { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .select-sm { font-size: 12px; padding: 3px 6px; }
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

  constructor(
    private http: HttpClient,
    private people: PeopleApiService,
    public auth: AuthService,
  ) {}

  get selfId(): number | undefined { return this.auth.session?.employeeId; }

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.loadError = '';
    forkJoin({
      employees: this.http.get<ApiResponse<EmployeeFull[]>>('/api/employees').pipe(map(r => r.data ?? [])),
      roles: this.people.roles(),
    }).subscribe({
      next: ({ employees, roles }) => {
        this.employees = employees;
        this.roles = roles;
        this.loading = false;
      },
      error: e => { this.loadError = apiErrorMessage(e, "Couldn't load employees."); this.loading = false; },
    });
  }

  get shown(): EmployeeFull[] {
    const q = this.query.trim().toLowerCase();
    return this.employees.filter(e =>
      (!q || e.name.toLowerCase().includes(q) || e.email.toLowerCase().includes(q) || e.empCode.toLowerCase().includes(q)) &&
      (!this.roleFilter || e.roleName === this.roleFilter) &&
      (this.statusFilter === 'all' || (this.statusFilter === 'active' ? e.active : !e.active)),
    );
  }

  get total(): number { return this.employees.length; }
  get active(): number { return this.employees.filter(e => e.active).length; }
  get inactive(): number { return this.employees.filter(e => !e.active).length; }

  initials(name: string): string {
    return name.split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();
  }

  startEditRole(e: EmployeeFull): void {
    this.editingRole = e.id;
    this.pendingRole = e.roleName;
  }

  saveRole(e: EmployeeFull): void {
    const role = this.roles.find(r => r.roleName === this.pendingRole);
    if (!role || role.roleName === e.roleName) { this.editingRole = null; return; }
    this.busyId = e.id;
    this.http.patch<ApiResponse<EmployeeFull>>(`/api/employees/${e.id}/role`, { roleId: role.roleId })
      .pipe(map(r => r.data!))
      .subscribe({
        next: updated => {
          this.busyId = null;
          this.editingRole = null;
          const idx = this.employees.findIndex(x => x.id === e.id);
          if (idx >= 0) this.employees[idx] = { ...this.employees[idx], roleName: updated.roleName };
          this.notice = `${e.name}'s role updated to ${updated.roleName}.`;
        },
        error: err => { this.busyId = null; alert(apiErrorMessage(err, "Couldn't update role.")); },
      });
  }

  deactivate(e: EmployeeFull): void {
    if (!confirm(`Deactivate ${e.name}? They will no longer be able to log in.`)) return;
    this.busyId = e.id;
    this.http.patch<ApiResponse<EmployeeFull>>(`/api/employees/${e.id}/deactivate`, {})
      .pipe(map(r => r.data!))
      .subscribe({
        next: updated => {
          this.busyId = null;
          const idx = this.employees.findIndex(x => x.id === e.id);
          if (idx >= 0) this.employees[idx] = { ...this.employees[idx], active: updated.active };
          this.notice = `${e.name} has been deactivated.`;
        },
        error: err => { this.busyId = null; alert(apiErrorMessage(err, "Couldn't deactivate.")); },
      });
  }

  reactivate(e: EmployeeFull): void {
    this.busyId = e.id;
    this.http.patch<ApiResponse<EmployeeFull>>(`/api/employees/${e.id}/reactivate`, {})
      .pipe(map(r => r.data!))
      .subscribe({
        next: updated => {
          this.busyId = null;
          const idx = this.employees.findIndex(x => x.id === e.id);
          if (idx >= 0) this.employees[idx] = { ...this.employees[idx], active: updated.active };
          this.notice = `${e.name} has been reactivated.`;
        },
        error: err => { this.busyId = null; alert(apiErrorMessage(err, "Couldn't reactivate.")); },
      });
  }
}
