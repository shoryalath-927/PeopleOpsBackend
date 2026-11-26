import { Component, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map } from 'rxjs/operators';
import { AuthService, ApiResponse } from '../core/auth.service';
import { AttendanceApiService, AttendanceRecordDto, AttendanceStatus, fmtDuration, fmtTime } from '../core/attendance-api.service';
import { LeaveApiService, EmployeeDto } from '../core/leave-api.service';
import { apiErrorMessage } from '../core/api-error';

type ViewMode = 'my' | 'team';

interface TeamRow { emp: EmployeeDto; records: AttendanceRecordDto[]; }

@Component({
  selector: 'app-attendance',
  template: `
  <div class="page">
    <div class="page-head">
      <div>
        <h2>Attendance</h2>
        <p>{{ monthLabel }} · core hours 10:30–16:30</p>
      </div>
      <div class="btn-group">
        <!-- Mode tabs for HR/Manager -->
        <div class="auth-tabs small" *ngIf="auth.canApprove">
          <a [class.active]="mode === 'my'"   (click)="setMode('my')">My Attendance</a>
          <a [class.active]="mode === 'team'" (click)="setMode('team')">Team</a>
        </div>
        <!-- Check-in / Check-out (my view only) -->
        <ng-container *ngIf="mode === 'my'">
          <button class="btn btn-primary" (click)="checkin()" [disabled]="actionBusy || !!todayRecord?.checkIn">
            <app-icon name="checkCircle" [size]="16"></app-icon>
            {{ todayRecord?.checkIn ? 'In ' + fmt(todayRecord?.checkIn) : 'Check in' }}
          </button>
          <button class="btn" (click)="checkout()" [disabled]="actionBusy || !todayRecord?.checkIn || !!todayRecord?.checkOut">
            {{ todayRecord?.checkOut ? 'Out ' + fmt(todayRecord?.checkOut) : 'Check out' }}
          </button>
        </ng-container>
      </div>
    </div>

    <div class="banner error" *ngIf="actionError">
      <app-icon name="alert" [size]="16"></app-icon>{{ actionError }}
      <button class="banner-x" (click)="actionError = ''"><app-icon name="x" [size]="14"></app-icon></button>
    </div>

    <!-- ───── MY VIEW ───── -->
    <ng-container *ngIf="mode === 'my'">
      <div class="stat-grid">
        <div class="card stat">
          <div class="eyebrow">Present</div>
          <div class="stat-value">{{ count('PRESENT') + count('HALF_DAY') }}<small> days</small></div>
        </div>
        <div class="card stat">
          <div class="eyebrow">Late marks</div>
          <div class="stat-value">{{ lateCount }}<small> / 3 allowed</small></div>
        </div>
        <div class="card stat">
          <div class="eyebrow">On leave</div>
          <div class="stat-value">{{ count('ON_LEAVE') }}<small> day{{ count('ON_LEAVE') === 1 ? '' : 's' }}</small></div>
        </div>
        <div class="card stat">
          <div class="eyebrow">Today</div>
          <div class="stat-value">
            <ng-container *ngIf="todayRecord?.checkIn; else noCheckin">
              {{ fmt(todayRecord?.checkIn) }}<small> check-in</small>
            </ng-container>
            <ng-template #noCheckin><span class="muted" style="font-size:1rem">Not checked in</span></ng-template>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="section-head">
          <div class="card-title">Daily log</div>
          <div class="btn-group">
            <button class="btn btn-sm" (click)="prevMonth()"><app-icon name="chevronLeft" [size]="14"></app-icon></button>
            <span class="month-nav">{{ monthLabel }}</span>
            <button class="btn btn-sm" (click)="nextMonth()" [disabled]="isCurrentMonth"><app-icon name="chevronRight" [size]="14"></app-icon></button>
          </div>
        </div>
        <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading…</div>
        <div class="card state error-state" *ngIf="loadError"><app-icon name="alert" [size]="18"></app-icon>{{ loadError }}<button class="btn" (click)="load()">Retry</button></div>
        <table class="table" *ngIf="!loading && !loadError">
          <thead><tr><th>Date</th><th>Check-in</th><th>Check-out</th><th>Hours</th><th>Status</th></tr></thead>
          <tbody>
            <tr *ngFor="let d of records">
              <td>{{ d.date | date:'EEE, d MMM' }}</td>
              <td class="mono">{{ fmt(d.checkIn) }}</td>
              <td class="mono">{{ fmt(d.checkOut) }}</td>
              <td>{{ dur(d.checkIn, d.checkOut) }}</td>
              <td><span class="tag" [ngClass]="tagClass(d.status)">{{ label(d.status) }}</span></td>
            </tr>
            <tr *ngIf="!records.length"><td colspan="5" class="empty-row">No records for this month.</td></tr>
          </tbody>
        </table>
      </div>
    </ng-container>

    <!-- ───── TEAM VIEW ───── -->
    <ng-container *ngIf="mode === 'team'">
      <div class="card">
        <div class="section-head">
          <div>
            <div class="eyebrow">{{ auth.role === 'HR_ADMIN' ? 'All employees' : 'Your direct reports' }}</div>
            <div class="card-title">{{ monthLabel }} attendance</div>
          </div>
          <div class="btn-group">
            <button class="btn btn-sm" (click)="prevMonth()"><app-icon name="chevronLeft" [size]="14"></app-icon></button>
            <span class="month-nav">{{ monthLabel }}</span>
            <button class="btn btn-sm" (click)="nextMonth()" [disabled]="isCurrentMonth"><app-icon name="chevronRight" [size]="14"></app-icon></button>
          </div>
        </div>

        <div class="search-box" style="margin-bottom:12px">
          <app-icon name="search" [size]="16"></app-icon>
          <input [(ngModel)]="teamQuery" placeholder="Search employee" />
        </div>

        <div class="card state" *ngIf="teamLoading"><span class="spinner dark"></span>Loading team attendance…</div>
        <div class="card state error-state" *ngIf="teamError"><app-icon name="alert" [size]="18"></app-icon>{{ teamError }}</div>

        <ng-container *ngIf="!teamLoading && !teamError">
          <div class="empty-row" *ngIf="!filteredTeamRows.length">No records found.</div>
          <div *ngFor="let row of filteredTeamRows" class="team-att-row">
            <div class="team-att-head">
              <span class="avatar sm">{{ initials(row.emp.name) }}</span>
              <div class="grow">
                <strong>{{ row.emp.name }}</strong>
                <span class="muted"> · {{ row.emp.department || row.emp.roleName }}</span>
              </div>
              <span class="muted">{{ presentCount(row.records) }} present · {{ lateCountFor(row.records) }} late</span>
            </div>
            <table class="table" style="margin-top:8px">
              <thead><tr><th>Date</th><th>In</th><th>Out</th><th>Hours</th><th>Status</th></tr></thead>
              <tbody>
                <tr *ngFor="let d of row.records">
                  <td>{{ d.date | date:'d MMM EEE' }}</td>
                  <td class="mono">{{ fmt(d.checkIn) }}</td>
                  <td class="mono">{{ fmt(d.checkOut) }}</td>
                  <td>{{ dur(d.checkIn, d.checkOut) }}</td>
                  <td><span class="tag" [ngClass]="tagClass(d.status)">{{ label(d.status) }}</span></td>
                </tr>
                <tr *ngIf="!row.records.length"><td colspan="5" class="empty-row">No records.</td></tr>
              </tbody>
            </table>
          </div>
        </ng-container>
      </div>
    </ng-container>
  </div>`,
  styles: [`
    .team-att-row { border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; margin-bottom: 14px; }
    .team-att-head { display: flex; align-items: center; gap: 10px; margin-bottom: 4px; }
  `],
})
export class AttendanceComponent implements OnInit {
  mode: ViewMode = 'my';

  records: AttendanceRecordDto[] = [];
  loading = false;
  loadError = '';
  actionBusy = false;
  actionError = '';

  teamRows: TeamRow[] = [];
  teamLoading = false;
  teamError = '';
  teamQuery = '';

  year  = new Date().getFullYear();
  month = new Date().getMonth() + 1;

  fmt = fmtTime;
  dur = fmtDuration;

  constructor(
    private attendance: AttendanceApiService,
    private http: HttpClient,
    private leaveApi: LeaveApiService,
    public auth: AuthService,
  ) {}

  ngOnInit(): void { this.load(); }

  setMode(m: ViewMode): void {
    this.mode = m;
    if (m === 'team') this.loadTeam();
    else this.load();
  }

  load(): void {
    this.loading = true; this.loadError = '';
    this.attendance.myAttendance(this.year, this.month).subscribe({
      next: r => { this.records = r; this.loading = false; },
      error: e => { this.loadError = apiErrorMessage(e, "Couldn't load attendance."); this.loading = false; },
    });
  }

  loadTeam(): void {
    this.teamLoading = true; this.teamError = '';
    forkJoin({
      attendance: this.http.get<ApiResponse<AttendanceRecordDto[]>>('/api/attendance/team', {
        params: { year: this.year, month: this.month },
      }).pipe(map(r => r.data ?? [])),
      employees: this.leaveApi.employees(),
    }).subscribe({
      next: ({ attendance, employees }) => {
        const byEmp = new Map<number, AttendanceRecordDto[]>();
        for (const r of attendance) {
          if (!byEmp.has(r.employeeId)) byEmp.set(r.employeeId, []);
          byEmp.get(r.employeeId)!.push(r);
        }
        this.teamRows = employees
          .filter(e => byEmp.has(e.id) || true)
          .map(e => ({ emp: e, records: byEmp.get(e.id) ?? [] }))
          .filter(r => r.records.length > 0);
        this.teamLoading = false;
      },
      error: e => { this.teamError = apiErrorMessage(e, "Couldn't load team attendance."); this.teamLoading = false; },
    });
  }

  get filteredTeamRows(): TeamRow[] {
    const q = this.teamQuery.trim().toLowerCase();
    return q ? this.teamRows.filter(r => r.emp.name.toLowerCase().includes(q) || (r.emp.department ?? '').toLowerCase().includes(q)) : this.teamRows;
  }

  get monthLabel(): string {
    return new Date(this.year, this.month - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  }

  get isCurrentMonth(): boolean {
    const now = new Date();
    return this.year === now.getFullYear() && this.month === now.getMonth() + 1;
  }

  prevMonth(): void {
    if (this.month === 1) { this.year--; this.month = 12; } else this.month--;
    this.mode === 'team' ? this.loadTeam() : this.load();
  }

  nextMonth(): void {
    if (this.isCurrentMonth) return;
    if (this.month === 12) { this.year++; this.month = 1; } else this.month++;
    this.mode === 'team' ? this.loadTeam() : this.load();
  }

  get todayRecord(): AttendanceRecordDto | undefined {
    const today = new Date().toISOString().slice(0, 10);
    return this.records.find(r => r.date === today);
  }

  count(status: AttendanceStatus): number { return this.records.filter(r => r.status === status).length; }

  get lateCount(): number {
    return this.records.filter(r => r.checkIn && r.checkIn > r.date + 'T10:30:00').length;
  }

  presentCount(records: AttendanceRecordDto[]): number {
    return records.filter(r => r.status === 'PRESENT' || r.status === 'HALF_DAY').length;
  }

  lateCountFor(records: AttendanceRecordDto[]): number {
    return records.filter(r => r.checkIn && r.checkIn > r.date + 'T10:30:00').length;
  }

  initials(name: string): string { return name.split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase(); }

  checkin(): void {
    this.actionBusy = true; this.actionError = '';
    this.attendance.checkin().subscribe({
      next: () => { this.actionBusy = false; this.load(); },
      error: e => { this.actionBusy = false; this.actionError = apiErrorMessage(e, 'Check-in failed.'); },
    });
  }

  checkout(): void {
    this.actionBusy = true; this.actionError = '';
    this.attendance.checkout().subscribe({
      next: () => { this.actionBusy = false; this.load(); },
      error: e => { this.actionBusy = false; this.actionError = apiErrorMessage(e, 'Check-out failed.'); },
    });
  }

  tagClass(status: AttendanceStatus): string {
    return { PRESENT: 'Approved', ABSENT: 'Rejected', HALF_DAY: 'Pending', ON_LEAVE: 'Leave', HOLIDAY: '' }[status] ?? '';
  }

  label(status: AttendanceStatus): string {
    return { PRESENT: 'Present', ABSENT: 'Absent', HALF_DAY: 'Half day', ON_LEAVE: 'On leave', HOLIDAY: 'Holiday' }[status] ?? status;
  }
}
