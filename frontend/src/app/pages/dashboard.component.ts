import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { interval, Subscription } from 'rxjs';
import { map, startWith, switchMap } from 'rxjs/operators';
import { ApiResponse } from '../core/auth.service';
import { AuthService } from '../core/auth.service';

interface LeaveTypeStat { name: string; code: string; daysUsed: number; }

interface DashboardDto {
  headcount: number;
  onLeaveToday: number;
  onLeaveTodayNames: string[];
  checkedInToday: number;
  pendingApprovals: number;
  leaveByType: LeaveTypeStat[];
  generatedAt: string;
}

@Component({
  selector: 'app-dashboard',
  template: `
  <div class="page">
    <div class="page-head">
      <div>
        <h2>Dashboard</h2>
        <p>{{ today | date:'EEEE, d MMMM y' }}</p>
      </div>
      <span class="live-ts eyebrow muted" *ngIf="lastRefresh">
        <app-icon name="clock" [size]="12"></app-icon>
        Updated {{ lastRefresh | date:'HH:mm:ss' }}
      </span>
    </div>

    <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading dashboard…</div>
    <div class="card state error-state" *ngIf="error">
      <app-icon name="alert" [size]="18"></app-icon>{{ error }}
    </div>

    <ng-container *ngIf="d">
      <!-- Stat cards -->
      <div class="stat-grid">
        <div class="card stat">
          <div class="eyebrow">Headcount</div>
          <div class="stat-value">{{ d.headcount }}</div>
          <div class="bal-note">Active employees</div>
        </div>

        <div class="card stat">
          <div class="eyebrow">In office today</div>
          <div class="stat-value">{{ d.checkedInToday }}<small> / {{ d.headcount }}</small></div>
          <div class="bar"><span [style.width.%]="attendancePct"></span></div>
          <div class="bal-note">{{ attendancePct }}% attendance</div>
        </div>

        <div class="card stat">
          <div class="eyebrow">On leave today</div>
          <div class="stat-value">{{ d.onLeaveToday }}</div>
          <div class="bal-note">{{ d.onLeaveTodayNames.length ? d.onLeaveTodayNames.join(', ') + (d.onLeaveToday > 5 ? ' +more' : '') : 'Nobody' }}</div>
        </div>

        <div class="card stat" *ngIf="auth.canApprove">
          <div class="eyebrow">Pending approvals</div>
          <div class="stat-value">{{ d.pendingApprovals }}</div>
          <div class="bal-note">
            <a class="link" routerLink="/leaves/team" *ngIf="d.pendingApprovals">Review now →</a>
            <span *ngIf="!d.pendingApprovals">All clear</span>
          </div>
        </div>

        <div class="card stat" *ngIf="!auth.canApprove">
          <div class="eyebrow">Leaves approved</div>
          <div class="stat-value">{{ totalApproved }}</div>
          <div class="bal-note">Org-wide this year</div>
        </div>
      </div>

      <!-- Charts row -->
      <div class="two-col">
        <div class="card">
          <div class="card-title">Leave taken by type · {{ year }}</div>
          <ng-container *ngIf="d.leaveByType.length; else noLeave">
            <div class="hbar" *ngFor="let b of d.leaveByType">
              <span class="hbar-label">{{ b.name }}</span>
              <div class="bar"><span [style.width.%]="maxDays ? b.daysUsed / maxDays * 100 : 0"></span></div>
              <span class="hbar-val">{{ b.daysUsed }}<small> days</small></span>
            </div>
          </ng-container>
          <ng-template #noLeave>
            <div class="empty-row">No leave taken yet this year.</div>
          </ng-template>
        </div>

        <div class="card">
          <div class="card-title">Org snapshot</div>
          <div class="kv"><span>Total employees</span><b>{{ d.headcount }}</b></div>
          <div class="kv"><span>Checked in today</span><b>{{ d.checkedInToday }}</b></div>
          <div class="kv"><span>On leave today</span><b>{{ d.onLeaveToday }}</b></div>
          <div class="kv" *ngIf="auth.canApprove">
            <span>Pending approvals</span>
            <b [class.error-text]="d.pendingApprovals > 0">{{ d.pendingApprovals }}</b>
          </div>
          <div class="kv"><span>Total leaves this year</span><b>{{ totalApproved }} days</b></div>
          <div class="kv">
            <span>Attendance rate today</span><b>{{ attendancePct }}%</b>
          </div>
        </div>
      </div>
    </ng-container>
  </div>`,
  styles: [`
    .page-head { display:flex; align-items:center; justify-content:space-between; }
    .live-ts { display:flex; align-items:center; gap:4px; }
    .error-text { color:var(--error,#dc2626)!important; }
  `],
})
export class DashboardComponent implements OnInit, OnDestroy {
  d: DashboardDto | null = null;
  loading = true;
  error = '';
  lastRefresh?: Date;
  today = new Date();
  year = new Date().getFullYear();

  private sub?: Subscription;

  constructor(private http: HttpClient, public auth: AuthService) {}

  ngOnInit(): void {
    this.sub = interval(30_000).pipe(
      startWith(0),
      switchMap(() =>
        this.http.get<ApiResponse<DashboardDto>>('/api/dashboard').pipe(map(r => r.data!))
      )
    ).subscribe({
      next: d => { this.d = d; this.loading = false; this.lastRefresh = new Date(); },
      error: () => { this.error = "Couldn't load dashboard."; this.loading = false; },
    });
  }

  ngOnDestroy(): void { this.sub?.unsubscribe(); }

  get attendancePct(): number {
    if (!this.d?.headcount) return 0;
    return Math.round(this.d.checkedInToday / this.d.headcount * 100);
  }

  get totalApproved(): number {
    return this.d?.leaveByType.reduce((s, b) => s + b.daysUsed, 0) ?? 0;
  }

  get maxDays(): number {
    return Math.max(...(this.d?.leaveByType.map(b => b.daysUsed) ?? [1]), 1);
  }
}
