import { Component, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { apiErrorMessage } from '../core/api-error';
import { NotificationService } from '../core/notification.service';
import {
  HolidayDto, LeaveApiService, LeaveBalanceDto, LeaveRequestDto, LeaveTypeDto,
} from '../core/leave-api.service';

interface BalanceView {
  type: LeaveTypeDto;
  allocated: number;
  carried: number;
  used: number;
  pending: number;
  available: number;
}

const today = () => new Date().toISOString().slice(0, 10);

@Component({
  selector: 'app-leave',
  template: `
  <div class="page">
    <div class="page-head">
      <div>
        <h2>My Leave</h2>
        <p *ngIf="!loading && !loadError">{{ totalAvailable }} days available in {{ year }}<ng-container *ngIf="pendingDays"> · {{ pendingDays }} awaiting approval</ng-container></p>
      </div>
      <button class="btn btn-primary" (click)="openForm()" [disabled]="!types.length"><app-icon name="plane" [size]="16"></app-icon>Apply leave</button>
    </div>

    <div class="banner ok" *ngIf="notice"><app-icon name="checkCircle" [size]="16"></app-icon>{{ notice }}<button class="banner-x" (click)="notice = ''"><app-icon name="x" [size]="14"></app-icon></button></div>

    <!-- Apply form -->
    <form class="card form-card" *ngIf="showForm" (ngSubmit)="apply()">
      <label>Leave type
        <select [(ngModel)]="form.leaveTypeId" name="type" required>
          <option *ngFor="let t of types" [ngValue]="t.id">{{ t.name }}{{ availableFor(t.id) !== null ? ' — ' + availableFor(t.id) + ' left' : '' }}</option>
        </select>
      </label>
      <label>From<input type="date" [(ngModel)]="form.startDate" name="from" required /></label>
      <label>To<input type="date" [(ngModel)]="form.endDate" name="to" [min]="form.startDate" required /></label>
      <label class="wide">Reason<input [(ngModel)]="form.reason" name="reason" maxlength="1000" placeholder="e.g. Family function" /></label>

      <div class="form-hint wide" *ngIf="estimate !== null">
        <app-icon name="calendar" [size]="14"></app-icon>
        About <b>{{ estimate }} working day{{ estimate === 1 ? '' : 's' }}</b> (Sundays and holidays excluded — final count is set by the server).
        <ng-container *ngIf="selectedType as t">
          Max {{ t.maxConsecutiveDays }} consecutive<ng-container *ngIf="t.requiresDocumentAfterDays"> · document needed after {{ t.requiresDocumentAfterDays }} days</ng-container>.
        </ng-container>
      </div>

      <div class="form-actions">
        <span class="error" *ngIf="formError"><app-icon name="alert" [size]="14"></app-icon>{{ formError }}</span>
        <button type="button" class="btn" (click)="showForm = false">Cancel</button>
        <button type="submit" class="btn btn-primary" [disabled]="submitting">
          <span class="spinner" *ngIf="submitting"></span>{{ submitting ? 'Submitting…' : 'Submit request' }}
        </button>
      </div>
    </form>

    <!-- States -->
    <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading your leave…</div>
    <div class="card state error-state" *ngIf="loadError">
      <app-icon name="alert" [size]="18"></app-icon>{{ loadError }}
      <button class="btn" (click)="load()">Retry</button>
    </div>

    <ng-container *ngIf="!loading && !loadError">
      <div class="card state" *ngIf="!types.length">
        <app-icon name="calendar" [size]="18"></app-icon>No leave types are set up for your organisation yet. Ask HR to add them.
      </div>
      <div class="card state" *ngIf="types.length && !balanceViews.length">
        <app-icon name="calendar" [size]="18"></app-icon>No leave balance has been allocated to you for {{ year }} yet. Ask HR to allocate it.
      </div>

      <!-- 1 · Personal balance -->
      <div class="section-head bare" *ngIf="balanceViews.length">
        <div><div class="eyebrow">My balance · {{ year }}</div><div class="card-title">{{ totalAvailable }} days left</div></div>
      </div>
      <div class="stat-grid" *ngIf="balanceViews.length">
        <div class="card stat" *ngFor="let b of balanceViews">
          <div class="eyebrow">{{ b.type.name }} · {{ b.type.annualQuota }}/yr</div>
          <div class="stat-value">{{ b.available }}<small> left</small></div>
          <div class="bar"><span [style.width.%]="pct(b)"></span></div>
          <div class="bal-note">
            {{ b.used }} used<ng-container *ngIf="b.pending"> · {{ b.pending }} pending</ng-container><ng-container *ngIf="b.carried"> · {{ b.carried }} carried in</ng-container>
            <ng-container *ngIf="b.type.carryForwardLimit"> · up to {{ b.type.carryForwardLimit }} carry forward</ng-container>
          </div>
        </div>
      </div>

      <!-- 2 · Policy defaults -->
      <div class="card" *ngIf="types.length">
        <div class="section-head">
          <div><div class="eyebrow">Leave policy</div><div class="card-title">Default entitlements</div></div>
          <a class="link" routerLink="/policies">View policy documents</a>
        </div>
        <table class="table">
          <thead><tr><th>Leave type</th><th>Per year</th><th>Max in a row</th><th>Carry forward</th><th>Eligibility</th><th>During probation</th><th>Document needed</th></tr></thead>
          <tbody>
            <tr *ngFor="let t of types">
              <td><b>{{ t.name }}</b> <span class="code-chip">{{ t.code }}</span></td>
              <td>{{ t.annualQuota }} days</td>
              <td>{{ t.maxConsecutiveDays }} days</td>
              <td>{{ t.carryForwardLimit ? 'Up to ' + t.carryForwardLimit + ' days' : 'No' }}</td>
              <td>
                <span *ngIf="t.applicableGender" class="tag" [ngClass]="t.applicableGender === 'FEMALE' ? 'Leave' : 'Pending'">
                  {{ t.applicableGender | titlecase }} only
                </span>
                <span *ngIf="!t.applicableGender" class="muted">All</span>
              </td>
              <td><span class="tag" [ngClass]="t.allowedInProbation ? 'Approved' : 'Rejected'">{{ t.allowedInProbation ? 'Allowed' : 'Not allowed' }}</span></td>
              <td class="muted">{{ t.requiresDocumentAfterDays ? 'After ' + t.requiresDocumentAfterDays + ' days' : '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 3 · Others -->
      <div class="card">
        <div class="section-head">
          <div><div class="eyebrow">My team</div><div class="card-title">Who's on leave</div></div>
          <span class="head-links">
            <a class="link" routerLink="/leaves/team" *ngIf="auth.canApprove && teamPending">{{ teamPending }} awaiting approval</a>
            <a class="link" routerLink="/leaves/on-leave-today" *ngIf="auth.canApprove">On leave today →</a>
          </span>
        </div>
        <div class="card state" *ngIf="teamLoading"><span class="spinner dark"></span></div>
        <ng-container *ngIf="!teamLoading">
          <div class="empty-row" *ngIf="!teamLeaves.length">Nobody on your team has leave coming up.</div>
          <div class="who-list" *ngIf="teamLeaves.length">
            <div class="who" *ngFor="let r of teamLeaves">
              <ng-container *ngIf="api.employeeName(r.employeeId) | async as name">
                <span class="avatar sm">{{ initials(name) }}</span>
                <div class="grow">
                  <div class="h-name">{{ name }}</div>
                  <div class="h-sub">{{ typeName(r.leaveTypeId) }} · {{ r.startDate | date:'d MMM' }}{{ r.endDate !== r.startDate ? ' – ' + (r.endDate | date:'d MMM') : '' }} · {{ r.days }} day{{ r.days === 1 ? '' : 's' }}</div>
                </div>
                <span class="tag" *ngIf="isOnLeaveToday(r)" [ngClass]="'Leave'">Today</span>
                <span class="tag" [ngClass]="r.status">{{ r.status | titlecase }}</span>
              </ng-container>
            </div>
          </div>
        </ng-container>
      </div>

      <div class="two-col">
        <div class="card">
          <div class="card-title">My requests</div>
          <div class="empty-row" *ngIf="!myRequests.length">No leave requests yet.</div>
          <table class="table" *ngIf="myRequests.length">
            <thead><tr><th>ID</th><th>Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th><th></th></tr></thead>
            <tbody>
              <tr *ngFor="let r of myRequests">
                <td class="mono">#{{ r.id }}</td>
                <td>{{ typeName(r.leaveTypeId) }}</td>
                <td>{{ r.startDate | date:'d MMM' }}{{ r.endDate !== r.startDate ? ' – ' + (r.endDate | date:'d MMM yy') : '' }}</td>
                <td>{{ r.days }}</td>
                <td class="muted">{{ r.reason || '—' }}</td>
                <td><span class="tag" [ngClass]="r.status">{{ r.status | titlecase }}</span></td>
                <td class="row-actions">
                  <button class="btn btn-sm" *ngIf="r.status === 'PENDING' || r.status === 'APPROVED'"
                    [disabled]="busyId === r.id" (click)="cancel(r)">{{ busyId === r.id ? '…' : 'Cancel' }}</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="card">
          <div class="eyebrow">Upcoming</div>
          <div class="rail-title">Holidays</div>
          <div class="empty-row" *ngIf="!upcomingHolidays.length">No upcoming holidays.</div>
          <div class="holiday" *ngFor="let h of upcomingHolidays">
            <span class="date-chip"><b>{{ h.date | date:'dd' }}</b>{{ h.date | date:'MMM' }}</span>
            <div><div class="h-name">{{ h.name }}</div><div class="h-sub">{{ h.date | date:'EEEE, d MMM y' }}</div></div>
          </div>
        </div>
      </div>
    </ng-container>
  </div>`,
})
export class LeaveComponent implements OnInit {
  year = new Date().getFullYear();
  loading = true;
  loadError = '';
  notice = '';

  types: LeaveTypeDto[] = [];
  balances: LeaveBalanceDto[] = [];
  holidays: HolidayDto[] = [];
  requests: LeaveRequestDto[] = [];
  balanceViews: BalanceView[] = [];

  teamLeaves: LeaveRequestDto[] = [];
  teamLoading = false;

  showForm = false;
  submitting = false;
  formError = '';
  busyId: number | null = null;
  form = { leaveTypeId: null as number | null, startDate: '', endDate: '', reason: '' };

  constructor(public api: LeaveApiService, public auth: AuthService, private notifs: NotificationService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.loadError = '';
    forkJoin({
      types: this.api.types(),
      balances: this.api.balances(),
      holidays: this.api.holidays(),
      requests: this.api.requests(),
    }).subscribe({
      next: d => {
        Object.assign(this, d);
        this.buildViews();
        this.loading = false;
      },
      error: e => { this.loadError = apiErrorMessage(e, "Couldn't load your leave."); this.loading = false; },
    });
    this.teamLoading = true;
    this.api.colleagues().subscribe({
      next: t => { this.teamLeaves = t.slice(0, 12); this.teamLoading = false; },
      error: () => { this.teamLeaves = []; this.teamLoading = false; },
    });
  }

  // ---------- derived ----------

  /** /api/leaves returns team/org requests for managers & HR — keep only mine here. */
  get myRequests(): LeaveRequestDto[] {
    const me = this.auth.session?.employeeId;
    return me ? this.requests.filter(r => r.employeeId === me) : this.requests;
  }

  get teamPending(): number {
    return this.teamLeaves.filter(r => r.status === 'PENDING').length;
  }

  isOnLeaveToday(r: LeaveRequestDto): boolean {
    const t = today();
    return r.status === 'APPROVED' && r.startDate <= t && r.endDate >= t;
  }

  initials(n: string): string {
    return n.replace(/#\d+/, '').split(/\s+/).filter(Boolean).map(p => p[0]).join('').slice(0, 2).toUpperCase() || '?';
  }

  get totalAvailable(): number { return this.balanceViews.reduce((s, b) => s + b.available, 0); }
  get pendingDays(): number { return this.balanceViews.reduce((s, b) => s + b.pending, 0); }

  get upcomingHolidays(): HolidayDto[] {
    const t = today();
    return this.holidays.filter(h => h.date >= t).slice(0, 6);
  }

  get selectedType(): LeaveTypeDto | undefined {
    return this.types.find(t => t.id === this.form.leaveTypeId);
  }

  /** Client-side estimate mirroring the server: Sundays and org holidays excluded. */
  get estimate(): number | null {
    const { startDate, endDate } = this.form;
    if (!startDate || !endDate || endDate < startDate) return null;
    const hol = new Set(this.holidays.map(h => h.date));
    let n = 0;
    for (let d = new Date(startDate + 'T00:00:00'); d <= new Date(endDate + 'T00:00:00'); d.setDate(d.getDate() + 1)) {
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (d.getDay() !== 0 && !hol.has(iso)) n++;
    }
    return n;
  }

  typeName(id: number): string { return this.types.find(t => t.id === id)?.name ?? `Type #${id}`; }

  pct(b: BalanceView): number {
    const total = b.allocated + b.carried;
    return total ? Math.min(100, ((b.used + b.pending) / total) * 100) : 0;
  }

  /** Cards come from /api/leaves/balances, joined to /api/leave-types by leaveTypeId. */
  private buildViews(): void {
    const mine = this.myRequests;
    this.balanceViews = this.balances.map(b => {
      const type = this.types.find(t => t.id === b.leaveTypeId) ?? {
        id: b.leaveTypeId, orgId: b.orgId, code: '—', name: `Type #${b.leaveTypeId}`, annualQuota: b.allocated,
        maxConsecutiveDays: 0, carryForwardLimit: 0, allowedInProbation: true, requiresDocumentAfterDays: null,
      };
      const pending = mine.filter(r => r.leaveTypeId === b.leaveTypeId && r.status === 'PENDING').reduce((s, r) => s + r.days, 0);
      return {
        type,
        allocated: b.allocated,
        carried: b.carriedForward,
        used: b.used,
        pending,
        available: b.allocated + b.carriedForward - b.used,
      };
    });
  }

  /** Remaining days for a leave type, or null when no balance is allocated. */
  availableFor(typeId: number): number | null {
    return this.balanceViews.find(b => b.type.id === typeId)?.available ?? null;
  }

  // ---------- actions ----------

  openForm(): void {
    this.showForm = !this.showForm;
    this.formError = '';
    if (this.showForm && !this.form.leaveTypeId) this.form.leaveTypeId = this.types[0]?.id ?? null;
  }

  apply(): void {
    const { leaveTypeId, startDate, endDate, reason } = this.form;
    if (!leaveTypeId) { this.formError = 'Pick a leave type.'; return; }
    if (!startDate || !endDate) { this.formError = 'Pick start and end dates.'; return; }
    if (endDate < startDate) { this.formError = 'End date must be on or after the start date.'; return; }
    if (this.estimate === 0) { this.formError = 'Those dates are all Sundays or holidays.'; return; }

    this.submitting = true;
    this.formError = '';
    this.api.apply({ leaveTypeId, startDate, endDate, reason: reason.trim() }).subscribe({
      next: r => {
        this.submitting = false;
        this.showForm = false;
        const msg = `Request #${r.id} submitted — ${r.days} day${r.days === 1 ? '' : 's'} of ${this.typeName(r.leaveTypeId)}, awaiting approval.`;
        this.notice = msg;
        this.notifs.showLocal('LEAVE_APPLIED', 'Leave request submitted', msg);
        this.form = { leaveTypeId: this.form.leaveTypeId, startDate: '', endDate: '', reason: '' };
        this.load();
      },
      // Policy guard rejections (422) carry a readable message, e.g. INSUFFICIENT_BALANCE / OVERLAP.
      error: e => { this.submitting = false; this.formError = apiErrorMessage(e, "Couldn't submit the request."); },
    });
  }

  cancel(r: LeaveRequestDto): void {
    if (!confirm(`Cancel request #${r.id} (${r.days} day${r.days === 1 ? '' : 's'})?`)) return;
    this.busyId = r.id;
    this.api.cancel(r.id).subscribe({
      next: () => { this.busyId = null; this.notice = `Request #${r.id} cancelled.`; this.load(); },
      error: e => { this.busyId = null; this.notice = ''; alert(apiErrorMessage(e, "Couldn't cancel the request.")); },
    });
  }
}
