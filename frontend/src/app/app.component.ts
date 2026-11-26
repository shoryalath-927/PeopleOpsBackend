import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { DataService } from './core/data.service';
import { navFor } from './layout/sidebar.component';
import { AuthService } from './core/auth.service';
import { Chat } from './core/models';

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
  </div>`,
})
export class AppComponent {
  @ViewChild('paletteInput') paletteInput?: ElementRef<HTMLInputElement>;
  paletteOpen = false;
  query = '';
  private chats: Chat[] = [];

  authPage = true;

  constructor(private router: Router, private data: DataService, private auth: AuthService) {
    data.chats$.subscribe(c => (this.chats = c));

    // Refresh role + permissions from server on every page load so stale localStorage sessions
    // always reflect the current DB role (e.g. after a role change or first registration).
    if (auth.isLoggedIn) {
      auth.loadMe().subscribe({ error: () => {} });
    }

    router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(e => {
      const url = (e as NavigationEnd).urlAfterRedirects;
      this.authPage = ['/login', '/register', '/onboard'].some(p => url.startsWith(p));
      if (this.authPage) this.paletteOpen = false;
    });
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
