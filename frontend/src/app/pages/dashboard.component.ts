import { Component } from '@angular/core';
import { DataService } from '../core/data.service';

@Component({
  selector: 'app-dashboard',
  template: `
  <div class="page">
    <div class="page-head"><div><h2>Dashboard</h2><p>Engineering · Bangalore · week of 23 Nov 2026</p></div></div>
    <div class="stat-grid">
      <div class="card stat"><div class="eyebrow">Headcount</div><div class="stat-value">48</div><div class="bal-note">+2 joined this month</div></div>
      <div class="card stat"><div class="eyebrow">In office today</div><div class="stat-value">39<small> / 48</small></div><div class="bal-note">81% attendance</div></div>
      <div class="card stat"><div class="eyebrow">On leave today</div><div class="stat-value">3</div><div class="bal-note">Karan, Meera, Dev</div></div>
      <div class="card stat"><div class="eyebrow">Pending approvals</div><div class="stat-value">{{ data.pendingApprovals }}</div><div class="bal-note">Oldest 2 days</div></div>
    </div>
    <div class="two-col">
      <div class="card">
        <div class="card-title">Leave taken by type (team, 2026)</div>
        <div class="hbar" *ngFor="let b of byType">
          <span class="hbar-label">{{ b.label }}</span>
          <div class="bar"><span [style.width.%]="b.value / 220 * 100"></span></div>
          <span class="hbar-val">{{ b.value }}</span>
        </div>
      </div>
      <div class="card">
        <div class="card-title">Copilot this month</div>
        <div class="kv"><span>Questions answered</span><b>312</b></div>
        <div class="kv"><span>Leave applied via Copilot</span><b>41</b></div>
        <div class="kv"><span>Blocked by policy check</span><b>6</b></div>
        <div class="kv"><span>Attrition risk · Engineering</span><b class="ok">Low 12%</b></div>
      </div>
    </div>
  </div>`,
})
export class DashboardComponent {
  byType = [{ label: 'Casual', value: 214 }, { label: 'Earned', value: 176 }, { label: 'Sick', value: 88 }];
  constructor(public data: DataService) {}
}
