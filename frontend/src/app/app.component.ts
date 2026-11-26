import { Component, ElementRef, HostListener, OnInit, ViewChild } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { DataService } from './core/data.service';
import { navFor } from './layout/sidebar.component';
import { AuthService } from './core/auth.service';
import { Chat } from './core/models';
import { AppNotification, NotificationService } from './core/notification.service';

interface PaletteItem { label: string; hint: string; icon: string; run: () => void; }

@Component({
  selector: 'app-root',
  template: `
  <router-outlet *ngIf="authPage"></router-outlet>
  <div class="shell" *ngIf="!authPage">
    <app-sidebar (search)="openPalette()" (newChat)="paletteOpen = false"></app-sidebar>
    <main class="main-panel"><router-outlet></router-outlet></main>
  </div>

  <div class="palette-backdrop" *ngIf="paletteOpen" (click)="paletteOpen = false">
    <div class="palette" (click)="$event.stopPropagation()">
      <div class="palette-input">
        <app-icon name="search"></app-icon>
        <input #paletteInput [(ngModel)]="query" placeholder="Search pages, chats, policies…" (keydown.enter)="runFirst()" />
        <kbd>esc</kbd>
      </div>
      <div class="palette-list">
        <button *ngFor="let i of results" class="palette-item" (click)="i.run(); paletteOpen = false">
          <app-icon [name]="i.icon"></app-icon><span>{{ i.label }}</span><span class="hint">{{ i.hint }}</span>
        </button>
        <div class="empty" *ngIf="!results.length">No matches — press Enter to ask Copilot.</div>
      </div>
    </div>
  </div>

  <!-- Toast notifications -->
  <div class="toast-stack" *ngIf="toasts.length">
    <div class="app-toast" *ngFor="let t of toasts" [ngClass]="toastClass(t.type)" (click)="dismissToast(t)">
      <div class="toast-icon">
        <app-icon [name]="toastIcon(t.type)" [size]="18"></app-icon>
      </div>
      <div class="toast-content">
        <div class="toast-title">{{ t.title }}</div>
        <div class="toast-body">{{ t.body }}</div>
      </div>
      <button class="toast-close"><app-icon name="x" [size]="14"></app-icon></button>
    </div>
  </div>`,
})
export class AppComponent implements OnInit {
  @ViewChild('paletteInput') paletteInput?: ElementRef<HTMLInputElement>;
  paletteOpen = false;
  query = '';
  private chats: Chat[] = [];

  authPage = true;
  toasts: (AppNotification & { _timerId?: any })[] = [];

  constructor(
    private router: Router,
    private data: DataService,
    private auth: AuthService,
    private notificationSvc: NotificationService,
  ) {
    data.chats$.subscribe(c => (this.chats = c));

    if (auth.isLoggedIn) {
      auth.loadMe().subscribe({ error: () => {} });
    }

    router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(e => {
      const url = (e as NavigationEnd).urlAfterRedirects;
      this.authPage = ['/login', '/register', '/onboard'].some(p => url.startsWith(p));
      if (this.authPage) this.paletteOpen = false;
    });
  }

  ngOnInit(): void {
    // Start/stop polling as the session changes (login → start, logout → stop).
    this.auth.session$.subscribe(s => {
      if (s) this.notificationSvc.startPolling();
      else    this.notificationSvc.reset();
    });

    this.notificationSvc.toast$.subscribe(n => {
      const toast = { ...n } as AppNotification & { _timerId?: any };
      this.toasts = [toast, ...this.toasts].slice(0, 5);
      toast._timerId = setTimeout(() => this.dismissToast(toast), 6000);
    });
  }

  dismissToast(t: AppNotification): void {
    clearTimeout((t as any)._timerId);
    this.toasts = this.toasts.filter(x => x !== t);
  }

  toastClass(type: string): string {
    if (type === 'LEAVE_APPROVED' || type === 'TICKET_RESOLVED' || type === 'TICKET_CLOSED') return 'toast-success';
    if (type === 'LEAVE_REJECTED') return 'toast-error';
    if (type === 'TICKET_RAISED' || type === 'LEAVE_APPLIED') return 'toast-info';
    return 'toast-info';
  }

  toastIcon(type: string): string {
    if (type === 'LEAVE_APPROVED' || type === 'LEAVE_APPLIED') return 'checkCircle';
    if (type === 'LEAVE_REJECTED') return 'x';
    if (type === 'TICKET_RAISED') return 'scroll';
    if (type === 'TICKET_RESOLVED' || type === 'TICKET_CLOSED') return 'checkCircle';
    return 'bell';
  }

  get results(): PaletteItem[] {
    const go = (l: string) => () => this.router.navigateByUrl(l);
    const items: PaletteItem[] = [
      { label: 'New chat', hint: '⌘J', icon: 'pencil', run: go('/') },
      ...navFor(this.auth.role).map(n => ({ label: n.label, hint: 'Page', icon: n.icon, run: go(n.link) })),
      ...this.data.policies.map(p => ({ label: `${p.title} ${p.section}`, hint: 'Policy', icon: 'file', run: go('/policies') })),
    ];
    this.chats.forEach(c => items.push({ label: c.title, hint: 'Chat', icon: 'sparkles', run: go('/chat/' + c.id) }));
    const q = this.query.trim().toLowerCase();
    return q ? items.filter(i => i.label.toLowerCase().includes(q)) : items.slice(0, 8);
  }

  openPalette(): void {
    this.query = '';
    this.paletteOpen = true;
    setTimeout(() => this.paletteInput?.nativeElement.focus());
  }

  runFirst(): void {
    const r = this.results;
    if (r.length) r[0].run();
    else if (this.query.trim()) {
      const chat = this.data.startChat(this.query.trim());
      this.router.navigate(['/chat', chat.id]);
    }
    this.paletteOpen = false;
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if (this.authPage) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); this.openPalette(); }
    else if (mod && e.key.toLowerCase() === 'j') { e.preventDefault(); this.paletteOpen = false; this.router.navigateByUrl('/'); }
    else if (e.key === 'Escape') this.paletteOpen = false;
  }
}
