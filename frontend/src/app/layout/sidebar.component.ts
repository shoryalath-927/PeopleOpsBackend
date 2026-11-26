import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { LeaveApiService } from '../core/leave-api.service';
import { Router } from '@angular/router';
import { DataService } from '../core/data.service';
import { AuthService } from '../core/auth.service';
import { ChatApiService, ChatSessionDto } from '../core/chat-api.service';
import { Role } from '../core/auth.guard';

export interface NavItem { label: string; icon: string; link: string; roles: Role[]; group: 'leave' | 'people' | 'workspace'; }

const ALL: Role[] = ['EMPLOYEE', 'MANAGER', 'HR_ADMIN'];

/** Every menu item with the roles allowed to see it (mirrors roleGuard on the routes). */
export const NAV: NavItem[] = [
  { label: 'My Leaves', icon: 'calendar', link: '/leaves/my', roles: ALL, group: 'leave' },
  { label: 'Team Requests', icon: 'checks', link: '/leaves/team', roles: ['MANAGER', 'HR_ADMIN'], group: 'leave' },
  { label: 'All Org Leaves', icon: 'users', link: '/leaves/all', roles: ['HR_ADMIN'], group: 'leave' },
  { label: 'On Leave Today', icon: 'plane', link: '/leaves/on-leave-today', roles: ['MANAGER', 'HR_ADMIN'], group: 'leave' },
  { label: 'My Team', icon: 'users', link: '/people/my-team', roles: ALL, group: 'people' },
  { label: 'Org Chart', icon: 'grid', link: '/people/org-chart', roles: ['MANAGER', 'HR_ADMIN'], group: 'people' },
  { label: 'Employees', icon: 'users', link: '/people/employees', roles: ['HR_ADMIN'], group: 'people' },
  { label: 'Roles', icon: 'shield', link: '/people/roles', roles: ['HR_ADMIN'], group: 'people' },
  { label: 'Invitations', icon: 'pencil', link: '/people/invitations', roles: ['MANAGER', 'HR_ADMIN'], group: 'people' },
  { label: 'Attendance', icon: 'clock', link: '/attendance', roles: ALL, group: 'workspace' },
  { label: 'Tickets', icon: 'scroll', link: '/tickets', roles: ALL, group: 'workspace' },
  { label: 'Dashboard', icon: 'grid', link: '/dashboard', roles: ALL, group: 'workspace' },
  { label: 'Audit Log', icon: 'scroll', link: '/audit', roles: ALL, group: 'workspace' },
  { label: 'Policy Documents', icon: 'file', link: '/policies', roles: ALL, group: 'workspace' },
];

/** Menu items visible to a role. */
export const navFor = (role: Role): NavItem[] => NAV.filter(item => item.roles.includes(role));

@Component({
  selector: 'app-sidebar',
  template: `
  <aside class="sidebar" [class.collapsed]="collapsed">
    <div class="brand">
      <span class="brand-mark"><app-icon name="sparkles" [size]="18" [stroke]="2.2"></app-icon></span>
      <span class="brand-name" *ngIf="!collapsed">PeopleOps</span>
      <button class="icon-btn" (click)="collapsed = !collapsed" title="Toggle sidebar"><app-icon name="panel"></app-icon></button>
    </div>

    <ng-container *ngIf="!collapsed">
      <div class="section-title">Chats <span class="count">{{ (chatApi.history$ | async)?.length }}</span></div>

      <a class="nav-item primary" routerLink="/" (click)="newChat.emit()">
        <app-icon name="pencil"></app-icon><span>New chat</span>
        <span class="kbd-group"><kbd>⌘</kbd><kbd>J</kbd></span>
      </a>
      <button class="nav-item" (click)="search.emit()">
        <app-icon name="search"></app-icon><span>Search everything</span>
        <span class="kbd-group"><kbd>⌘</kbd><kbd>K</kbd></span>
      </button>

      <div class="divider"></div>

      <nav>
        <div class="nav-group">Leave</div>
        <a *ngFor="let n of leaveItems" class="nav-item" [routerLink]="n.link" routerLinkActive="active">
          <app-icon [name]="n.icon"></app-icon><span>{{ n.label }}</span>
          <ng-container *ngIf="n.link === '/leaves/team'">
            <span class="badge-count" *ngIf="(leaveApi.pendingToDecide$ | async) as count">{{ count }}</span>
          </ng-container>
        </a>
        <div class="nav-group">People</div>
        <a *ngFor="let n of peopleItems" class="nav-item" [routerLink]="n.link" routerLinkActive="active">
          <app-icon [name]="n.icon"></app-icon><span>{{ n.label }}</span>
        </a>
        <div class="nav-group">Workspace</div>
        <a *ngFor="let n of workspaceItems" class="nav-item" [routerLink]="n.link" routerLinkActive="active">
          <app-icon [name]="n.icon"></app-icon><span>{{ n.label }}</span>
        </a>
      </nav>

      <button class="group-toggle" (click)="todayOpen = !todayOpen">
        <app-icon [name]="todayOpen ? 'chevronDown' : 'chevronRight'" [size]="14"></app-icon> Recent chats
      </button>
      <div class="chat-list" *ngIf="todayOpen">
        <ng-container *ngFor="let c of chatApi.history$ | async">
          <a class="chat-link" [routerLink]="['/chat', c.id]" routerLinkActive="active" [title]="c.title">
            {{ c.title }}
          </a>
        </ng-container>
        <span class="chat-empty" *ngIf="!(chatApi.history$ | async)?.length">No conversations yet</span>
      </div>

      <div class="spacer"></div>

      <button class="nav-item" (click)="search.emit()">
        <app-icon name="help"></app-icon><span>Help &amp; commands</span><span class="count">5</span>
      </button>

      <div class="user-card" *ngIf="auth.session$ | async as s">
        <span class="avatar">{{ initials(s.name) }}</span>
        <div class="user-meta">
          <div class="user-name">{{ s.name }} <app-icon name="shield" [size]="14" class="verified"></app-icon></div>
          <div class="user-sub">{{ s.role || 'Employee' }}{{ s.orgName ? ' · ' + s.orgName : '' }}</div>
        </div>
        <button class="icon-btn" title="Log out" (click)="logout()"><app-icon name="logout"></app-icon></button>
      </div>
    </ng-container>
  </aside>`,
})
export class SidebarComponent implements OnInit {
  @Output() newChat = new EventEmitter<void>();
  @Output() search = new EventEmitter<void>();
  /** Role-filtered menu (getter so it follows login / logout / role changes). */
  get leaveItems(): NavItem[] { return navFor(this.auth.role).filter(n => n.group === 'leave'); }
  get peopleItems(): NavItem[] { return navFor(this.auth.role).filter(n => n.group === 'people'); }
  get workspaceItems(): NavItem[] { return navFor(this.auth.role).filter(n => n.group === 'workspace'); }
  collapsed = false;
  todayOpen = true;
  constructor(
    public data: DataService,
    public auth: AuthService,
    public leaveApi: LeaveApiService,
    public chatApi: ChatApiService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    if (this.auth.canApprove) this.leaveApi.refreshPending(this.auth.session?.employeeId).subscribe({ error: () => {} });
    // Load last 3 chats from DB for the history sidebar
    if (this.auth.isLoggedIn) this.chatApi.loadHistory();
  }

  initials(name: string): string {
    return (name || '?').split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();
  }

  logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
