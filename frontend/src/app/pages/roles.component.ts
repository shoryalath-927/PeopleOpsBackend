import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService, ApiResponse } from '../core/auth.service';
import { apiErrorMessage } from '../core/api-error';

export interface RoleDetail {
  id: number;
  roleName: string;
  description: string | null;
  moduleCount: number;
  userCount: number;
  createdAt: string;
  editable: boolean;
}

export interface ModulePermission {
  name: string;
  privilege: 'READ' | 'WRITE' | 'NO_ACCESS';
}

export interface ModuleOption {
  id: number;
  name: string;
}

export interface RoleUser {
  userId: number;
  userName: string;
  userRole: string;
}

@Component({
  selector: 'app-roles',
  template: `
  <div class="page">
    <div class="page-head">
      <div>
        <h2>Role Management</h2>
        <p>{{ roles.length }} roles · define what each role can read and write</p>
      </div>
      <button class="btn btn-primary" (click)="openCreate()">
        <app-icon name="pencil" [size]="16"></app-icon>New role
      </button>
    </div>

    <div class="banner ok" *ngIf="notice">
      <app-icon name="checkCircle" [size]="16"></app-icon>{{ notice }}
      <button class="banner-x" (click)="notice = ''"><app-icon name="x" [size]="14"></app-icon></button>
    </div>
    <div class="banner error" *ngIf="actionError">
      <app-icon name="alert" [size]="16"></app-icon>{{ actionError }}
      <button class="banner-x" (click)="actionError = ''"><app-icon name="x" [size]="14"></app-icon></button>
    </div>

    <!-- Create form -->
    <form class="card form-card" *ngIf="showCreate" (ngSubmit)="createRole()">
      <label>Role name<input [(ngModel)]="newName" name="name" required placeholder="e.g. PAYROLL_ADMIN" /></label>
      <label class="wide">Description<input [(ngModel)]="newDesc" name="desc" placeholder="What this role can do" /></label>
      <div class="form-actions">
        <button type="button" class="btn" (click)="showCreate = false">Cancel</button>
        <button type="submit" class="btn btn-primary" [disabled]="creating || !newName.trim()">
          <span class="spinner" *ngIf="creating"></span>{{ creating ? 'Creating…' : 'Create role' }}
        </button>
      </div>
    </form>

    <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading roles…</div>
    <div class="card state error-state" *ngIf="loadError">
      <app-icon name="alert" [size]="18"></app-icon>{{ loadError }}
      <button class="btn" (click)="load()">Retry</button>
    </div>

    <!-- Role cards -->
    <div class="people-grid" *ngIf="!loading && !loadError">
      <div class="card role-card" *ngFor="let r of roles" [class.expanded]="expanded === r.id">
        <div class="role-card-head">
          <div class="grow">
            <div class="role-name">{{ r.roleName }}
              <span class="tag" *ngIf="!r.editable" style="font-size:10px">System</span>
            </div>
            <div class="h-sub">{{ r.description || 'No description' }}</div>
            <div class="role-stats">
              <span><app-icon name="users" [size]="13"></app-icon>{{ r.userCount }} user{{ r.userCount === 1 ? '' : 's' }}</span>
              <span><app-icon name="shield" [size]="13"></app-icon>{{ r.moduleCount }} module{{ r.moduleCount === 1 ? '' : 's' }}</span>
            </div>
          </div>
          <div class="role-actions">
            <button class="btn btn-sm" (click)="toggleExpand(r.id)">
              {{ expanded === r.id ? 'Collapse' : 'Permissions' }}
            </button>
            <button class="btn btn-sm" (click)="loadUsers(r.id)" *ngIf="r.userCount > 0">
              Users
            </button>
            <button class="btn btn-sm" [disabled]="!r.editable || busyId === r.id" (click)="deleteRole(r)"
              title="{{ r.editable ? 'Delete this role' : 'System roles cannot be deleted' }}">
              <app-icon name="x" [size]="14"></app-icon>
            </button>
          </div>
        </div>

        <!-- Permissions editor -->
        <div class="perm-section" *ngIf="expanded === r.id">
          <div class="card state" *ngIf="permsLoading"><span class="spinner dark"></span></div>
          <ng-container *ngIf="!permsLoading && permsFor[r.id] as perms">
            <table class="table perm-table">
              <thead><tr><th>Module</th><th>Access level</th></tr></thead>
              <tbody>
                <tr *ngFor="let p of perms">
                  <td><strong>{{ p.name }}</strong></td>
                  <td>
                    <select class="select select-sm"
                      [(ngModel)]="p.privilege"
                      [disabled]="!r.editable">
                      <option value="READ">Read</option>
                      <option value="WRITE">Write</option>
                      <option value="NO_ACCESS">No access</option>
                    </select>
                  </td>
                </tr>
              </tbody>
            </table>
            <div class="form-actions" *ngIf="r.editable">
              <button class="btn btn-primary" [disabled]="savingPerms === r.id" (click)="savePerms(r)">
                <span class="spinner" *ngIf="savingPerms === r.id"></span>
                {{ savingPerms === r.id ? 'Saving…' : 'Save permissions' }}
              </button>
            </div>
          </ng-container>
        </div>

        <!-- Users list -->
        <div class="perm-section" *ngIf="usersFor[r.id] as users">
          <div class="section-mini-head">
            <span>Users with this role</span>
            <button class="icon-btn" (click)="clearUsers(r.id)"><app-icon name="x" [size]="14"></app-icon></button>
          </div>
          <div class="who-list">
            <div class="who" *ngFor="let u of users">
              <span class="avatar sm">{{ initials(u.userName) }}</span>
              <div class="grow"><div class="h-name">{{ u.userName }}</div></div>
              <span class="tag role-tag">{{ u.userRole }}</span>
            </div>
            <div class="empty-row" *ngIf="!users.length">No users assigned.</div>
          </div>
        </div>
      </div>

      <div class="card state" *ngIf="!roles.length">
        <app-icon name="shield" [size]="18"></app-icon>No roles found.
      </div>
    </div>
  </div>`,
  styles: [`
    .role-card { transition: none; }
    .role-card-head { display: flex; align-items: flex-start; gap: 12px; }
    .role-name { font-weight: 600; font-size: 14px; display: flex; align-items: center; gap: 6px; }
    .role-stats { display: flex; gap: 12px; margin-top: 6px; font-size: 12px; color: var(--muted); }
    .role-stats span { display: flex; align-items: center; gap: 4px; }
    .role-actions { display: flex; gap: 6px; align-items: center; flex-shrink: 0; }
    .perm-section { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--border); }
    .perm-table { margin-bottom: 12px; }
    .select-sm { font-size: 12px; padding: 3px 6px; }
    .role-tag { font-size: 11px; }
    .section-mini-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-weight: 600; font-size: 13px; }
  `],
})
export class RolesComponent implements OnInit {
  roles: RoleDetail[] = [];
  modules: ModuleOption[] = [];
  loading = true;
  loadError = '';
  notice = '';
  actionError = '';

  showCreate = false;
  creating = false;
  newName = '';
  newDesc = '';

  expanded: number | null = null;
  permsFor: Record<number, ModulePermission[]> = {};
  permsLoading = false;
  savingPerms: number | null = null;

  usersFor: Record<number, RoleUser[]> = {};
  busyId: number | null = null;

  constructor(private http: HttpClient, public auth: AuthService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.loadError = '';
    forkJoin({
      roles: this.http.get<ApiResponse<RoleDetail[]>>('/api/roles/list', { params: { page: 0, size: 50 } })
        .pipe(map(r => r.data ?? [])),
      modules: this.http.get<ApiResponse<ModuleOption[]>>('/api/modules').pipe(map(r => r.data ?? [])),
    }).subscribe({
      next: ({ roles, modules }) => { this.roles = roles; this.modules = modules; this.loading = false; },
      error: e => { this.loadError = apiErrorMessage(e, "Couldn't load roles."); this.loading = false; },
    });
  }

  toggleExpand(roleId: number): void {
    if (this.expanded === roleId) { this.expanded = null; return; }
    this.expanded = roleId;
    if (!this.permsFor[roleId]) this.loadPerms(roleId);
  }

  loadPerms(roleId: number): void {
    this.permsLoading = true;
    this.http.get<ApiResponse<ModulePermission[]>>(`/api/roles/permissions/${roleId}`)
      .pipe(map(r => r.data ?? []))
      .subscribe({
        next: perms => {
          // Merge with all modules so every module has an entry
          const permMap = new Map(perms.map(p => [p.name, p.privilege]));
          this.permsFor[roleId] = this.modules.map(m => ({
            name: m.name,
            privilege: (permMap.get(m.name) ?? 'NO_ACCESS') as 'READ' | 'WRITE' | 'NO_ACCESS',
          }));
          this.permsLoading = false;
        },
        error: () => { this.permsLoading = false; },
      });
  }

  savePerms(role: RoleDetail): void {
    const perms = this.permsFor[role.id];
    if (!perms) return;
    this.savingPerms = role.id;
    const modules = perms
      .filter(p => p.privilege !== 'NO_ACCESS')
      .map(p => ({ moduleId: this.modules.find(m => m.name === p.name)?.id ?? 0, privilege: p.privilege }))
      .filter(m => m.moduleId > 0);

    this.http.put<ApiResponse<void>>(`/api/roles/update/${role.id}`, { modules })
      .subscribe({
        next: () => {
          this.savingPerms = null;
          this.notice = `Permissions for ${role.roleName} saved.`;
          const idx = this.roles.findIndex(r => r.id === role.id);
          if (idx >= 0) this.roles[idx] = { ...this.roles[idx], moduleCount: modules.length };
        },
        error: e => { this.savingPerms = null; this.actionError = apiErrorMessage(e, "Couldn't save permissions."); },
      });
  }

  loadUsers(roleId: number): void {
    if (this.usersFor[roleId]) { this.clearUsers(roleId); return; }
    this.http.get<ApiResponse<RoleUser[]>>(`/api/roles/${roleId}/users`)
      .pipe(map(r => r.data ?? []))
      .subscribe({ next: users => { this.usersFor[roleId] = users; }, error: () => {} });
  }

  clearUsers(roleId: number): void { delete this.usersFor[roleId]; }

  openCreate(): void { this.showCreate = !this.showCreate; this.newName = ''; this.newDesc = ''; }

  createRole(): void {
    if (!this.newName.trim()) return;
    this.creating = true;
    this.http.post<ApiResponse<RoleDetail>>('/api/roles', { roleName: this.newName.trim(), description: this.newDesc.trim() })
      .pipe(map(r => r.data!))
      .subscribe({
        next: role => {
          this.creating = false;
          this.showCreate = false;
          this.roles.push(role);
          this.notice = `Role "${role.roleName}" created.`;
        },
        error: e => { this.creating = false; this.actionError = apiErrorMessage(e, "Couldn't create role."); },
      });
  }

  deleteRole(role: RoleDetail): void {
    if (!confirm(`Delete role "${role.roleName}"? This cannot be undone.`)) return;
    this.busyId = role.id;
    this.http.delete<ApiResponse<void>>(`/api/roles/${role.id}`)
      .subscribe({
        next: () => {
          this.busyId = null;
          this.roles = this.roles.filter(r => r.id !== role.id);
          this.notice = `Role "${role.roleName}" deleted.`;
        },
        error: e => { this.busyId = null; this.actionError = apiErrorMessage(e, "Couldn't delete role."); },
      });
  }

  initials(name: string): string {
    return (name || '?').split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();
  }
}
