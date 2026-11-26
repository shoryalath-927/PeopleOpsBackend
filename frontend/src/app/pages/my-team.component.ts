import { Component, OnInit } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { apiErrorMessage } from '../core/api-error';
import { EmployeeDto } from '../core/leave-api.service';
import { PeopleApiService, RoleOption } from '../core/people-api.service';
import { prettyRole } from './org-chart.component';

@Component({
  selector: 'app-my-team',
  template: `
  <div class="page">
    <div class="page-head">
      <div><h2>My Team</h2><p>People who report directly to you</p></div>
      <button class="btn btn-primary" *ngIf="auth.canApprove" (click)="showInvite = !showInvite">
        <app-icon name="users" [size]="16"></app-icon>{{ showInvite ? 'Cancel invite' : 'Invite to team' }}
      </button>
    </div>

    <!-- Inline invite form -->
    <form class="card form-card" *ngIf="showInvite" (ngSubmit)="sendInvite()">
      <div class="card-title" style="grid-column:1/-1;margin-bottom:4px">Invite someone to your team</div>
      <label>Work email<input type="email" name="email" [(ngModel)]="inv.email" required placeholder="name@company.com" /></label>
      <label>Role
        <select name="role" [(ngModel)]="inv.roleId" required>
          <option [ngValue]="null" disabled>Select a role</option>
          <option *ngFor="let r of roles" [ngValue]="r.roleId">{{ pretty(r.roleName) }}</option>
        </select>
      </label>
      <label>Department<input name="dept" [(ngModel)]="inv.department" placeholder="e.g. Engineering" /></label>
      <div class="form-actions">
        <span class="error" *ngIf="invError"><app-icon name="alert" [size]="14"></app-icon>{{ invError }}</span>
        <button type="button" class="btn" (click)="showInvite = false">Cancel</button>
        <button type="submit" class="btn btn-primary" [disabled]="sending">
          <span class="spinner" *ngIf="sending"></span>{{ sending ? 'Sending…' : 'Send invite' }}
        </button>
      </div>
    </form>

    <!-- Invite success banner with copy link -->
    <div class="banner ok" *ngIf="inviteLink">
      <app-icon name="checkCircle" [size]="16"></app-icon>
      Invitation sent! Share this link if the email isn't delivered:
      <code class="inv-link">{{ inviteLink }}</code>
      <button class="btn btn-sm" (click)="copyInviteLink()" style="margin-left:8px">{{ copied ? 'Copied!' : 'Copy' }}</button>
      <button class="banner-x" (click)="inviteLink = ''"><app-icon name="x" [size]="14"></app-icon></button>
    </div>

    <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading your team…</div>
    <div class="card state error-state" *ngIf="loadError"><app-icon name="alert" [size]="18"></app-icon>{{ loadError }}<button class="btn" (click)="load()">Retry</button></div>
    <div class="card state" *ngIf="!loading && !loadError && !team.length">
      <app-icon name="users" [size]="18"></app-icon>No one reports to you yet.
    </div>

    <ng-container *ngIf="!loading && !loadError && team.length">
      <div class="stat-grid">
        <div class="card stat"><div class="eyebrow">Direct reports</div><div class="stat-value">{{ team.length }}</div></div>
        <div class="card stat"><div class="eyebrow">On probation</div><div class="stat-value">{{ onProbation }}</div></div>
        <div class="card stat"><div class="eyebrow">Departments</div><div class="stat-value">{{ departments }}</div></div>
      </div>

      <div class="people-grid">
        <div class="card person" *ngFor="let e of team" [class.inactive]="!e.active">
          <span class="avatar" [attr.data-role]="e.roleName">{{ initials(e.name) }}</span>
          <div class="grow">
            <div class="approval-name">{{ e.name }}</div>
            <div class="approval-sub">{{ pretty(e.roleName) }}{{ e.department ? ' · ' + e.department : '' }}</div>
            <div class="approval-meta"><a [href]="'mailto:' + e.email">{{ e.email }}</a> · {{ e.empCode }}</div>
          </div>
          <span class="tag Pending" *ngIf="e.onProbation">Probation</span>
          <span class="tag Rejected" *ngIf="!e.active">Inactive</span>
        </div>
      </div>
    </ng-container>
  </div>`,
  styles: [`.inv-link { font-size: 11px; word-break: break-all; font-family: monospace; margin-left: 8px; color: var(--text-1); }`],
})
export class MyTeamComponent implements OnInit {
  team: EmployeeDto[] = [];
  roles: RoleOption[] = [];
  loading = true;
  loadError = '';
  pretty = prettyRole;

  showInvite = false;
  sending = false;
  invError = '';
  inviteLink = '';
  copied = false;
  inv = { email: '', roleId: null as number | null, department: '' };

  constructor(public auth: AuthService, private people: PeopleApiService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true; this.loadError = '';
    this.people.myTeam().subscribe({
      next: t => { this.team = t.slice().sort((a, b) => a.name.localeCompare(b.name)); this.loading = false; },
      error: e => { this.loadError = apiErrorMessage(e, "Couldn't load your team."); this.loading = false; },
    });
    this.people.roles().subscribe({ next: r => { this.roles = r; }, error: () => {} });
  }

  sendInvite(): void {
    if (!this.inv.email || !this.inv.roleId) { this.invError = 'Email and role are required.'; return; }
    this.invError = ''; this.sending = true;
    this.people.sendInvitation({
      email: this.inv.email.trim().toLowerCase(),
      roleId: this.inv.roleId,
      managerId: this.auth.session?.employeeId ?? null,
      department: this.inv.department.trim() || null,
    }).subscribe({
      next: inv => {
        this.sending = false;
        this.showInvite = false;
        this.inviteLink = inv.inviteLink ?? '';
        this.inv = { email: '', roleId: this.inv.roleId, department: this.inv.department };
      },
      error: e => { this.sending = false; this.invError = apiErrorMessage(e, "Couldn't send."); },
    });
  }

  copyInviteLink(): void {
    navigator.clipboard.writeText(this.inviteLink).then(() => {
      this.copied = true;
      setTimeout(() => { this.copied = false; }, 2000);
    }).catch(() => { prompt('Copy this link:', this.inviteLink); });
  }

  get onProbation(): number { return this.team.filter(e => e.onProbation).length; }
  get departments(): number { return new Set(this.team.map(e => e.department).filter(Boolean)).size; }
  initials(n: string): string { return n.split(/\s+/).filter(Boolean).map(p => p[0]).join('').slice(0, 2).toUpperCase(); }
}
