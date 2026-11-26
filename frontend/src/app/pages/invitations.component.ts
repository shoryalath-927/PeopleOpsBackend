import { Component, OnInit } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { apiErrorMessage } from '../core/api-error';
import { EmployeeDto, LeaveApiService } from '../core/leave-api.service';
import { InvitationDto, InvitationStatus, PeopleApiService, REPORTS_TO, RoleOption } from '../core/people-api.service';

interface ManagerOption { id: number; name: string; roleName: string; department: string | null; }

/** /people/invitations (HR_ADMIN, MANAGER) — send invites, track and revoke them. */
@Component({
  selector: 'app-invitations',
  template: `
  <div class="page">
    <div class="page-head">
      <div><h2>Invitations</h2><p>Invite people to your workspace — they get an email link to set up their account (valid 72 hours)</p></div>
      <button class="btn btn-primary" (click)="showForm = !showForm"><app-icon name="users" [size]="16"></app-icon>Invite someone</button>
    </div>

    <div class="banner ok" *ngIf="notice"><app-icon name="checkCircle" [size]="16"></app-icon>{{ notice }}<button class="banner-x" (click)="notice = ''"><app-icon name="x" [size]="14"></app-icon></button></div>

    <!-- Invite form -->
    <form class="card form-card" *ngIf="showForm" (ngSubmit)="send()">
      <label>Work email<input type="email" name="email" [(ngModel)]="form.email" placeholder="name@company.com" required /></label>
      <label>Role
        <select name="role" [(ngModel)]="form.roleId" (ngModelChange)="onRoleChange()" required>
          <option [ngValue]="null" disabled>Select a role</option>
          <option *ngFor="let r of roles" [ngValue]="r.roleId">{{ pretty(r.roleName) }}</option>
        </select>
      </label>
      <label>Department<input name="dept" [(ngModel)]="form.department" placeholder="e.g. Engineering" list="dept-list" /></label>
      <datalist id="dept-list"><option *ngFor="let d of departments" [value]="d"></option></datalist>

      <label class="wide">Reports to
        <select name="manager" [(ngModel)]="form.managerId" [disabled]="isTopRole">
          <option [ngValue]="null">{{ isTopRole ? 'No one — top of the hierarchy' : 'No manager yet' }}</option>
          <option *ngFor="let m of managerOptions" [ngValue]="m.id">{{ m.name }} · {{ pretty(m.roleName) }}{{ m.department ? ' · ' + m.department : '' }}</option>
        </select>
      </label>
      <div class="form-hint wide" *ngIf="selectedRole">
        <app-icon name="users" [size]="14"></app-icon>
        <ng-container *ngIf="isTopRole">A CEO sits at the top of the org chart, with no manager.</ng-container>
        <ng-container *ngIf="!isTopRole">
          {{ pretty(selectedRole.roleName) }} usually reports to {{ expectedManagers }}.
          <a class="link" *ngIf="!showAllManagers && suggestedCount < allManagers.length" (click)="showAllManagers = true">Show everyone</a>
          <span class="muted" *ngIf="!suggestedCount && !showAllManagers"> No one with that role yet.</span>
        </ng-container>
      </div>

      <div class="form-actions">
        <span class="error" *ngIf="formError"><app-icon name="alert" [size]="14"></app-icon>{{ formError }}</span>
        <button type="button" class="btn" (click)="showForm = false">Cancel</button>
        <button type="submit" class="btn btn-primary" [disabled]="sending">
          <span class="spinner" *ngIf="sending"></span>{{ sending ? 'Sending…' : 'Send invitation' }}
        </button>
      </div>
    </form>

    <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading invitations…</div>
    <div class="card state error-state" *ngIf="loadError"><app-icon name="alert" [size]="18"></app-icon>{{ loadError }}<button class="btn" (click)="load()">Retry</button></div>

    <ng-container *ngIf="!loading && !loadError">
      <div class="stat-grid">
        <div class="card stat"><div class="eyebrow">Pending</div><div class="stat-value">{{ count('PENDING') }}</div></div>
        <div class="card stat"><div class="eyebrow">Accepted</div><div class="stat-value">{{ count('ACCEPTED') }}</div></div>
        <div class="card stat"><div class="eyebrow">Expired / revoked</div><div class="stat-value">{{ count('EXPIRED') }}</div></div>
      </div>

      <div class="card">
        <div class="section-head">
          <div class="card-title">Sent invitations</div>
          <div class="auth-tabs small">
            <a *ngFor="let s of tabs" [class.active]="status === s" (click)="status = s">{{ s === 'ALL' ? 'All' : (s | titlecase) }}</a>
          </div>
        </div>
        <div class="empty-row" *ngIf="!shown.length">{{ invitations.length ? 'No invitations match.' : 'No invitations sent yet.' }}</div>
        <table class="table" *ngIf="shown.length">
          <thead><tr><th>Email</th><th>Role</th><th>Status</th><th>Expires</th><th>Invite link</th><th></th></tr></thead>
          <tbody>
            <tr *ngFor="let i of shown">
              <td><b>{{ i.email }}</b></td>
              <td>{{ pretty(i.roleName) }}</td>
              <td><span class="tag" [ngClass]="tagClass(effective(i))">{{ effective(i) | titlecase }}</span></td>
              <td class="muted">{{ i.expiresAt | date:'d MMM, h:mm a' }}</td>
              <td>
                <ng-container *ngIf="effective(i) === 'PENDING' && i.inviteLink">
                  <div class="invite-link-cell">
                    <span class="invite-link-text">{{ i.inviteLink }}</span>
                    <button class="btn btn-sm" (click)="copyLink(i.inviteLink!)" title="Copy invite link">
                      <app-icon name="checkCircle" [size]="13" *ngIf="copiedId === i.id"></app-icon>
                      <app-icon name="file" [size]="13" *ngIf="copiedId !== i.id"></app-icon>
                      {{ copiedId === i.id ? 'Copied!' : 'Copy' }}
                    </button>
                  </div>
                </ng-container>
                <span class="muted" *ngIf="effective(i) !== 'PENDING'">—</span>
              </td>
              <td class="row-actions">
                <button class="btn btn-sm" *ngIf="auth.hasRole('HR_ADMIN') && effective(i) === 'PENDING'"
                  [disabled]="busyId === i.id" (click)="revoke(i)">{{ busyId === i.id ? '...' : 'Revoke' }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </ng-container>
  </div>`,
})
export class InvitationsComponent implements OnInit {
  loading = true;
  loadError = '';
  notice = '';
  showForm = false;
  sending = false;
  formError = '';
  busyId: number | null = null;
  status: InvitationStatus | 'ALL' = 'ALL';
  tabs: (InvitationStatus | 'ALL')[] = ['ALL', 'PENDING', 'ACCEPTED', 'EXPIRED'];
  showAllManagers = false;

  invitations: InvitationDto[] = [];
  roles: RoleOption[] = [];
  allManagers: ManagerOption[] = [];
  form = { email: '', roleId: null as number | null, managerId: null as number | null, department: '' };
  copiedId: number | null = null;

  constructor(public auth: AuthService, private people: PeopleApiService, private leaveApi: LeaveApiService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.loadError = '';
    const isHr = this.auth.hasRole('HR_ADMIN');
    forkJoin({
      invitations: this.people.invitations(),
      roles: this.people.roles(),
      // HR can list everyone; a manager can pick themselves or someone in their team.
      employees: isHr ? this.leaveApi.employees() : this.people.myTeam(),
    }).subscribe({
      next: d => {
        this.invitations = d.invitations;
        this.roles = d.roles;
        const list: ManagerOption[] = d.employees.filter(e => e.active).map(e => ({ id: e.id, name: e.name, roleName: e.roleName, department: e.department }));
        const me = this.auth.session;
        if (!isHr && me?.employeeId && !list.some(m => m.id === me.employeeId)) {
          list.unshift({ id: me.employeeId, name: `${me.name} (you)`, roleName: me.role, department: null });
        }
        this.allManagers = list;
        this.loading = false;
      },
      error: e => { this.loadError = apiErrorMessage(e, 'Couldn’t load invitations.'); this.loading = false; },
    });
  }

  // ---------- derived ----------

  /** Server only flips PENDING → EXPIRED when the link is opened, so check the date too. */
  effective(i: InvitationDto): InvitationStatus {
    return i.status === 'PENDING' && new Date(i.expiresAt) < new Date() ? 'EXPIRED' : i.status;
  }

  get shown(): InvitationDto[] {
    return this.status === 'ALL' ? this.invitations : this.invitations.filter(i => this.effective(i) === this.status);
  }

  count(s: InvitationStatus): number { return this.invitations.filter(i => this.effective(i) === s).length; }

  get selectedRole(): RoleOption | undefined { return this.roles.find(r => r.roleId === this.form.roleId); }
  get isTopRole(): boolean { return this.selectedRole?.roleName === 'CEO'; }
  get expectedManagers(): string { return (REPORTS_TO[this.selectedRole?.roleName ?? ''] ?? []).map(r => this.pretty(r)).join(' or ') || 'anyone'; }

  private get suggested(): ManagerOption[] {
    const expected = REPORTS_TO[this.selectedRole?.roleName ?? ''];
    return expected?.length ? this.allManagers.filter(m => expected.includes(m.roleName)) : this.allManagers;
  }

  get suggestedCount(): number { return this.suggested.length; }
  get managerOptions(): ManagerOption[] { return this.showAllManagers || !this.selectedRole ? this.allManagers : this.suggested; }

  get departments(): string[] {
    return [...new Set(this.allManagers.map(m => m.department).filter((d): d is string => !!d))].sort();
  }

  pretty(role: string): string {
    const r = (role || '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    return r.replace(/^Hr /, 'HR ').replace(/^(Ceo|Vp)$/, m => m.toUpperCase());
  }

  tagClass(s: InvitationStatus): string { return s === 'ACCEPTED' ? 'Approved' : s === 'PENDING' ? 'Pending' : 'Rejected'; }

  // ---------- actions ----------

  onRoleChange(): void {
    this.showAllManagers = false;
    if (this.isTopRole) { this.form.managerId = null; return; }
    // Keep the current pick if it still fits; otherwise pre-select the only / first suggestion.
    if (!this.managerOptions.some(m => m.id === this.form.managerId)) {
      this.form.managerId = this.managerOptions.length === 1 ? this.managerOptions[0].id : null;
    }
  }

  send(): void {
    const email = this.form.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { this.formError = 'Enter a valid email address.'; return; }
    if (!this.form.roleId) { this.formError = 'Pick a role.'; return; }
    if (this.invitations.some(i => i.email === email && this.effective(i) === 'PENDING')) {
      this.formError = 'There’s already a pending invitation for this email.'; return;
    }
    this.formError = '';
    this.sending = true;
    this.people.sendInvitation({
      email,
      roleId: this.form.roleId,
      managerId: this.isTopRole ? null : this.form.managerId,
      department: this.form.department.trim() || null,
    }).subscribe({
      next: inv => {
        this.sending = false;
        this.invitations = [inv, ...this.invitations];
        this.notice = `Invitation sent to ${inv.email} as ${this.pretty(inv.roleName)}. ${inv.inviteLink ? 'Copy the link below if email is not delivered.' : ''}`;
        this.form = { email: '', roleId: this.form.roleId, managerId: this.form.managerId, department: this.form.department };
      },
      // Backend maps duplicates (ResponseStatusException 409) to a generic 500 today.
      error: e => {
        this.sending = false;
        this.formError = e.status === 500
          ? 'Couldn’t send — this email may already be registered or have a pending invite.'
          : apiErrorMessage(e, 'Couldn’t send the invitation.');
      },
    });
  }

  copyLink(link: string): void {
    navigator.clipboard.writeText(link).then(() => {
      // Visual feedback showing which row was copied - use the shown list to find the id
      const inv = this.invitations.find(i => i.inviteLink === link);
      if (inv) {
        this.copiedId = inv.id;
        setTimeout(() => { this.copiedId = null; }, 2000);
      }
    }).catch(() => {
      prompt('Copy this invite link:', link);
    });
  }

  revoke(i: InvitationDto): void {
    if (!confirm(`Revoke the invitation for ${i.email}? Their link will stop working.`)) return;
    this.busyId = i.id;
    this.people.revokeInvitation(i.id).subscribe({
      next: () => {
        this.busyId = null;
        this.invitations = this.invitations.map(x => (x.id === i.id ? { ...x, status: 'EXPIRED' } : x));
        this.notice = `Invitation for ${i.email} revoked.`;
      },
      error: e => { this.busyId = null; alert(apiErrorMessage(e, 'Couldn’t revoke the invitation.')); },
    });
  }
}
