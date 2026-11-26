import { Component, OnInit } from '@angular/core';
import { Observable, forkJoin, of } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { apiErrorMessage } from '../core/api-error';
import { EmployeeDto, HolidayDto, LeaveApiService, LeaveRequestDto, LeaveTypeDto } from '../core/leave-api.service';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** /leaves/on-leave-today (MANAGER, HR_ADMIN) — who is out today and in the next 7 days. */
@Component({
  selector: 'app-on-leave-today',
  template: `
  <div class="page">
    <div class="page-head">
      <div>
        <h2>Who’s on Leave</h2>
        <p>{{ today | date:'EEEE, d MMMM y' }} · {{ auth.hasRole('HR_ADMIN') ? 'whole organisation' : 'your team' }}</p>
      </div>
      <button class="btn" (click)="load()" [disabled]="loading"><app-icon name="clock" [size]="15"></app-icon>Refresh</button>
    </div>

    <div class="banner holiday-banner" *ngIf="todayHoliday">
      <app-icon name="calendar" [size]="16"></app-icon>Today is a company holiday — {{ todayHoliday.name }}.
    </div>

    <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading…</div>
    <div class="card state error-state" *ngIf="loadError"><app-icon name="alert" [size]="18"></app-icon>{{ loadError }}<button class="btn" (click)="load()">Retry</button></div>

    <ng-container *ngIf="!loading && !loadError">
      <div class="stat-grid">
        <div class="card stat"><div class="eyebrow">Out today</div><div class="stat-value">{{ outToday.length }}</div><div class="bal-note">approved leave covering today</div></div>
        <div class="card stat"><div class="eyebrow">Next 7 days</div><div class="stat-value">{{ upcoming.length }}</div><div class="bal-note">approved or pending</div></div>
        <div class="card stat" *ngIf="employees.length"><div class="eyebrow">Available today</div><div class="stat-value">{{ employees.length - outToday.length }}<small> / {{ employees.length }}</small></div><div class="bal-note">active employees</div></div>
      </div>

      <div class="two-col">
        <div class="card">
          <div class="card-title">Out today</div>
          <div class="empty-row" *ngIf="!outToday.length">Everyone’s in today.</div>
          <div class="who" *ngFor="let r of outToday">
            <ng-container *ngIf="nameOf(r.employeeId) | async as name">
              <span class="avatar sm">{{ initials(name) }}</span>
              <div class="grow">
                <div class="h-name">{{ name }}</div>
                <div class="h-sub">{{ typeName(r.leaveTypeId) }} · back {{ backOn(r) | date:'EEE, d MMM' }}</div>
              </div>
              <span class="tag Leave">{{ r.startDate === r.endDate ? 'Today' : (r.startDate | date:'d MMM') + ' – ' + (r.endDate | date:'d MMM') }}</span>
            </ng-container>
          </div>
        </div>

        <div class="card">
          <div class="card-title">Coming up · next 7 days</div>
          <div class="empty-row" *ngIf="!upcoming.length">No leave starting in the next week.</div>
          <div class="who" *ngFor="let r of upcoming">
            <ng-container *ngIf="nameOf(r.employeeId) | async as name">
              <span class="date-chip"><b>{{ r.startDate | date:'dd' }}</b>{{ r.startDate | date:'MMM' }}</span>
              <div class="grow">
                <div class="h-name">{{ name }}</div>
                <div class="h-sub">{{ typeName(r.leaveTypeId) }} · {{ r.days }} day{{ r.days === 1 ? '' : 's' }}</div>
              </div>
              <span class="tag" [ngClass]="r.status">{{ r.status | titlecase }}</span>
            </ng-container>
          </div>
        </div>
      </div>
    </ng-container>
  </div>`,
})
export class OnLeaveTodayComponent implements OnInit {
  today = iso(new Date());
  loading = true;
  loadError = '';
  requests: LeaveRequestDto[] = [];
  types: LeaveTypeDto[] = [];
  holidays: HolidayDto[] = [];
  employees: EmployeeDto[] = [];

  constructor(public auth: AuthService, private api: LeaveApiService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.loadError = '';
    this.today = iso(new Date());
    forkJoin({
      requests: this.api.requests(),
      types: this.api.types(),
      holidays: this.api.holidays(),
      employees: this.auth.hasRole('HR_ADMIN') ? this.api.employees() : of([] as EmployeeDto[]),
    }).subscribe({
      next: d => {
        Object.assign(this, d);
        this.employees = this.employees.filter(e => e.active);
        this.loading = false;
      },
      error: e => { this.loadError = apiErrorMessage(e, 'Couldn’t load leave.'); this.loading = false; },
    });
  }

  get todayHoliday(): HolidayDto | undefined { return this.holidays.find(h => h.date === this.today); }

  get outToday(): LeaveRequestDto[] {
    return this.requests
      .filter(r => r.status === 'APPROVED' && r.startDate <= this.today && r.endDate >= this.today)
      .sort((a, b) => a.endDate.localeCompare(b.endDate));
  }

  get upcoming(): LeaveRequestDto[] {
    const d = new Date(); d.setDate(d.getDate() + 7);
    const end = iso(d);
    return this.requests
      .filter(r => (r.status === 'APPROVED' || r.status === 'PENDING') && r.startDate > this.today && r.startDate <= end)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }

  /** First working day after the leave ends (skips Sundays and holidays). */
  backOn(r: LeaveRequestDto): string {
    const hol = new Set(this.holidays.map(h => h.date));
    const d = new Date(r.endDate + 'T00:00:00');
    do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || hol.has(iso(d)));
    return iso(d);
  }

  nameOf(id: number): Observable<string> { return this.api.employeeName(id); }
  typeName(id: number): string { return this.types.find(t => t.id === id)?.name ?? `Type #${id}`; }
  initials(n: string): string { return n.replace(/#\d+/, '').split(/\s+/).filter(Boolean).map(p => p[0]).join('').slice(0, 2).toUpperCase() || '?'; }
}
