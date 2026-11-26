import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService, ApiResponse } from '../core/auth.service';
import { apiErrorMessage } from '../core/api-error';

export interface RoleDetail {
  id: number; roleName: string; description: string | null;
  moduleCount: number; userCount: number; createdAt: string; editable: boolean;
}
export interface ModulePermission { name: string; privilege: 'READ' | 'WRITE' | 'NO_ACCESS'; }
export interface ModuleOption { id: number; name: string; }
export interface RoleUser { userId: number; userName: string; userRole: string; }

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

    <!-- Role list table -->
    <div class="card" *ngIf="!loading && !loadError">
      <table class="table">
        <thead>
          <tr><th>Role</th><th>Description</th><th>Modules</th><th>Users</th><th>Actions</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let r of roles" [class.row-selected]="drawerRole?.id === r.id"
              style="cursor:pointer" (click)="openDrawer(r)">
            <td>
              <div class="role-name-cell">
                <strong>{{ r.roleName }}</strong>
                <span class="tag" style="font-size:10px" *ngIf="!r.editable">System</span>
              </div>
            </td>
            <td class="muted">{{ r.description || '—' }}</td>
            <td class="muted">{{ r.moduleCount }}</td>
            <td class="muted">{{ r.userCount }}</td>
            <td class="row-actions" (click)="$event.stopPropagation()">
              <button class="btn btn-sm" [disabled]="!r.editable || busyId === r.id" (click)="deleteRole(r)"
                [title]="r.editable ? 'Delete' : 'System roles cannot be deleted'">
                Delete
              </button>
            </td>
          </tr>
          <tr *ngIf="!roles.length"><td colspan="5" class="empty-row">No roles found.</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <!-- Drawer overlay -->
  <div class="drawer-overlay" *ngIf="drawerRole" (click)="closeDrawer()"></div>

  <!-- Role detail drawer -->
  <div class="role-drawer" [class.open]="drawerRole">
    <ng-container *ngIf="drawerRole as r">

      <!-- Header -->
      <div class="dr-header">
        <div class="role-icon"><app-icon name="shield" [size]="22"></app-icon></div>
        <div class="dr-header-info">
          <div class="dr-name">{{ r.roleName }}</div>
          <div class="dr-sub">{{ r.description || 'No description' }}</div>
          <div style="display:flex;gap:10px;margin-top:6px;font-size:12px;color:var(--text-3)">
            <span>{{ r.moduleCount }} module{{ r.moduleCount !== 1 ? 's' : '' }}</span>
            <span>·</span>
            <span>{{ r.userCount }} user{{ r.userCount !== 1 ? 's' : '' }}</span>
          </div>
        </div>
        <button class="icon-btn dr-close" (click)="closeDrawer()"><app-icon name="x" [size]="18"></app-icon></button>
      </div>

      <!-- Drawer tabs -->
      <div class="dr-tabs">
        <button [class.active]="drawerTab === 'perms'" (click)="drawerTab = 'perms'">Permissions</button>
        <button [class.active]="drawerTab === 'users'" (click)="drawerTab = 'users'; loadUsers(r.id)">Users</button>
      </div>

      <!-- Permissions tab -->
      <div class="dr-body" *ngIf="drawerTab === 'perms'">
        <div class="card state" *ngIf="permsLoading"><span class="spinner dark"></span>Loading…</div>

        <ng-container *ngIf="!permsLoading && permsFor[r.id] as perms">
          <div class="perm-row" *ngFor="let p of perms">
            <div class="perm-module">{{ p.name }}</div>
            <div class="perm-toggle-group">
              <button class="perm-btn" [class.active]="p.privilege === 'NO_ACCESS'" [disabled]="!r.editable"
                (click)="setPrivilege(p, 'NO_ACCESS')">None</button>
              <button class="perm-btn" [class.active]="p.privilege === 'READ'" [disabled]="!r.editable"
                (click)="setPrivilege(p, 'READ')">Read</button>
              <button class="perm-btn perm-btn-write" [class.active]="p.privilege === 'WRITE'" [disabled]="!r.editable"
                (click)="setPrivilege(p, 'WRITE')">Write</button>
            </div>
          </div>
          <div class="dr-footer" *ngIf="r.editable">
            <button class="btn btn-primary" [disabled]="savingPerms === r.id" (click)="savePerms(r)">
              <span class="spinner" *ngIf="savingPerms === r.id"></span>
              {{ savingPerms === r.id ? 'Saving…' : 'Save permissions' }}
            </button>
            <span class="muted" style="font-size:12px">Changes apply to all users with this role</span>
          </div>
          <div class="dr-footer" *ngIf="!r.editable">
            <div class="muted" style="font-size:12px">System roles have fixed permissions and cannot be edited.</div>
          </div>
        </ng-container>
      </div>

      <!-- Users tab -->
      <div class="dr-body" *ngIf="drawerTab === 'users'">
        <div class="card state" *ngIf="usersLoading"><span class="spinner dark"></span>Loading users…</div>
        <ng-container *ngIf="!usersLoading && usersFor[r.id] as users">
          <div class="user-row" *ngFor="let u of users">
            <span class="avatar sm">{{ initials(u.userName) }}</span>
            <div class="grow">
              <div class="h-name">{{ u.userName }}</div>
            </div>
            <span class="tag role-tag">{{ u.userRole }}</span>
          </div>
          <div class="empty-row" *ngIf="!users.length" style="padding:16px 0;text-align:center">No users with this role.</div>
        </ng-container>
      </div>

    </ng-container>
  </div>`,
  styles: [`
    .role-name-cell { display:flex;align-items:center;gap:8px; }
    .row-selected td { background:var(--primary-soft,#eff6ff)!important; }

    /* Drawer */
    .drawer-overlay { position:fixed;inset:0;background:rgba(0,0,0,.18);z-index:200; }
    .role-drawer {
      position:fixed;top:0;right:0;bottom:0;width:460px;max-width:100vw;
      background:var(--bg,#fff);z-index:201;overflow:hidden;
      display:flex;flex-direction:column;
      transform:translateX(100%);transition:transform .25s ease;
      box-shadow:-4px 0 32px rgba(0,0,0,.12);
    }
    .role-drawer.open { transform:translateX(0); }

    .dr-header { display:flex;align-items:flex-start;gap:14px;padding:24px 20px 20px;border-bottom:1px solid var(--border);flex-shrink:0; }
    .role-icon { width:44px;height:44px;background:var(--primary-soft,#eff6ff);border-radius:10px;display:flex;align-items:center;justify-content:center;color:var(--primary,#2563eb);flex-shrink:0; }
    .dr-header-info { flex:1;min-width:0; }
    .dr-name { font-size:16px;font-weight:700;color:var(--text-1); }
    .dr-sub { font-size:12px;color:var(--text-3);margin-top:2px; }
    .dr-close { margin-left:auto;flex-shrink:0; }

    .dr-tabs { display:flex;border-bottom:1px solid var(--border);flex-shrink:0; }
    .dr-tabs button { flex:1;padding:12px;background:none;border:none;font-size:13px;font-weight:500;cursor:pointer;color:var(--text-3);border-bottom:2px solid transparent;margin-bottom:-1px; }
    .dr-tabs button.active { color:var(--primary,#2563eb);border-bottom-color:var(--primary,#2563eb); }

    .dr-body { flex:1;overflow-y:auto;padding:0; }
    .dr-footer { padding:16px 20px;border-top:1px solid var(--border);display:flex;align-items:center;gap:12px; }

    /* Permissions */
    .perm-row { display:flex;align-items:center;justify-content:space-between;padding:12px 20px;border-bottom:1px solid var(--border); }
    .perm-row:last-of-type { border-bottom:none; }
    .perm-module { font-size:13px;font-weight:500;color:var(--text-1); }
    .perm-toggle-group { display:flex;border:1px solid var(--border);border-radius:7px;overflow:hidden; }
    .perm-btn { padding:5px 12px;border:none;background:var(--bg-2,#f9fafb);font-size:12px;cursor:pointer;color:var(--text-2);border-right:1px solid var(--border); }
    .perm-btn:last-child { border-right:none; }
    .perm-btn.active { background:var(--text-1,#111);color:#fff; }
    .perm-btn-write.active { background:var(--primary,#2563eb);color:#fff; }
    .perm-btn:disabled { opacity:.4;cursor:not-allowed; }

    /* Users */
    .user-row { display:flex;align-items:center;gap:12px;padding:12px 20px;border-bottom:1px solid var(--border); }
    .user-row:last-child { border-bottom:none; }
    .role-tag { font-size:11px; }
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

  drawerRole: RoleDetail | null = null;
  drawerTab: 'perms' | 'users' = 'perms';

  permsFor: Record<number, ModulePermission[]> = {};
  permsLoading = false;
  savingPerms: number | null = null;

  usersFor: Record<number, RoleUser[]> = {};
  usersLoading = false;
  busyId: number | null = null;

  constructor(private http: HttpClient, public auth: AuthService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true; this.loadError = '';
    forkJoin({
      // API returns: { roleId, roleName, description, permissions, users, createdAt, isEditable }
      roles: this.http.get<ApiResponse<any[]>>('/api/roles/list', { params: { page: 0, size: 50 } })
        .pipe(map(r => (r.data ?? []).map(d => ({
          id:          d.roleId,
          roleName:    d.roleName,
          description: d.description ?? null,
          moduleCount: d.permissions ?? 0,
          userCount:   d.users ?? 0,
          createdAt:   d.createdAt,
          editable:    d.isEditable ?? d.editable ?? true,
        } as RoleDetail)))),
      // GET /api/roles/modules returns: [{ id, name }]
      modules: this.http.get<ApiResponse<ModuleOption[]>>('/api/roles/modules').pipe(map(r => r.data ?? [])),
    }).subscribe({
      next: ({ roles, modules }) => { this.roles = roles; this.modules = modules; this.loading = false; },
      error: e => { this.loadError = apiErrorMessage(e, "Couldn't load roles."); this.loading = false; },
    });
  }

  openDrawer(role: RoleDetail): void {
    this.drawerRole = role;
    this.drawerTab = 'perms';
    if (!this.permsFor[role.id]) this.loadPerms(role.id);
  }

  closeDrawer(): void { this.drawerRole = null; }

  loadPerms(roleId: number): void {
    this.permsLoading = true;
    // API returns: [{ modulename, Privilege (capital P), createdAt, updatedAt }]
    this.http.get<ApiResponse<any[]>>(`/api/roles/permissions/${roleId}`)
      .pipe(map(r => r.data ?? []))
      .subscribe({
        next: rawPerms => {
          // Build a map: moduleName → privilege
          // API field is 'privilege' (lowercase, forced by @JsonProperty on the DTO)
          const permMap = new Map<string, 'READ' | 'WRITE'>(
            rawPerms.map((p: any) => [p.modulename as string, (p.privilege ?? p['Privilege']) as 'READ' | 'WRITE'])
          );
          // Merge with ALL modules so every module has an entry (defaulting to NO_ACCESS)
          this.permsFor[roleId] = this.modules.map(m => ({
            name:      m.name,
            privilege: permMap.get(m.name) ?? 'NO_ACCESS',
          } as ModulePermission));
          this.permsLoading = false;
        },
        error: () => { this.permsLoading = false; },
      });
  }

  setPrivilege(p: ModulePermission, priv: 'READ' | 'WRITE' | 'NO_ACCESS'): void {
    p.privilege = priv;
  }

  savePerms(role: RoleDetail): void {
    const perms = this.permsFor[role.id];
    if (!perms) return;
    this.savingPerms = role.id;
    const modules = perms
      .filter(p => p.privilege !== 'NO_ACCESS')
      .map(p => ({ moduleId: this.modules.find(m => m.name === p.name)?.id ?? 0, privilege: p.privilege }))
      .filter(m => m.moduleId > 0);

    this.http.put<ApiResponse<void>>(`/api/roles/update/${role.id}`, { modules }).subscribe({
      next: () => {
        this.savingPerms = null;
        this.notice = `Permissions for ${role.roleName} saved.`;
        const idx = this.roles.findIndex(r => r.id === role.id);
        if (idx >= 0) this.roles[idx] = { ...this.roles[idx], moduleCount: modules.length };
        if (this.drawerRole?.id === role.id) this.drawerRole = { ...this.drawerRole, moduleCount: modules.length };
      },
      error: e => { this.savingPerms = null; this.actionError = apiErrorMessage(e, "Couldn't save permissions."); },
    });
  }

  loadUsers(roleId: number): void {
    if (this.usersFor[roleId]) return;
    this.usersLoading = true;
    this.http.get<ApiResponse<RoleUser[]>>(`/api/roles/${roleId}/users`)
      .pipe(map(r => r.data ?? []))
      .subscribe({
        next: users => { this.usersFor[roleId] = users; this.usersLoading = false; },
        error: () => { this.usersLoading = false; },
      });
  }

  openCreate(): void { this.showCreate = !this.showCreate; this.newName = ''; this.newDesc = ''; }

  createRole(): void {
    if (!this.newName.trim()) return;
    this.creating = true;
    // POST returns RoleDto: { roleId, roleName, description, ... }
    this.http.post<ApiResponse<any>>('/api/roles', { roleName: this.newName.trim(), description: this.newDesc.trim() })
      .pipe(map(r => r.data!))
      .subscribe({
        next: d => {
          this.creating = false; this.showCreate = false;
          const role: RoleDetail = { id: d.roleId, roleName: d.roleName, description: d.description ?? null,
            moduleCount: 0, userCount: 0, createdAt: d.createdAt, editable: true };
          this.roles.push(role);
          this.notice = `Role "${role.roleName}" created.`;
        },
        error: e => { this.creating = false; this.actionError = apiErrorMessage(e, "Couldn't create role."); },
      });
  }

  deleteRole(role: RoleDetail): void {
    if (!confirm(`Delete role "${role.roleName}"? This cannot be undone.`)) return;
    this.busyId = role.id;
    this.http.delete<ApiResponse<void>>(`/api/roles/${role.id}`).subscribe({
      next: () => {
        this.busyId = null;
        this.roles = this.roles.filter(r => r.id !== role.id);
        if (this.drawerRole?.id === role.id) this.closeDrawer();
        this.notice = `Role "${role.roleName}" deleted.`;
      },
      error: e => { this.busyId = null; this.actionError = apiErrorMessage(e, "Couldn't delete role."); },
    });
  }

  initials(name: string): string {
    return (name || '?').split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();
  }
}
