import { AfterViewChecked, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService, ApiResponse } from '../core/auth.service';
import { DataService } from '../core/data.service';
import { LeaveApiService } from '../core/leave-api.service';
import { ChatApiService, LiveMessage, LiveSession } from '../core/chat-api.service';

type Message = LiveMessage;
type Session = LiveSession;

@Component({
  selector: 'app-copilot',
  template: `
  <div class="copilot">
    <header class="topbar">
      <span class="version">PeopleOps Copilot v1.0</span>
      <span class="live-pill"><span class="dot"></span>AI live</span>
    </header>

    <!-- Home -->
    <section class="hero" *ngIf="!activeSession">
      <h1>Ask HR anything,<br /><span class="muted">act in one click.</span></h1>
      <p class="lede">Hi {{ firstName }} — ask about leave, holidays, or policy. I can apply leave, check balances, and approve requests directly.</p>
      <div class="chips">
        <button class="chip" *ngFor="let s of starters" (click)="ask(s.prompt)">
          <span class="chip-icon" [ngClass]="s.tone"><app-icon [name]="s.icon"></app-icon></span>{{ s.label }}
        </button>
      </div>
    </section>

    <!-- Thread -->
    <div class="thread-wrap" *ngIf="activeSession">
      <div class="thread" #thread>
        <ng-container *ngFor="let m of activeSession.messages">
          <div class="msg user" *ngIf="m.role === 'user'">
            <div class="bubble">{{ m.text }}</div>
          </div>

          <div class="msg assistant" *ngIf="m.role === 'assistant'">
            <span class="assistant-mark"><app-icon name="sparkles" [size]="16"></app-icon></span>
            <div class="assistant-body">
              <div class="answer card">
                <p [innerHTML]="m.text | md"></p>
              </div>

              <!-- Option chips — shown only on the last message -->
              <div class="option-chips" *ngIf="m === lastMsg && m.options?.length && !activeSession?.typing">
                <button class="option-chip" *ngFor="let opt of m.options" (click)="pickOption(opt)">
                  {{ opt }}
                </button>
              </div>

              <!-- Confirmation prompt (shown when requiresConfirmation and options are chips) -->
              <div class="action-meta" *ngIf="m.requiresConfirmation && m === lastMsg">
                <span class="logged"><app-icon name="lock" [size]="13"></app-icon>Action will be logged to Audit Trail</span>
              </div>
            </div>
          </div>
        </ng-container>

        <div class="msg assistant" *ngIf="activeSession.typing">
          <span class="assistant-mark"><app-icon name="sparkles" [size]="16"></app-icon></span>
          <div class="typing"><span></span><span></span><span></span></div>
        </div>
      </div>

      <aside class="rail">
        <div class="card rail-card">
          <div class="eyebrow">Leave balance {{ year }}</div>
          <div class="rail-title" *ngIf="balanceLoading"><span class="spinner dark" style="width:14px;height:14px"></span></div>
          <ng-container *ngIf="!balanceLoading">
            <div class="bal" *ngFor="let b of balances">
              <div class="bal-row"><strong>{{ b.name }}</strong><span>{{ b.used }}/{{ b.quota }} used</span></div>
              <div class="bar"><span [style.width.%]="b.used / b.quota * 100"></span></div>
              <div class="bal-note">{{ b.available }} left</div>
            </div>
          </ng-container>
        </div>
        <div class="card rail-card">
          <div class="eyebrow">Upcoming holidays</div>
          <div class="rail-title">{{ orgName }}</div>
          <div class="holiday" *ngFor="let h of upcomingHolidays">
            <span class="date-chip"><b>{{ h.date | date:'dd' }}</b>{{ h.date | date:'MMM' }}</span>
            <div><div class="h-name">{{ h.name }}</div><div class="h-sub">{{ h.date | date:'d MMM y' }}</div></div>
          </div>
          <div class="empty-row" *ngIf="!upcomingHolidays.length && !balanceLoading">No upcoming holidays.</div>
        </div>
      </aside>
    </div>

    <!-- Composer -->
    <div class="composer-wrap">
      <div class="suggestions" *ngIf="activeSession">
        <button class="pill" *ngFor="let s of followUps" (click)="ask(s)">{{ s }}</button>
      </div>
      <form class="composer" (ngSubmit)="submit()">
        <textarea [(ngModel)]="draft" name="draft" rows="1" (keydown.enter)="onEnter($event)"
          [placeholder]="pendingConfirmation ? 'Type confirm or cancel…' : 'Ask about leave, holidays, policy…'"></textarea>
        <div class="composer-bar">
          <button type="button" class="ghost-btn"><app-icon name="sliders" [size]="16"></app-icon>Tools</button>
          <button type="button" class="ghost-btn"><app-icon name="shield" [size]="16"></app-icon>Cited answers only</button>
          <span class="grow"></span>
          <button type="submit" class="send" [disabled]="!draft.trim() || (activeSession?.typing ?? false)">
            <app-icon name="arrowUp" [size]="18" [stroke]="2.2"></app-icon>
          </button>
        </div>
      </form>
      <div class="disclaimer">Copilot answers are grounded in company policy and your HR data. All actions are logged.</div>
    </div>

    <!-- Up-next toasts (home only) -->
    <div class="toasts" *ngIf="!activeSession">
      <div class="toast" *ngFor="let r of data.reminders">
        <app-icon name="bell" [size]="18"></app-icon>
        <div class="grow">
          <div class="toast-label">{{ r.label }}</div>
          <div class="toast-title">{{ r.title }}</div>
          <div class="toast-actions">
            <button class="toast-btn" [routerLink]="r.link">{{ r.cta }}</button>
            <button class="toast-btn" (click)="data.dismissReminder(r.id)">Dismiss</button>
          </div>
        </div>
      </div>
    </div>
  </div>`,
})
export class CopilotComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('thread') thread?: ElementRef<HTMLDivElement>;

  draft = '';
  activeSession?: Session;
  private lastCount = 0;
  private subs = new Subscription();

  year = new Date().getFullYear();
  balanceLoading = true;
  balances: { name: string; used: number; quota: number; available: number }[] = [];
  upcomingHolidays: { date: string; name: string }[] = [];

  starters = [
    { label: 'Apply leave', icon: 'plane', tone: 'blue', prompt: 'I want to apply for earned leave from Dec 24 to Dec 31. Can you help?' },
    { label: 'My balance', icon: 'calendar', tone: 'violet', prompt: 'What is my leave balance for this year?' },
    { label: 'Sick tomorrow', icon: 'zap', tone: 'red', prompt: 'Apply sick leave for tomorrow' },
    { label: 'Policy question', icon: 'help', tone: 'green', prompt: 'What are the carry-forward rules for earned leave?' },
  ];
  followUps = ['What is my leave balance?', 'Show upcoming holidays', 'Apply sick leave for tomorrow', 'What are my pending leaves?'];

  constructor(
    public data: DataService,
    public auth: AuthService,
    private http: HttpClient,
    private leaveApi: LeaveApiService,
    private chatApi: ChatApiService,
    private route: ActivatedRoute,
    private router: Router,
  ) {}

  get firstName(): string { return (this.auth.session?.name || 'there').split(/\s+/)[0]; }
  get orgName(): string { return this.auth.session?.orgName || 'Company'; }
  get pendingConfirmation(): boolean { return !!this.lastMsg?.requiresConfirmation; }

  get lastMsg(): Message | undefined {
    const msgs = this.activeSession?.messages ?? [];
    return msgs[msgs.length - 1];
  }

  ngOnInit(): void {
    this.loadSidebarData();
    this.subs.add(this.route.paramMap.subscribe(p => {
      const id = p.get('id');
      this.lastCount = 0;
      if (!id) {
        this.activeSession = undefined;
        return;
      }
      // Session started in this tab (possibly with a reply still in flight) — reuse the same object.
      const live = this.chatApi.getLive(id);
      if (live) {
        this.activeSession = live;
        return;
      }
      // Otherwise load from DB (page refresh or opening a past chat from the sidebar)
      this.activeSession = { id, title: 'Loading…', messages: [], typing: true };
      this.chatApi.getSession(id).subscribe({
        next: msgs => {
          if (!msgs.length) {
            this.activeSession = undefined;
            this.router.navigateByUrl('/');
            return;
          }
          this.activeSession = this.chatApi.adoptLive(id, msgs);
          this.lastCount = 0;
        },
        error: () => { this.activeSession = undefined; this.router.navigateByUrl('/'); },
      });
    }));
  }

  ngAfterViewChecked(): void {
    const el = this.thread?.nativeElement;
    const count = (this.activeSession?.messages.length ?? 0) + (this.activeSession?.typing ? 1 : 0);
    if (el && count !== this.lastCount) {
      el.scrollTop = el.scrollHeight;
      this.lastCount = count;
    }
  }

  ngOnDestroy(): void { this.subs.unsubscribe(); }

  onEnter(e: Event): void {
    const ke = e as KeyboardEvent;
    if (!ke.shiftKey) { ke.preventDefault(); this.submit(); }
  }

  submit(): void { this.ask(this.draft); }

  ask(text: string): void {
    const t = text.trim();
    if (!t) return;
    this.draft = '';

    if (this.activeSession?.typing) return;   // one request at a time per chat

    const isNew = !this.activeSession;
    const session = this.activeSession ?? this.chatApi.createLive(t);
    this.activeSession = session;
    this.lastCount = 0;
    // Send first: the session object lives in ChatApiService, so the reply still lands
    // after the route change below recreates this component.
    this.chatApi.send(session, t);
    if (isNew) this.router.navigate(['/chat', session.id]);
  }

  confirm(): void { this.ask('confirm'); }
  cancelAction(): void { this.ask('cancel'); }

  /** Called when user clicks one of the option chips. */
  pickOption(option: string): void {
    // Map friendly chip labels to what the agent expects
    const map: Record<string, string> = {
      'Confirm': 'confirm',
      'Cancel': 'cancel',
      'Yes, proceed': 'confirm',
      'No, cancel': 'cancel',
    };
    this.ask(map[option] ?? option);
  }


  private loadSidebarData(): void {
    this.balanceLoading = true;
    this.leaveApi.types().subscribe({ next: () => {}, error: () => {} });
    this.leaveApi.balances().subscribe({
      next: balances => {
        this.leaveApi.types().subscribe({
          next: types => {
            this.balances = balances.map(b => {
              const t = types.find(t => t.id === b.leaveTypeId);
              return {
                name: t?.name ?? 'Leave',
                used: b.used,
                quota: b.allocated + b.carriedForward,
                available: b.allocated + b.carriedForward - b.used,
              };
            }).filter(b => b.quota > 0).slice(0, 4);
            this.balanceLoading = false;
          },
          error: () => { this.balanceLoading = false; },
        });
      },
      error: () => { this.balanceLoading = false; },
    });

    const today = new Date().toISOString().slice(0, 10);
    this.leaveApi.holidays().subscribe({
      next: h => { this.upcomingHolidays = h.filter(x => x.date >= today).slice(0, 5); },
      error: () => {},
    });
  }
}
