import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/auth.guard';
import { AuthComponent } from './pages/auth.component';
import { CopilotComponent } from './pages/copilot.component';
import { LeaveComponent } from './pages/leave.component';
import { LeaveRequestsComponent } from './pages/leave-requests.component';
import { OnLeaveTodayComponent } from './pages/on-leave-today.component';
import { AttendanceComponent } from './pages/attendance.component';
import { OnboardComponent } from './pages/onboard.component';
import { InvitationsComponent } from './pages/invitations.component';
import { OrgChartComponent } from './pages/org-chart.component';
import { MyTeamComponent } from './pages/my-team.component';
import { EmployeesComponent } from './pages/employees.component';
import { RolesComponent } from './pages/roles.component';
import { TicketsComponent } from './pages/tickets.component';
import { DashboardComponent } from './pages/dashboard.component';
import { AuditComponent } from './pages/audit.component';
import { PoliciesComponent } from './pages/policies.component';

const routes: Routes = [
  { path: 'login', component: AuthComponent, data: { mode: 'login' } },
  { path: 'register', component: AuthComponent, data: { mode: 'register' } },
  { path: 'onboard', component: OnboardComponent },   // public — /onboard?token=<uuid> from the invite email
  {
    path: '',
    canActivateChild: [authGuard],
    children: [
      { path: '', component: CopilotComponent, pathMatch: 'full' },
      { path: 'chat/:id', component: CopilotComponent },

      // ---- Leave (role-based) ----
      { path: 'leaves/my', component: LeaveComponent },                                                        // all roles
      { path: 'leaves/team', component: LeaveRequestsComponent, data: { mode: 'team' }, canActivate: [roleGuard(['MANAGER', 'HR_ADMIN'])] },
      { path: 'leaves/all', component: LeaveRequestsComponent, data: { mode: 'all' }, canActivate: [roleGuard(['HR_ADMIN'])] },
      { path: 'leaves/on-leave-today', component: OnLeaveTodayComponent, canActivate: [roleGuard(['MANAGER', 'HR_ADMIN'])] },
      { path: 'leaves', redirectTo: 'leaves/my', pathMatch: 'full' },
      // old links
      { path: 'leave', redirectTo: 'leaves/my', pathMatch: 'full' },
      { path: 'approvals', redirectTo: 'leaves/team', pathMatch: 'full' },

      // ---- People ----
      { path: 'people/my-team', component: MyTeamComponent },
      { path: 'people/org-chart', component: OrgChartComponent, canActivate: [roleGuard(['MANAGER', 'HR_ADMIN'])] },
      { path: 'people/employees', component: EmployeesComponent, canActivate: [roleGuard(['HR_ADMIN'])] },
      { path: 'people/roles', component: RolesComponent, canActivate: [roleGuard(['HR_ADMIN'])] },
      { path: 'people/invitations', component: InvitationsComponent, canActivate: [roleGuard(['MANAGER', 'HR_ADMIN'])] },
      { path: 'people', redirectTo: 'people/my-team', pathMatch: 'full' },

      { path: 'tickets', component: TicketsComponent },
      { path: 'attendance', component: AttendanceComponent },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'audit', component: AuditComponent },
      { path: 'policies', component: PoliciesComponent },
    ],
  },
  { path: '**', redirectTo: '' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { useHash: true })],
  exports: [RouterModule],
})
export class AppRoutingModule {}
