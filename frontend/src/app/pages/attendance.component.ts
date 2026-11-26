import { Component, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs/operators';
import { AuthService, ApiResponse } from '../core/auth.service';
import { AttendanceApiService, AttendanceRecordDto, AttendanceStatus, fmtDuration, fmtTime } from '../core/attendance-api.service';
import { LeaveApiService, EmployeeDto } from '../core/leave-api.service';
import { apiErrorMessage } from '../core/api-error';

type ViewMode = 'my' | 'team';

interface EmpSummary {
  emp: EmployeeDto;
  records: AttendanceRecordDto[];
  present: number;
  late: number;
  absent: number;
  onLeave: number;
  pct: number;
  expanded: boolean;
}

@Component({
  selector: 'app-attendance',
  template: `
  <div class="page">

    <!-- ═══ PAGE HEADER ═══ -->
    <div class="page-head">
      <div>
        <h2>Attendance</h2>
        <p>{{ monthLabel }}&nbsp;·&nbsp;core hours 10:30–16:30</p>
      </div>
      <div class="page-head-right">
        <div class="auth-tabs small" *ngIf="auth.canApprove">
          <a [class.active]="mode === 'my'"   (click)="setMode('my')">My Attendance</a>
          <a [class.active]="mode === 'team'" (click)="setMode('team')">
            Team <span class="badge-count" *ngIf="mode==='team' && teamSummary.length">{{ teamSummary.length }}</span>
          </a>
        </div>
        <ng-container *ngIf="mode === 'my'">
          <button class="btn btn-primary" (click)="checkin()"
              [disabled]="actionBusy || !!todayRecord?.checkIn">
            <app-icon name="checkCircle" [size]="15"></app-icon>
            {{ todayRecord?.checkIn ? 'In · ' + fmt(todayRecord?.checkIn) : 'Check in' }}
          </button>
          <button class="btn" (click)="checkout()"
              [disabled]="actionBusy || !todayRecord?.checkIn || !!todayRecord?.checkOut">
            <app-icon name="clock" [size]="15"></app-icon>
            {{ todayRecord?.checkOut ? 'Out · ' + fmt(todayRecord?.checkOut) : 'Check out' }}
          </button>
        </ng-container>
      </div>
    </div>

    <div class="banner error" *ngIf="actionError">
      <app-icon name="alert" [size]="16"></app-icon>{{ actionError }}
      <button class="banner-x" (click)="actionError=''"><app-icon name="x" [size]="14"></app-icon></button>
    </div>

    <!-- ═══ MY ATTENDANCE ═══ -->
    <ng-container *ngIf="mode === 'my'">

      <!-- Today spotlight -->
      <div class="today-card card" *ngIf="isCurrentMonth">
        <div class="today-left">
          <div class="eyebrow">Today · {{ todayDate | date:'EEEE, d MMMM' }}</div>
          <div class="today-status">
            <span class="tag" [ngClass]="todayRecord ? tagClass(todayRecord.status) : 'Pending'">
              {{ todayRecord ? label(todayRecord.status) : 'Not recorded' }}
            </span>
          </div>
        </div>
        <div class="today-times">
          <div class="time-block">
            <div class="eyebrow">Check-in</div>
            <div class="time-val mono">{{ fmt(todayRecord?.checkIn) }}</div>
          </div>
          <div class="time-sep">→</div>
          <div class="time-block">
            <div class="eyebrow">Check-out</div>
            <div class="time-val mono">{{ fmt(todayRecord?.checkOut) }}</div>
          </div>
          <div class="time-sep" *ngIf="todayRecord?.checkIn && todayRecord?.checkOut">·</div>
          <div class="time-block" *ngIf="todayRecord?.checkIn && todayRecord?.checkOut">
            <div class="eyebrow">Duration</div>
            <div class="time-val">{{ dur(todayRecord?.checkIn, todayRecord?.checkOut) }}</div>
          </div>
        </div>
      </div>

      <!-- Summary stats -->
      <div class="stat-grid">
        <div class="card stat">
          <div class="eyebrow">Present</div>
          <div class="stat-value">{{ count('PRESENT') + count('HALF_DAY') }}<small> days</small></div>
          <div class="bar"><span [style.width.%]="workingDays ? ((count('PRESENT')+count('HALF_DAY'))/workingDays*100) : 0"></span></div>
          <div class="bal-note">{{ workingDays }} working days this month</div>
        </div>
        <div class="card stat">
          <div class="eyebrow">Attendance</div>
          <div class="stat-value">{{ myPct }}<small>%</small></div>
          <div class="bar"><span [style.width.%]="myPct"></span></div>
          <div class="bal-note">This month</div>
        </div>
        <div class="card stat">
          <div class="eyebrow">Late marks</div>
          <div class="stat-value">{{ lateCount }}<small> / 3 allowed</small></div>
          <div class="bal-note">This month</div>
        </div>
        <div class="card stat">
          <div class="eyebrow">Absent / Half-day</div>
          <div class="stat-value">
            {{ count('ABSENT') }}<small> / {{ count('HALF_DAY') }}</small>
          </div>
          <div class="bal-note">Absent · Half-day</div>
        </div>
      </div>

      <!-- Daily log -->
      <div class="card">
        <div class="section-head">
          <div class="card-title">Daily log</div>
          <div class="btn-group">
            <button class="btn btn-sm" (click)="prevMonth()">
              <app-icon name="chevronLeft" [size]="14"></app-icon>
            </button>
            <span class="month-nav">{{ monthLabel }}</span>
            <button class="btn btn-sm" (click)="nextMonth()" [disabled]="isCurrentMonth">
              <app-icon name="chevronRight" [size]="14"></app-icon>
            </button>
          </div>
        </div>

        <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading…</div>
        <div class="card state error-state" *ngIf="loadError">
          <app-icon name="alert" [size]="18"></app-icon>{{ loadError }}
          <button class="btn" (click)="load()">Retry</button>
        </div>

        <table class="table att-table" *ngIf="!loading && !loadError">
          <thead>
            <tr>
              <th>Date</th>
              <th>Check-in</th>
              <th>Check-out</th>
              <th>Hours</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let d of records" [class.att-today]="d.date === todayDate">
              <td>
                <span class="att-date-day">{{ d.date | date:'EEE' }}</span>
                <span class="att-date-num">{{ d.date | date:'d MMM' }}</span>
              </td>
              <td class="mono">{{ fmt(d.checkIn) }}</td>
              <td class="mono">{{ fmt(d.checkOut) }}</td>
              <td>
                <span *ngIf="d.checkIn && d.checkOut">{{ dur(d.checkIn, d.checkOut) }}</span>
                <span class="muted" *ngIf="!d.checkIn || !d.checkOut">—</span>
              </td>
              <td><span class="tag" [ngClass]="tagClass(d.status)">{{ label(d.status) }}</span></td>
            </tr>
            <tr *ngIf="!records.length">
              <td colspan="5" class="empty-row">No records for {{ monthLabel }}.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </ng-container>

    <!-- ═══ TEAM ATTENDANCE (HR / MANAGER) ═══ -->
    <ng-container *ngIf="mode === 'team'">

      <!-- Team summary stats -->
      <div class="stat-grid" *ngIf="!teamLoading && teamSummary.length">
        <div class="card stat">
          <div class="eyebrow">Team members</div>
          <div class="stat-value">{{ teamSummary.length }}</div>
          <div class="bal-note">With records this month</div>
        </div>
        <div class="card stat">
          <div class="eyebrow">Avg attendance</div>
          <div class="stat-value">{{ avgPct }}<small>%</small></div>
          <div class="bar"><span [style.width.%]="avgPct"></span></div>
        </div>
        <div class="card stat">
          <div class="eyebrow">Late marks</div>
          <div class="stat-value">{{ teamTotalLate }}</div>
          <div class="bal-note">Across team this month</div>
        </div>
        <div class="card stat">
          <div class="eyebrow">Total absent days</div>
          <div class="stat-value">{{ teamTotalAbsent }}</div>
          <div class="bal-note">Across team this month</div>
        </div>
      </div>

      <!-- Month nav + search -->
      <div class="section-head bare">
        <div class="btn-group">
          <button class="btn btn-sm" (click)="prevMonth()"><app-icon name="chevronLeft" [size]="14"></app-icon></button>
          <span class="month-nav">{{ monthLabel }}</span>
          <button class="btn btn-sm" (click)="nextMonth()" [disabled]="isCurrentMonth"><app-icon name="chevronRight" [size]="14"></app-icon></button>
        </div>
        <div class="search-box">
          <app-icon name="search" [size]="15"></app-icon>
          <input [(ngModel)]="teamQuery" placeholder="Search employee…" />
        </div>
      </div>

      <div class="card state" *ngIf="teamLoading"><span class="spinner dark"></span>Loading team attendance…</div>
      <div class="card state error-state" *ngIf="teamError">
        <app-icon name="alert" [size]="18"></app-icon>{{ teamError }}
        <button class="btn" (click)="loadTeam()">Retry</button>
      </div>

      <div class="empty-row" *ngIf="!teamLoading && !teamError && !filteredTeam.length">
        No attendance records for {{ monthLabel }}.
      </div>

      <!-- Team table -->
      <div class="card" *ngIf="!teamLoading && !teamError && filteredTeam.length">
        <table class="table att-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th style="text-align:center">Present</th>
              <th style="text-align:center">Late</th>
              <th style="text-align:center">Absent</th>
              <th style="text-align:center">On leave</th>
              <th style="text-align:center">Attendance</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <ng-container *ngFor="let s of filteredTeam">
              <tr [class.row-expanded]="s.expanded" style="cursor:pointer" (click)="s.expanded = !s.expanded">
                <td>
                  <div class="emp-name-cell">
                    <span class="avatar sm">{{ initials(s.emp.name) }}</span>
                    <div>
                      <div class="h-name">{{ s.emp.name }}</div>
                      <div class="h-sub">{{ s.emp.department || s.emp.roleName }}</div>
                    </div>
                  </div>
                </td>
                <td style="text-align:center" class="mono">{{ s.present }}</td>
                <td style="text-align:center" class="mono">{{ s.late }}</td>
                <td style="text-align:center" class="mono">{{ s.absent }}</td>
                <td style="text-align:center" class="mono">{{ s.onLeave }}</td>
                <td style="text-align:center">
                  <span class="att-pct-badge">{{ s.pct }}%</span>
                </td>
                <td style="text-align:right">
                  <app-icon [name]="s.expanded ? 'chevronDown' : 'chevronRight'" [size]="14" style="color:var(--text-3)"></app-icon>
                </td>
              </tr>
              <tr *ngIf="s.expanded" class="detail-row">
                <td colspan="7" style="padding:0">
                  <table class="table att-table" style="margin:0;border-radius:0;box-shadow:none;border-top:1px solid var(--border)">
                    <thead><tr><th>Date</th><th>Check-in</th><th>Check-out</th><th>Hours</th><th>Status</th></tr></thead>
                    <tbody>
                      <tr *ngFor="let d of s.records">
                        <td>
                          <span class="att-date-day">{{ d.date | date:'EEE' }}</span>
                          <span class="att-date-num">{{ d.date | date:'d MMM' }}</span>
                        </td>
                        <td class="mono">{{ fmt(d.checkIn) }}</td>
                        <td class="mono">{{ fmt(d.checkOut) }}</td>
                        <td>{{ dur(d.checkIn, d.checkOut) }}</td>
                        <td><span class="tag" [ngClass]="tagClass(d.status)" style="font-size:11px">{{ label(d.status) }}</span></td>
                      </tr>
                      <tr *ngIf="!s.records.length"><td colspan="5" class="empty-row">No records.</td></tr>
                    </tbody>
                  </table>
                </td>
              </tr>
            </ng-container>
          </tbody>
        </table>
      </div>
    </ng-container>

  </div>`,
  styles: [`
    .page-head-right { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }

    /* Today spotlight */
    .today-card { display:flex; align-items:center; justify-content:space-between; gap:24px; padding:20px 24px; margin-bottom:4px; border-left:4px solid var(--primary,#2563eb); }
    .today-left { min-width:140px; }
    .today-status { margin-top:8px; }
    .today-times { display:flex; align-items:center; gap:16px; flex-wrap:wrap; }
    .time-block { text-align:center; }
    .time-val { font-size:22px; font-weight:700; color:var(--text-1); font-family:monospace; margin-top:2px; }
    .time-sep { color:var(--text-3); font-size:18px; }
    .error-text { color:var(--error,#dc2626)!important; }

    /* Daily log table */
    .att-table th, .att-table td { vertical-align:middle; }
    .att-date-day { font-size:11px; color:var(--text-3); display:block; }
    .att-date-num { font-size:13px; font-weight:500; }
    .att-today td { background:var(--primary-soft,#eff6ff)!important; }

    /* Team attendance table */
    .emp-name-cell { display:flex;align-items:center;gap:10px; }
    .row-expanded td { background:var(--bg-2,#f9fafb); }
    .detail-row td { padding:0;background:var(--bg-2,#f9fafb); }
    .att-pct-badge { font-size:12px;font-weight:600;color:var(--text-2);font-family:monospace; }

    .section-head.bare { display:flex; align-items:center; justify-content:space-between; margin-bottom:16px; }
    .month-nav { font-size:13px; font-weight:600; padding:0 8px; min-width:110px; text-align:center; }

    @media(max-width:720px) {
      .today-card { flex-direction:column; align-items:flex-start; }
    }
  `],
})
export class AttendanceComponent implements OnInit {
  mode: ViewMode = 'my';

  records: AttendanceRecordDto[] = [];
  loading = false;
  loadError = '';
  actionBusy = false;
  actionError = '';

  teamSummary: EmpSummary[] = [];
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
    if (m === 'team') this.loadTeam(); else this.load();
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
      att: this.http.get<ApiResponse<AttendanceRecordDto[]>>('/api/attendance/team', {
        params: { year: this.year, month: this.month },
      }).pipe(map(r => r.data ?? [])),
      emps: this.leaveApi.employees(),
    }).subscribe({
      next: ({ att, emps }) => {
        const byEmp = new Map<number, AttendanceRecordDto[]>();
        for (const r of att) {
          if (!byEmp.has(r.employeeId)) byEmp.set(r.employeeId, []);
          byEmp.get(r.employeeId)!.push(r);
        }
        this.teamSummary = emps
          .filter(e => e.active && byEmp.has(e.id))
          .map(e => {
            const recs = byEmp.get(e.id) ?? [];
            const present = recs.filter(r => r.status === 'PRESENT').length;
            const half    = recs.filter(r => r.status === 'HALF_DAY').length;
            const late    = recs.filter(r => r.checkIn && r.checkIn > r.date + 'T10:30:00').length;
            const absent  = recs.filter(r => r.status === 'ABSENT').length;
            const onLeave = recs.filter(r => r.status === 'ON_LEAVE').length;
            const worked  = present + half;
            const total   = recs.filter(r => r.status !== 'HOLIDAY').length;
            const pct     = total ? Math.round((worked / total) * 100) : 0;
            return { emp: e, records: recs, present: worked, late, absent, onLeave, pct, expanded: false };
          })
          .sort((a, b) => a.pct - b.pct);  // worst first so issues are visible
        this.teamLoading = false;
      },
      error: e => { this.teamError = apiErrorMessage(e, "Couldn't load team attendance."); this.teamLoading = false; },
    });
  }

  get filteredTeam(): EmpSummary[] {
    const q = this.teamQuery.trim().toLowerCase();
    return q ? this.teamSummary.filter(s =>
      s.emp.name.toLowerCase().includes(q) || (s.emp.department ?? '').toLowerCase().includes(q)
    ) : this.teamSummary;
  }

  get avgPct(): number {
    if (!this.teamSummary.length) return 0;
    return Math.round(this.teamSummary.reduce((s, e) => s + e.pct, 0) / this.teamSummary.length);
  }
  get teamTotalLate(): number   { return this.teamSummary.reduce((s, e) => s + e.late, 0); }
  get teamTotalAbsent(): number { return this.teamSummary.reduce((s, e) => s + e.absent, 0); }

  get monthLabel(): string {
    return new Date(this.year, this.month - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  }
  get todayDate(): string { return new Date().toISOString().slice(0, 10); }
  get isCurrentMonth(): boolean {
    const n = new Date();
    return this.year === n.getFullYear() && this.month === n.getMonth() + 1;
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
    return this.records.find(r => r.date === this.todayDate);
  }

  get workingDays(): number {
    return this.records.filter(r => r.status !== 'HOLIDAY').length || 1;
  }
  get myPct(): number {
    const worked = this.count('PRESENT') + this.count('HALF_DAY');
    return Math.round((worked / this.workingDays) * 100);
  }

  count(status: AttendanceStatus): number { return this.records.filter(r => r.status === status).length; }
  get lateCount(): number {
    return this.records.filter(r => r.checkIn && r.checkIn > r.date + 'T10:30:00').length;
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
    return { PRESENT: 'Approved', ABSENT: 'Rejected', HALF_DAY: 'Pending',
              ON_LEAVE: 'Leave', HOLIDAY: '' }[status] ?? '';
  }
  label(status: AttendanceStatus): string {
    return { PRESENT: 'Present', ABSENT: 'Absent', HALF_DAY: 'Half day',
              ON_LEAVE: 'On leave', HOLIDAY: 'Holiday' }[status] ?? status;
  }
}
