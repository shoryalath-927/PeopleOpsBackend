import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../core/auth.service';

type Mode = 'login' | 'register';

@Component({
  selector: 'app-auth',
  template: `
  <div class="auth">
    <!-- Brand panel -->
    <section class="auth-brand">
      <div class="brand">
        <span class="brand-mark"><app-icon name="sparkles" [size]="18" [stroke]="2.2"></app-icon></span>
        <span class="brand-name">PeopleOps</span>
      </div>

      <div class="auth-pitch">
        <h1>Ask HR anything,<br /><span>apply in one click.</span></h1>
        <p>Leave, attendance and policy answers — every action rules-checked against your company’s policies and logged.</p>
      </div>

      <div class="auth-preview">
        <div class="pv-user">How much Earned leave do I have left?</div>
        <div class="pv-answer">
          <span class="assistant-mark"><app-icon name="sparkles" [size]="14"></app-icon></span>
          <div>
            You have <b>9.5 Earned days</b> left (of 15/yr). 5 can carry into next year.
            <div class="pv-cite"><app-icon name="file" [size]="12"></app-icon>Leave Policy · §6.1</div>
          </div>
        </div>
        <div class="pv-row"><app-icon name="shield" [size]="15"></app-icon>Rules-checked &amp; written to the audit log</div>
      </div>
    </section>

    <!-- Form panel -->
    <section class="auth-form-wrap">
      <form class="auth-form" (ngSubmit)="submit()" #f="ngForm" novalidate>
        <div class="auth-tabs">
          <a routerLink="/login" [class.active]="mode === 'login'">Log in</a>
          <a routerLink="/register" [class.active]="mode === 'register'">Sign up</a>
        </div>

        <h2>{{ mode === 'login' ? 'Welcome back' : 'Create your workspace' }}</h2>
        <p class="auth-sub">{{ mode === 'login'
          ? 'Sign in with your work email to open your Copilot.'
          : 'Set up your organisation — you’ll be its first admin.' }}</p>

        <div class="auth-error" *ngIf="error" role="alert"><app-icon name="alert" [size]="16"></app-icon>{{ error }}</div>

        <ng-container *ngIf="mode === 'register'">
          <div class="field-row">
            <label class="field">
              <span>Organisation name</span>
              <input name="orgName" [(ngModel)]="orgName" (ngModelChange)="suggestCode()" placeholder="Krenai Technologies" required autocomplete="organization" />
            </label>
            <label class="field code">
              <span>Org code</span>
              <input name="orgCode" [(ngModel)]="orgCode" (ngModelChange)="codeEdited = true; orgCode = clean($event)" placeholder="KRENAI" required maxlength="10" />
            </label>
          </div>
          <div class="hint">Your team joins with the org code. Employee IDs start at {{ (orgCode || 'CODE') }}-001.</div>

          <label class="field">
            <span>Your name</span>
            <input name="empName" [(ngModel)]="empName" placeholder="Priya Sharma" required autocomplete="name" />
          </label>
        </ng-container>

        <label class="field">
          <span>Work email</span>
          <input type="email" name="email" [(ngModel)]="email" placeholder="you@company.com" required email autocomplete="email" />
        </label>

        <label class="field">
          <span class="label-row">Password
            <a *ngIf="mode === 'login'" class="link" href="mailto:hr@company.com">Forgot?</a>
          </span>
          <div class="pw">
            <input [type]="showPw ? 'text' : 'password'" name="password" [(ngModel)]="password" required
              [attr.minlength]="mode === 'register' ? 8 : null" placeholder="••••••••"
              [autocomplete]="mode === 'login' ? 'current-password' : 'new-password'" />
            <button type="button" class="pw-toggle" (click)="showPw = !showPw">{{ showPw ? 'Hide' : 'Show' }}</button>
          </div>
        </label>
        <div class="strength" *ngIf="mode === 'register' && password">
          <span *ngFor="let i of [1,2,3,4]" [class.on]="i <= strength" [attr.data-level]="strength"></span>
          <em>{{ strengthLabel }}</em>
        </div>

        <button class="btn btn-primary auth-submit" type="submit" [disabled]="loading">
          <span class="spinner" *ngIf="loading"></span>
          {{ loading ? (mode === 'login' ? 'Signing in…' : 'Creating workspace…') : (mode === 'login' ? 'Log in' : 'Create account') }}
        </button>

        <p class="auth-switch" *ngIf="mode === 'login'">New to PeopleOps? <a routerLink="/register">Create a workspace</a></p>
        <p class="auth-switch" *ngIf="mode === 'register'">Already have an account? <a routerLink="/login">Log in</a></p>

        <p class="auth-legal"><app-icon name="lock" [size]="12"></app-icon>Encrypted in transit · sessions expire automatically</p>
      </form>
    </section>
  </div>`,
})
export class AuthComponent implements OnInit {
  mode: Mode = 'login';
  orgName = '';
  orgCode = '';
  empName = '';
  email = '';
  password = '';
  codeEdited = false;
  showPw = false;
  loading = false;
  error = '';

  constructor(private auth: AuthService, private route: ActivatedRoute, private router: Router) {}

  ngOnInit(): void {
    this.route.data.subscribe(d => {
      this.mode = d['mode'] ?? 'login';
      this.error = '';
    });
  }

  clean(v: string): string {
    return (v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  }

  suggestCode(): void {
    if (!this.codeEdited) this.orgCode = this.clean(this.orgName.split(/\s+/)[0] || '').slice(0, 8);
  }

  get strength(): number {
    const p = this.password;
    let s = 0;
    if (p.length >= 8) s++;
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
    if (/\d/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p) || p.length >= 14) s++;
    return s;
  }

  get strengthLabel(): string {
    return ['Too short', 'Weak', 'Okay', 'Good', 'Strong'][this.strength];
  }

  private validate(): string {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim());
    if (this.mode === 'register') {
      if (!this.orgName.trim()) return 'Enter your organisation name.';
      if (this.orgCode.length < 2) return 'Org code needs at least 2 letters or numbers.';
      if (!this.empName.trim()) return 'Enter your name.';
    }
    if (!emailOk) return 'Enter a valid email address.';
    if (!this.password) return 'Enter your password.';
    if (this.mode === 'register' && this.password.length < 8) return 'Use at least 8 characters for your password.';
    return '';
  }

  submit(): void {
    this.error = this.validate();
    if (this.error || this.loading) return;
    this.loading = true;

    const req$ = this.mode === 'login'
      ? this.auth.login({ email: this.email.trim(), password: this.password })
      : this.auth.register({
          orgName: this.orgName.trim(),
          orgCode: this.orgCode,
          empName: this.empName.trim(),
          email: this.email.trim(),
          password: this.password,
        });

    req$.subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: (e: Error) => { this.error = e.message; this.loading = false; },
    });
  }
}
