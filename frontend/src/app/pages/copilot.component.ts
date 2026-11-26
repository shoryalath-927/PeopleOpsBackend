import { AfterViewChecked, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService, ApiResponse } from '../core/auth.service';
import { DataService } from '../core/data.service';
import { LeaveApiService } from '../core/leave-api.service';
import { ChatApiService, LiveMessage, LiveSession, LeaveFormData, TicketFormData } from '../core/chat-api.service';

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

              <!-- Interactive leave form — shown instead of chips when AI detects leave intent -->
              <div class="leave-form-card" *ngIf="m === lastMsg && m.leaveForm && !activeSession?.typing">
                <div class="leave-form-title"><app-icon name="calendar" [size]="16"></app-icon>Apply for leave</div>
                <div class="leave-form-fields">
                  <label>
                    Leave type
                    <select [(ngModel)]="lf.code" name="lf_type">
                      <option *ngFor="let t of m.leaveForm.types" [value]="t.code">
                        {{ t.name }} ({{ t.available }} left)
                      </option>
                    </select>
                  </label>
                  <label>
                    Start date
                    <input type="date" [(ngModel)]="lf.start" name="lf_start" [min]="today" />
                  </label>
                  <label>
                    End date
                    <input type="date" [(ngModel)]="lf.end" name="lf_end" [min]="lf.start || today" />
                  </label>
                  <label class="lf-wide">
                    Reason <small>(optional)</small>
                    <input [(ngModel)]="lf.reason" name="lf_reason" placeholder="e.g. Fever, family event" />
                  </label>
                </div>
                <div class="leave-form-actions">
                  <button class="btn btn-primary" [disabled]="submittingLeave" (click)="submitLeaveForm(m)">
                    <span class="spinner" *ngIf="submittingLeave"></span>
                    <app-icon name="checkCircle" [size]="15" *ngIf="!submittingLeave"></app-icon>
                    {{ submittingLeave ? 'Applying…' : 'Apply leave' }}
                  </button>
                  <button class="btn" (click)="m.leaveForm = null; leaveFormError = ''">Dismiss</button>
                  <span class="error" *ngIf="leaveFormError" style="font-size:12px">{{ leaveFormError }}</span>
                </div>
              </div>

              <!-- Interactive ticket form — shown when AI detects ticket intent -->
              <div class="leave-form-card" *ngIf="m === lastMsg && m.ticketForm && !activeSession?.typing">
                <div class="leave-form-title"><app-icon name="help" [size]="16"></app-icon>Raise a support ticket</div>
                <div class="leave-form-fields">
                  <label class="lf-wide">
                    Subject <small>(required)</small>
                    <input [(ngModel)]="tf.subject" name="tf_subject" placeholder="e.g. My attendance on 15 Nov is incorrect" />
                  </label>
                  <label class="lf-wide">
                    Description <small>(required)</small>
                    <textarea [(ngModel)]="tf.description" name="tf_description" rows="3" placeholder="Describe the issue in detail…"></textarea>
                  </label>
                  <label>
                    Category
                    <select [(ngModel)]="tf.category" name="tf_category">
                      <option value="LEAVE">Leave</option>
                      <option value="ATTENDANCE">Attendance</option>
                      <option value="PAYROLL">Payroll</option>
                      <option value="IT">IT</option>
                      <option value="HR_POLICY">HR Policy</option>
                      <option value="GENERAL">General</option>
                    </select>
                  </label>
                  <label>
                    Priority
                    <select [(ngModel)]="tf.priority" name="tf_priority">
                      <option value="HIGH">High</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="LOW">Low</option>
                    </select>
                  </label>
                </div>
                <div class="leave-form-actions">
                  <button class="btn btn-primary" [disabled]="submittingTicket" (click)="submitTicketForm(m)">
                    <span class="spinner" *ngIf="submittingTicket"></span>
                    <app-icon name="checkCircle" [size]="15" *ngIf="!submittingTicket"></app-icon>
                    {{ submittingTicket ? 'Raising…' : 'Raise ticket' }}
                  </button>
                  <button class="btn" (click)="m.ticketForm = null; ticketFormError = ''">Dismiss</button>
                  <span class="error" *ngIf="ticketFormError" style="font-size:12px">{{ ticketFormError }}</span>
                </div>
              </div>

              <!-- Option chips -->
              <div class="option-chips" *ngIf="m === lastMsg && m.options?.length && !activeSession?.typing && !m.leaveForm && !m.ticketForm">
                <button class="option-chip" *ngFor="let opt of m.options" (click)="pickOption(opt)">
                  {{ opt }}
                </button>
              </div>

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
    { label: 'Apply leave', icon: 'plane', tone: 'blue', prompt: 'I want to apply for leave' },
    { label: 'My balance', icon: 'calendar', tone: 'violet', prompt: 'What is my leave balance for this year?' },
    { label: 'Sick tomorrow', icon: 'zap', tone: 'red', prompt: 'I need sick leave for tomorrow' },
    { label: 'Raise a ticket', icon: 'help', tone: 'green', prompt: 'I want to raise a support ticket' },
  ];
  followUps = ['What is my leave balance?', 'Apply leave', 'Show upcoming holidays', 'What are my pending leaves?'];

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
  get today(): string { return new Date().toISOString().slice(0, 10); }

  /** State for the interactive leave form card. */
  lf = { code: '', start: '', end: '', reason: '' };

  private lastMsgId: string | undefined;

  get lastMsg(): Message | undefined {
    const msgs = this.activeSession?.messages ?? [];
    const m = msgs[msgs.length - 1];
    // Build a stable id for this message so we only init forms once
    const msgId = m ? `${this.activeSession?.id}-${msgs.length}` : undefined;
    if (msgId !== this.lastMsgId) {
      this.lastMsgId = msgId;
      if (m?.leaveForm && m.leaveForm.types.length) this.initLeaveForm(m.leaveForm);
      if (m?.ticketForm) this.initTicketForm(m.ticketForm);
    }
    return m;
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

  /** Pre-fill form when a leaveForm message arrives. */
  private initLeaveForm(form: LeaveFormData): void {
    this.lf = {
      code:   form.prefillCode   ?? (form.types[0]?.code ?? ''),
      start:  form.prefillStartDate ?? '',
      end:    form.prefillEndDate   ?? '',
      reason: '',
    };
  }

  /** Pre-fill ticket form when a ticketForm message arrives. */
  private initTicketForm(form: TicketFormData): void {
    this.tf = {
      subject:     form.prefillSubject      ?? '',
      description: form.prefillDescription  ?? '',
      category:    form.prefillCategory     ?? 'GENERAL',
      priority:    form.prefillPriority     ?? 'MEDIUM',
    };
    this.ticketFormError = '';
  }

  submittingLeave = false;
  leaveFormError = '';

  /** State for the interactive ticket form card. */
  tf = { subject: '', description: '', category: 'GENERAL', priority: 'MEDIUM' };
  submittingTicket = false;
  ticketFormError = '';

  /** Submits the interactive leave form DIRECTLY to the REST API — no LLM round-trip. */
  submitLeaveForm(msg: LiveMessage): void {
    if (!this.lf.code || !this.lf.start || !this.lf.end) {
      this.leaveFormError = 'Please fill leave type, start date and end date.';
      return;
    }
    this.leaveFormError = '';
    this.submittingLeave = true;

    this.http.post<any>('/api/leaves/apply', {
      leaveTypeId: msg.leaveForm!.types.find(t => t.code === this.lf.code)?.id ?? 0,
      startDate: this.lf.start,
      endDate: this.lf.end,
      reason: this.lf.reason.trim(),
    }).subscribe({
      next: res => {
        this.submittingLeave = false;
        const leave = res.data;
        const typeName = msg.leaveForm?.types.find(t => t.code === this.lf.code)?.name ?? this.lf.code;
        msg.leaveForm = null;
        // Add a synthetic success assistant message so it appears in the conversation
        this.activeSession?.messages.push({
          role: 'assistant',
          text: `Leave applied successfully! **Request #${leave?.id}** — ${typeName} from **${this.lf.start}** to **${this.lf.end}** (${leave?.days ?? '?'} working day${leave?.days === 1 ? '' : 's'}). Status: **Pending approval**.`,
          options: ['What is my leave balance?', 'Show my pending leaves'],
        });
        this.chatApi.loadHistory();
        this.lastCount = 0;
      },
      error: e => {
        this.submittingLeave = false;
        this.leaveFormError = e.error?.message || 'Could not apply leave. Please try again.';
      },
    });
  }

  /** Submits the interactive ticket form DIRECTLY to the REST API — no LLM round-trip. */
  submitTicketForm(msg: LiveMessage): void {
    if (!this.tf.subject.trim() || !this.tf.description.trim()) {
      this.ticketFormError = 'Please fill in subject and description.';
      return;
    }
    this.ticketFormError = '';
    this.submittingTicket = true;

    this.http.post<any>('/api/tickets', {
      subject: this.tf.subject.trim(),
      description: this.tf.description.trim(),
      category: this.tf.category,
      priority: this.tf.priority,
    }).subscribe({
      next: res => {
        this.submittingTicket = false;
        const ticket = res.data;
        msg.ticketForm = null;
        this.activeSession?.messages.push({
          role: 'assistant',
          text: `Ticket raised successfully! **#${ticket?.id}** — _${this.tf.subject}_ (${this.tf.category} · ${this.tf.priority}). Status: **Open**. Your HR team will respond shortly.`,
          options: ['Show my tickets', 'Raise another ticket'],
        });
        this.chatApi.loadHistory();
        this.lastCount = 0;
      },
      error: e => {
        this.submittingTicket = false;
        this.ticketFormError = e.error?.message || 'Could not raise ticket. Please try again.';
      },
    });
  }

  confirm(): void {
    // Include the pending action summary so the AI can re-execute even if its in-memory
    // session was reset (e.g. after a backend restart between the request and the confirm).
    const summary = this.lastMsg?.pendingAction;
    this.ask(summary ? `confirm — ${summary}` : 'confirm');
  }

  cancelAction(): void { this.ask('cancel'); }

  /** Called when user clicks one of the option chips. */
  pickOption(option: string): void {
    const confirmLabels = new Set(['Confirm', 'Yes, proceed']);
    const cancelLabels  = new Set(['Cancel', 'No, cancel']);

    if (confirmLabels.has(option)) { this.confirm(); return; }
    if (cancelLabels.has(option))  { this.ask('cancel'); return; }

    // For all other options (leave type names, day counts, etc.) — send as-is;
    // the AI reads it from context and continues the conversation.
    this.ask(option);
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
