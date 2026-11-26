import { Component } from '@angular/core';
import { DataService } from '../core/data.service';

@Component({
  selector: 'app-audit',
  template: `
  <div class="page">
    <div class="page-head"><div><h2>Audit Log</h2><p>Every Copilot answer and HR action, with the policy it was checked against</p></div></div>
    <div class="card">
      <table class="table">
        <thead><tr><th>ID</th><th>When</th><th>Actor</th><th>Action</th><th>Detail</th></tr></thead>
        <tbody>
          <tr *ngFor="let e of data.audit">
            <td class="mono">{{ e.id }}</td><td class="mono">{{ e.at }}</td><td>{{ e.actor }}</td>
            <td><b>{{ e.action }}</b></td><td class="muted">{{ e.detail }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>`,
})
export class AuditComponent {
  constructor(public data: DataService) {}
}
