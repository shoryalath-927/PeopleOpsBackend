import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService, ApiResponse } from '../core/auth.service';
import { apiErrorMessage } from '../core/api-error';

export interface TicketDto {
  id: number; subject: string; description: string;
  category: string; priority: string; status: string;
  resolution: string | null; createdAt: string; updatedAt: string;
}

type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

@Component({
  selector: 'app-tickets',
  template: `
  <div class="page">
    <div class="page-head">
      <div>
        <h2>Support Tickets</h2>
        <p *ngIf="!auth.canApprove">Your HR/IT help requests · raise via the Copilot chat</p>
        <p *ngIf="auth.canApprove">{{ myTickets.length + orgTickets.length }} total tickets in your org</p>
      </div>
      <div class="auth-tabs small" *ngIf="auth.canApprove">
        <a [class.active]="view==='mine'"  (click)="view='mine'">My tickets</a>
        <a [class.active]="view==='org'"   (click)="view='org'">All org <span class="badge-count" *ngIf="openCount">{{openCount}}</span></a>
      </div>
    </div>

    <div class="banner ok" *ngIf="notice">
      <app-icon name="checkCircle" [size]="16"></app-icon>{{ notice }}
      <button class="banner-x" (click)="notice=''"><app-icon name="x" [size]="14"></app-icon></button>
    </div>

    <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading tickets…</div>

    <!-- How to raise a ticket tip (employees) -->
    <div class="card how-to" *ngIf="!auth.canApprove && !loading && !myTickets.length">
      <app-icon name="sparkles" [size]="24"></app-icon>
      <div>
        <div class="h-name" style="font-size:15px;font-weight:600">Raise a ticket via Copilot</div>
        <div class="h-sub" style="margin-top:4px">
          Open the chat and say something like:<br/>
          <em>"I want to raise a ticket — my Christmas holiday was not granted."</em><br/>
          The copilot will collect the details, confirm with you, and submit the ticket.
        </div>
        <a class="btn btn-primary" routerLink="/" style="margin-top:12px;display:inline-flex;align-items:center;gap:6px">
          <app-icon name="sparkles" [size]="16"></app-icon>Open Copilot
        </a>
      </div>
    </div>

    <!-- My tickets table -->
    <div class="card" *ngIf="!loading && (view==='mine' || !auth.canApprove)">
      <div class="section-head">
        <div class="card-title">My tickets</div>
        <div class="auth-tabs small">
          <a *ngFor="let s of statusTabs" [class.active]="statusFilter===s" (click)="statusFilter=s">
            {{ s==='ALL' ? 'All' : (s | titlecase) }}
          </a>
        </div>
      </div>
      <div class="empty-row" *ngIf="!filteredMine.length">{{ myTickets.length ? 'None matching filter.' : 'No tickets yet — raise one via Copilot.' }}</div>
      <table class="table" *ngIf="filteredMine.length">
        <thead><tr><th>#</th><th>Subject</th><th>Category</th><th>Priority</th><th>Status</th><th>Raised</th><th>Resolution</th></tr></thead>
        <tbody>
          <tr *ngFor="let t of filteredMine">
            <td class="mono">#{{ t.id }}</td>
            <td><strong>{{ t.subject }}</strong><div class="h-sub">{{ t.description | slice:0:80 }}{{ t.description.length > 80 ? '…' : '' }}</div></td>
            <td>{{ prettyCategory(t.category) }}</td>
            <td><span class="tag" [ngClass]="priClass(t.priority)">{{ t.priority | titlecase }}</span></td>
            <td><span class="tag" [ngClass]="statusClass(t.status)">{{ prettyStatus(t.status) }}</span></td>
            <td class="muted">{{ t.createdAt | date:'d MMM' }}</td>
            <td class="muted">{{ t.resolution || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Org tickets (HR/Manager) -->
    <div class="card" *ngIf="!loading && view==='org' && auth.canApprove">
      <div class="section-head">
        <div class="card-title">All organisation tickets</div>
        <div class="auth-tabs small">
          <a *ngFor="let s of statusTabs" [class.active]="orgFilter===s" (click)="orgFilter=s">
            {{ s==='ALL' ? 'All' : (s | titlecase) }}
          </a>
        </div>
      </div>
      <div class="empty-row" *ngIf="!filteredOrg.length">No tickets match.</div>
      <table class="table" *ngIf="filteredOrg.length">
        <thead><tr><th>#</th><th>Subject</th><th>Category</th><th>Priority</th><th>Status</th><th>Raised</th><th>Action</th></tr></thead>
        <tbody>
          <tr *ngFor="let t of filteredOrg" [class.editing]="editing===t.id">
            <td class="mono">#{{ t.id }}</td>
            <td><strong>{{ t.subject }}</strong><div class="h-sub">{{ t.description | slice:0:70 }}{{ t.description.length > 70 ? '…' : '' }}</div></td>
            <td>{{ prettyCategory(t.category) }}</td>
            <td><span class="tag" [ngClass]="priClass(t.priority)">{{ t.priority | titlecase }}</span></td>
            <td><span class="tag" [ngClass]="statusClass(t.status)">{{ prettyStatus(t.status) }}</span></td>
            <td class="muted">{{ t.createdAt | date:'d MMM' }}</td>
            <td>
              <ng-container *ngIf="editing !== t.id; else editRow">
                <button class="btn btn-sm btn-primary" *ngIf="t.status === 'OPEN' || t.status === 'IN_PROGRESS'" (click)="startEdit(t)">Resolve</button>
                <button class="btn btn-sm" *ngIf="t.status === 'OPEN'" (click)="quickUpdate(t, 'IN_PROGRESS')">In progress</button>
              </ng-container>
              <ng-template #editRow>
                <div style="display:flex;flex-direction:column;gap:6px;min-width:200px">
                  <select class="select select-sm" [(ngModel)]="editStatus">
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="RESOLVED">Resolved</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                  <input class="note-input" [(ngModel)]="editResolution" placeholder="Resolution note (optional)" />
                  <div style="display:flex;gap:6px">
                    <button class="btn btn-sm btn-primary" [disabled]="busyId===t.id" (click)="saveUpdate(t)">
                      <span class="spinner" *ngIf="busyId===t.id"></span>Save
                    </button>
                    <button class="btn btn-sm" (click)="editing=null">Cancel</button>
                  </div>
                </div>
              </ng-template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>`,
  styles: [`.how-to { display:flex;gap:16px;align-items:flex-start; } .editing td { background:var(--primary-soft,#eff6ff)!important; } .select-sm { font-size:12px;padding:3px 6px; }`],
})
export class TicketsComponent implements OnInit {
  view: 'mine' | 'org' = 'mine';
  statusTabs = ['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
  statusFilter = 'OPEN';
  orgFilter = 'OPEN';

  myTickets: TicketDto[] = [];
  orgTickets: TicketDto[] = [];
  loading = true;
  notice = '';

  editing: number | null = null;
  editStatus = 'RESOLVED';
  editResolution = '';
  busyId: number | null = null;

  constructor(private http: HttpClient, public auth: AuthService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    const mine$ = this.http.get<ApiResponse<TicketDto[]>>('/api/tickets/my').pipe(map(r => r.data ?? []));
    const org$  = this.auth.canApprove
        ? this.http.get<ApiResponse<TicketDto[]>>('/api/tickets').pipe(map(r => r.data ?? []))
        : null;
    if (org$) {
      forkJoin({ mine: mine$, org: org$ }).subscribe({
        next: d => { this.myTickets = d.mine; this.orgTickets = d.org; this.loading = false; },
        error: () => { this.loading = false; },
      });
    } else {
      mine$.subscribe({ next: t => { this.myTickets = t; this.loading = false; }, error: () => { this.loading = false; } });
    }
  }

  get openCount(): number { return this.orgTickets.filter(t => t.status === 'OPEN').length; }

  get filteredMine(): TicketDto[] {
    return this.statusFilter === 'ALL' ? this.myTickets : this.myTickets.filter(t => t.status === this.statusFilter);
  }

  get filteredOrg(): TicketDto[] {
    return this.orgFilter === 'ALL' ? this.orgTickets : this.orgTickets.filter(t => t.status === this.orgFilter);
  }

  startEdit(t: TicketDto): void {
    this.editing = t.id; this.editStatus = 'RESOLVED'; this.editResolution = '';
  }

  quickUpdate(t: TicketDto, status: string): void {
    this.doUpdate(t, status, null);
  }

  saveUpdate(t: TicketDto): void {
    this.doUpdate(t, this.editStatus, this.editResolution);
  }

  private doUpdate(t: TicketDto, status: string, resolution: string | null): void {
    this.busyId = t.id;
    this.http.patch<ApiResponse<TicketDto>>(`/api/tickets/${t.id}`, { status, resolution })
      .pipe(map(r => r.data!))
      .subscribe({
        next: updated => {
          this.busyId = null; this.editing = null;
          const idx = this.orgTickets.findIndex(x => x.id === t.id);
          if (idx >= 0) this.orgTickets[idx] = updated;
          const mi = this.myTickets.findIndex(x => x.id === t.id);
          if (mi >= 0) this.myTickets[mi] = updated;
          this.notice = `Ticket #${t.id} updated to ${updated.status}.`;
        },
        error: e => { this.busyId = null; alert(apiErrorMessage(e, "Couldn't update ticket.")); },
      });
  }

  prettyCategory(c: string): string {
    return { LEAVE: 'Leave', ATTENDANCE: 'Attendance', PAYROLL: 'Payroll', IT: 'IT', HR_POLICY: 'HR Policy', GENERAL: 'General' }[c] ?? c;
  }
  prettyStatus(s: string): string {
    return { OPEN: 'Open', IN_PROGRESS: 'In Progress', RESOLVED: 'Resolved', CLOSED: 'Closed' }[s] ?? s;
  }
  priClass(p: string): string { return { HIGH: 'Rejected', MEDIUM: 'Pending', LOW: 'Approved' }[p] ?? ''; }
  statusClass(s: string): string { return { OPEN: 'Pending', IN_PROGRESS: 'Leave', RESOLVED: 'Approved', CLOSED: '' }[s] ?? ''; }
}
