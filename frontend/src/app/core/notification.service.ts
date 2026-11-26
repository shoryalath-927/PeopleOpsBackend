import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subject, interval, Subscription } from 'rxjs';
import { switchMap, startWith } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { ApiResponse } from './auth.service';

export interface AppNotification {
  id: number;
  type: string;
  title: string;
  body: string;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationService implements OnDestroy {

  /** New notifications emitted to the toast layer. */
  readonly toast$ = new Subject<AppNotification>();

  private seenIds = new Set<number>();
  private pollSub?: Subscription;

  constructor(private http: HttpClient, private auth: AuthService) {}

  /** Call once after login to begin polling. */
  startPolling(): void {
    this.stopPolling();
    // Immediate check then every 20 seconds.
    this.pollSub = interval(20_000).pipe(startWith(0)).subscribe(() => {
      if (!this.auth.isLoggedIn) return;
      this.http.get<ApiResponse<AppNotification[]>>('/api/notifications')
        .subscribe({
          next: r => {
            const notifications = r.data ?? [];
            const fresh = notifications.filter(n => !this.seenIds.has(n.id));
            if (fresh.length) {
              fresh.forEach(n => { this.seenIds.add(n.id); this.toast$.next(n); });
              // Mark as read on the server so they don't reappear
              this.http.post('/api/notifications/mark-all-read', {}).subscribe({ error: () => {} });
            }
          },
          error: () => {},
        });
    });
  }

  stopPolling(): void {
    this.pollSub?.unsubscribe();
    this.pollSub = undefined;
  }

  /** Show a local toast immediately without a server round-trip. */
  showLocal(type: string, title: string, body: string): void {
    this.toast$.next({ id: Date.now(), type, title, body, createdAt: new Date().toISOString() });
  }

  /** Call on logout so stale IDs don't bleed across sessions. */
  reset(): void {
    this.seenIds.clear();
    this.stopPolling();
  }

  ngOnDestroy(): void { this.stopPolling(); }
}
