import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { interval, Subscription } from 'rxjs';
import { map, startWith, switchMap } from 'rxjs/operators';
import { ApiResponse } from '../core/auth.service';

interface AuditLogDto {
  id: number; createdAt: string; actorId: number; actorName: string;
  action: string; targetId: number | null; targetName: string | null;
  outcome: string; source: string; reason: string | null;
}

@Component({
  selector: 'app-audit',
  template: `
  <div class="page">
    <div class="page-head">
      <div>
        <h2>Audit Log</h2>
        <p>All HR actions and policy checks · auto-refreshes every 30 s</p>
      </div>
      <div class="page-head-right">
        <div class="auth-tabs small">
          <a *ngFor="let f of filters" [class.active]="filter === f.key" (click)="filter = f.key">
            {{ f.label }}
          </a>
        </div>
        <span class="eyebrow muted live-ts" *ngIf="lastRefresh">
          <app-icon name="clock" [size]="12"></app-icon>
          {{ lastRefresh | date:'HH:mm:ss' }}
        </span>
      </div>
    </div>

    <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading audit log…</div>
    <div class="card state error-state" *ngIf="error">
      <app-icon name="alert" [size]="18"></app-icon>{{ error }}
    </div>

    <div class="card" *ngIf="!loading && !error">
      <table class="table">
        <thead>
          <tr>
            <th>#</th>
            <th>When</th>
            <th>Actor</th>
            <th>Action</th>
            <th>Target</th>
            <th>Source</th>
            <th>Outcome</th>
            <th>Reason</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let e of filtered" [class]="rowClass(e.outcome)">
            <td class="mono">{{ e.id }}</td>
            <td class="mono muted" style="font-size:11px;white-space:nowrap">{{ fmtTime(e.createdAt) }}</td>
            <td>{{ e.actorName }}</td>
            <td><b>{{ prettyAction(e.action) }}</b></td>
            <td class="muted">{{ e.targetName || '—' }}</td>
            <td><span class="tag" [ngClass]="srcClass(e.source)">{{ e.source }}</span></td>
            <td><span class="tag" [ngClass]="outcomeClass(e.outcome)">{{ e.outcome }}</span></td>
            <td class="muted" style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"
                [title]="e.reason || ''">{{ e.reason || '—' }}</td>
          </tr>
          <tr *ngIf="!filtered.length">
            <td colspan="8" class="empty-row">No audit entries yet.</td>
          </tr>
        </tbody>
      </table>
      <div style="padding:8px 16px 6px;font-size:11px;color:var(--text-3)" *ngIf="logs.length">
        {{ filtered.length }} of {{ logs.length }} entries
      </div>
    </div>
  </div>`,
  styles: [`
    .page-head-right { display:flex; align-items:center; gap:12px; flex-wrap:wrap; }
    .live-ts { display:flex; align-items:center; gap:4px; }
    .row-blocked td { background:rgba(239,68,68,.04)!important; }
    .row-failed  td { background:rgba(234,179,8,.04)!important; }
  `],
})
export class AuditComponent implements OnInit, OnDestroy {
  logs: AuditLogDto[] = [];
  loading = true;
  error = '';
  lastRefresh?: Date;
  filter = 'ALL';

  filters = [
    { key: 'ALL',     label: 'All' },
    { key: 'ALLOWED', label: 'Allowed' },
    { key: 'BLOCKED', label: 'Blocked' },
    { key: 'AGENT',   label: 'Agent' },
  ];

  private sub?: Subscription;

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.sub = interval(30_000).pipe(
      startWith(0),
      switchMap(() =>
        this.http.get<ApiResponse<AuditLogDto[]>>('/api/audit').pipe(map(r => r.data ?? []))
      )
    ).subscribe({
      next: logs => { this.logs = logs; this.loading = false; this.lastRefresh = new Date(); },
      error: () => { this.error = "Couldn't load audit log."; this.loading = false; },
    });
  }

  ngOnDestroy(): void { this.sub?.unsubscribe(); }

  get filtered(): AuditLogDto[] {
    if (this.filter === 'ALL')   return this.logs;
    if (this.filter === 'AGENT') return this.logs.filter(l => l.source === 'AGENT');
    return this.logs.filter(l => l.outcome === this.filter);
  }

  fmtTime(iso: string): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
    });
  }

  prettyAction(a: string): string {
    return (a ?? '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  }

  rowClass(outcome: string): string {
    if (outcome === 'BLOCKED') return 'row-blocked';
    if (outcome === 'FAILED')  return 'row-failed';
    return '';
  }

  outcomeClass(o: string): string {
    return { ALLOWED: 'Approved', BLOCKED: 'Rejected', FAILED: 'Pending' }[o] ?? '';
  }

  srcClass(s: string): string {
    return s === 'AGENT' ? 'Leave' : '';
  }
}
