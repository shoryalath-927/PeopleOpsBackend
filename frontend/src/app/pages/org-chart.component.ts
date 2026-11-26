import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { apiErrorMessage } from '../core/api-error';
import { HierarchyNode, PeopleApiService } from '../core/people-api.service';

export const prettyRole = (role: string): string =>
  (role || '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
    .replace(/^Hr /, 'HR ').replace(/^(Ceo|Vp)$/, m => m.toUpperCase());

/** One node + its reports, rendered recursively. */
@Component({
  selector: 'app-org-node',
  template: `
  <div class="org-card" [class.me]="node.id === selfId" [class.match]="matches(node)" [class.dim]="query && !matches(node)" [class.inactive]="!node.active">
    <span class="avatar sm" [attr.data-role]="node.roleName">{{ initials(node.name) }}</span>
    <div class="org-meta">
      <div class="org-name">{{ node.name }}<span class="you" *ngIf="node.id === selfId">You</span></div>
      <div class="org-role">{{ pretty(node.roleName) }}{{ node.department ? ' · ' + node.department : '' }}</div>
    </div>
    <button class="org-toggle" *ngIf="node.reports?.length" (click)="toggle.emit(node.id)" [title]="isCollapsed(node.id) ? 'Expand' : 'Collapse'">
      {{ isCollapsed(node.id) ? '+' + countAll(node) : '−' }}
    </button>
  </div>
  <ul *ngIf="node.reports?.length && !isCollapsed(node.id)">
    <li *ngFor="let child of node.reports">
      <app-org-node [node]="child" [selfId]="selfId" [query]="query" [collapsed]="collapsed" (toggle)="toggle.emit($event)"></app-org-node>
    </li>
  </ul>`,
})
export class OrgNodeComponent {
  @Input() node!: HierarchyNode;
  @Input() selfId?: number;
  @Input() query = '';
  @Input() collapsed = new Set<number>();
  @Output() toggle = new EventEmitter<number>();

  pretty = prettyRole;
  isCollapsed(id: number): boolean { return this.collapsed.has(id); }
  countAll(n: HierarchyNode): number { return (n.reports ?? []).reduce((s, c) => s + 1 + this.countAll(c), 0); }
  initials(n: string): string { return n.split(/\s+/).filter(Boolean).map(p => p[0]).join('').slice(0, 2).toUpperCase(); }

  matches(n: HierarchyNode): boolean {
    const q = this.query.trim().toLowerCase();
    return !!q && [n.name, n.email, n.roleName, n.department ?? ''].some(v => v.toLowerCase().includes(q));
  }
}

/** /people/org-chart (HR_ADMIN, MANAGER) — GET /api/employees/hierarchy. */
@Component({
  selector: 'app-org-chart',
  template: `
  <div class="page">
    <div class="page-head">
      <div><h2>Org Chart</h2><p *ngIf="!loading && !loadError">{{ total }} people · {{ depth }} level{{ depth === 1 ? '' : 's' }} · CEO → VP / Director → Manager → Team</p></div>
      <div class="filters">
        <div class="search-box"><app-icon name="search" [size]="16"></app-icon><input [(ngModel)]="query" placeholder="Find a person, role or team" /></div>
        <button class="btn" (click)="expandAll()">Expand all</button>
        <button class="btn" (click)="collapseBelow(1)">Collapse</button>
      </div>
    </div>

    <div class="card state" *ngIf="loading"><span class="spinner dark"></span>Loading org chart…</div>
    <div class="card state error-state" *ngIf="loadError"><app-icon name="alert" [size]="18"></app-icon>{{ loadError }}<button class="btn" (click)="load()">Retry</button></div>
    <div class="card state" *ngIf="!loading && !loadError && !roots.length">
      <app-icon name="users" [size]="18"></app-icon>No one in the org chart yet. Invite your CEO first, then the people who report to them.
      <a class="btn" routerLink="/people/invitations">Invite</a>
    </div>

    <div class="card state" *ngIf="!loading && query && !matchCount"><app-icon name="search" [size]="18"></app-icon>No one matches “{{ query }}”.</div>

    <div class="card org-canvas" *ngIf="!loading && !loadError && roots.length">
      <ul class="org-tree">
        <li *ngFor="let r of roots">
          <app-org-node [node]="r" [selfId]="selfId" [query]="query" [collapsed]="collapsed" (toggle)="toggle($event)"></app-org-node>
        </li>
      </ul>
    </div>

    <div class="org-legend" *ngIf="!loading && roots.length">
      <span *ngFor="let r of legend"><i class="avatar xs" [attr.data-role]="r"></i>{{ pretty(r) }}</span>
    </div>
  </div>`,
})
export class OrgChartComponent implements OnInit {
  roots: HierarchyNode[] = [];
  loading = true;
  loadError = '';
  query = '';
  collapsed = new Set<number>();
  pretty = prettyRole;
  legend = ['CEO', 'VP', 'DIRECTOR', 'HR_ADMIN', 'MANAGER', 'TEAM_LEAD', 'EMPLOYEE'];

  constructor(private people: PeopleApiService, private auth: AuthService) {}

  get selfId(): number | undefined { return this.auth.session?.employeeId; }

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.loadError = '';
    this.people.hierarchy().subscribe({
      next: roots => {
        this.roots = roots;
        this.loading = false;
        if (this.total > 40) this.collapseBelow(2); // keep big orgs readable
      },
      error: e => { this.loadError = apiErrorMessage(e, 'Couldn’t load the org chart.'); this.loading = false; },
    });
  }

  private walk(fn: (n: HierarchyNode, level: number) => void): void {
    const go = (n: HierarchyNode, l: number) => { fn(n, l); (n.reports ?? []).forEach(c => go(c, l + 1)); };
    this.roots.forEach(r => go(r, 1));
  }

  get total(): number { let n = 0; this.walk(() => n++); return n; }
  get depth(): number { let d = 0; this.walk((_, l) => (d = Math.max(d, l))); return d; }

  get matchCount(): number {
    const q = this.query.trim().toLowerCase();
    let n = 0;
    this.walk(x => { if ([x.name, x.email, x.roleName, x.department ?? ''].some(v => v.toLowerCase().includes(q))) n++; });
    return n;
  }

  toggle(id: number): void {
    const next = new Set(this.collapsed);
    next.has(id) ? next.delete(id) : next.add(id);
    this.collapsed = next;
  }

  expandAll(): void { this.collapsed = new Set(); }

  collapseBelow(level: number): void {
    const next = new Set<number>();
    this.walk((n, l) => { if (l >= level && n.reports?.length) next.add(n.id); });
    this.collapsed = next;
  }
}
