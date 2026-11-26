import { Component } from '@angular/core';
import { DataService } from '../core/data.service';

@Component({
  selector: 'app-policies',
  template: `
  <div class="page">
    <div class="page-head">
      <div><h2>Policy Documents</h2><p>FY 2026–27 · the sources Copilot cites</p></div>
      <div class="search-box"><app-icon name="search" [size]="16"></app-icon><input [(ngModel)]="q" placeholder="Filter policies" /></div>
    </div>
    <div class="policy-grid">
      <div class="card policy" *ngFor="let p of filtered">
        <div class="policy-head"><span class="action-icon"><app-icon name="file" [size]="16"></app-icon></span><span class="tag">{{ p.version }}</span></div>
        <div class="policy-title">{{ p.title }}</div>
        <div class="eyebrow">{{ p.section }}</div>
        <p class="muted">{{ p.summary }}</p>
        <div class="bal-note">Updated {{ p.updated }}</div>
      </div>
    </div>
  </div>`,
})
export class PoliciesComponent {
  q = '';
  constructor(public data: DataService) {}
  get filtered() {
    const q = this.q.toLowerCase();
    return this.data.policies.filter(p => (p.title + p.section + p.summary).toLowerCase().includes(q));
  }
}
