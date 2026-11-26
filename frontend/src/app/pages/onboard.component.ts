import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { InvitationPreview, PeopleApiService } from '../core/people-api.service';

/** /onboard?token=<uuid> — invited employee validates the link, sets name + password, and is logged in. */
@Component({
  selector: 'app-onboard',
  template: `
  <div class="auth">
    <section class="auth-brand">
      <div class="brand">
        <span class="brand-mark"><app-icon name="sparkles" [size]="18" [stroke]="2.2"></app-icon></span>
        <span class="brand-name">PeopleOps</span>
      </div>
      <div class="auth-pitch">
        <h1 *ngIf="preview">You’re invited to<br /><span>{{ preview.orgName }}.</span></h1>
        <h1 *ngIf="!preview">Join your<br /><span>team’s workspace.</span></h1>
        <p>Set up your account to see your leave, ask HR questions and get answers checked against your company’s policies.</p>
      </div>
      <div class="auth-preview" *ngIf="preview">
        <div class="inv-row"><span>Organisation</span><b>{{ preview.orgName }} <span class="code-chip dark">{{ preview.orgCode }}</span></b></div>
        <div class="inv-row"><span>Role</span><b>{{ pretty(preview.roleName) }}</b></div>
        <div class="inv-row" *ngIf="preview.department"><span>Department</span><b>{{ preview.department }}</b></div>
        <div class="pv-row"><app-icon name="clock" [size]="15"></app-icon>Link expires {{ preview.expiresAt | date:'d MMM, h:mm a' }}</div>
      </div>
    </section>

    <section class="auth-form-wrap">
      <!-- Checking link -->
      <div class="auth-form center" *ngIf="state === 'checking'">
        <span class="spinner dark big"></span>
        <p class="auth-sub">Checking your invitation…</p>
      </div>

      <!-- Bad link -->
      <div class="auth-form center" *ngIf="state === 'invalid'">
        <span class="state-icon danger"><app-icon name="alert" [size]="26"></app-icon></span>
        <h2>Invitation not valid</h2>
        <p class="auth-sub">{{ error }}</p>
        <a class="btn btn-primary auth-submit" routerLink="/login">Go to login</a>
      </div>

      <!-- Form -->
      <form class="auth-form" *ngIf="state === 'ready' && preview" (ngSubmit)="submit()" novalidate>
        <h2>Create your account</h2>
        <p class="auth-sub">Joining as <b>{{ pretty(preview.roleName) }}</b>{{ preview.department ? ' · ' + preview.department : '' }}.</p>

        <div class="auth-error" *ngIf="error" role="alert"><app-icon name="alert" [size]="16"></app-icon>{{ error }}</div>

        <label class="field">
          <span>Work email</span>
          <input [value]="preview.email" disabled />
        </label>

        <label class="field">
          <span>Full name</span>
          <input name="name" [(ngModel)]="name" placeholder="Your full name" autocomplete="name" required />
        </label>

        <label class="field">
          <span>Password</span>
          <div class="pw">
            <input [type]="showPw ? 'text' : 'password'" name="password" [(ngModel)]="password" placeholder="At least 8 characters" autocomplete="new-password" required />
            <button type="button" class="pw-toggle" (click)="showPw = !showPw">{{ showPw ? 'Hide' : 'Show' }}</button>
          </div>
        </label>
        <div class="strength" *ngIf="password">
          <span *ngFor="let i of [1,2,3,4]" [class.on]="i <= strength" [attr.data-level]="strength"></span>
          <em>{{ ['Too short', 'Weak', 'Okay', 'Good', 'Strong'][strength] }}</em>
        </div>

        <label class="field">
          <span>Confirm password</span>
          <input [type]="showPw ? 'text' : 'password'" name="confirm" [(ngModel)]="confirm" autocomplete="new-password" required />
        </label>

        <button class="btn btn-primary auth-submit" type="submit" [disabled]="loading">
          <span class="spinner" *ngIf="loading"></span>{{ loading ? 'Setting up…' : 'Join ' + preview.orgName }}
        </button>
        <p class="auth-switch">Already have an account? <a routerLink="/login">Log in</a></p>
      </form>
    </section>
  </div>`,
})
export class OnboardComponent implements OnInit {
  state: 'checking' | 'ready' | 'invalid' = 'checking';
  preview?: InvitationPreview;
  token = '';
  name = '';
  password = '';
  confirm = '';
  showPw = false;
  loading = false;
  error = '';

  constructor(private route: ActivatedRoute, private router: Router, private people: PeopleApiService, private auth: AuthService) {}

  ngOnInit(): void {
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';
    if (!this.token) {
      this.fail('This link is missing its invitation token. Open the link from your email again.');
      return;
    }
    // Someone else may be signed in on this browser — the invite is for a new account.
    if (this.auth.isLoggedIn) this.auth.logout();

    this.people.validateInvitation(this.token).subscribe({
      next: p => { this.preview = p; this.state = 'ready'; },
      // Backend sends 404 (invalid) / 410 (expired, already accepted); currently surfaced as a generic 500.
      error: () => this.fail('This invitation link is invalid, has expired, or has already been used. Ask your HR team to send a new one.'),
    });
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

  pretty(role: string): string {
    return role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase()).replace('Hr ', 'HR ').replace(/^Ceo$|^Vp$/, m => m.toUpperCase());
  }

  submit(): void {
    if (!this.name.trim()) { this.error = 'Enter your full name.'; return; }
    if (this.password.length < 8) { this.error = 'Use at least 8 characters for your password.'; return; }
    if (this.password !== this.confirm) { this.error = 'Passwords don’t match.'; return; }
    this.error = '';
    this.loading = true;
    this.auth.acceptInvitation({ token: this.token, name: this.name.trim(), password: this.password }, this.preview?.orgName)
      .subscribe({
        next: () => this.router.navigateByUrl('/'),
        error: (e: Error) => { this.loading = false; this.error = e.message; },
      });
  }

  private fail(msg: string): void {
    this.state = 'invalid';
    this.error = msg;
  }
}
