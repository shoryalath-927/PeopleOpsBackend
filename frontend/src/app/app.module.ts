import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { HTTP_INTERCEPTORS, HttpClientModule } from '@angular/common/http';
import { AuthInterceptor } from './core/auth.interceptor';
import { AuthComponent } from './pages/auth.component';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { IconComponent } from './shared/icon.component';
import { MdPipe } from './shared/md.pipe';
import { SidebarComponent } from './layout/sidebar.component';
import { CopilotComponent } from './pages/copilot.component';
import { LeaveComponent } from './pages/leave.component';
import { AttendanceComponent } from './pages/attendance.component';
import { LeaveRequestsComponent } from './pages/leave-requests.component';
import { OnLeaveTodayComponent } from './pages/on-leave-today.component';
import { DashboardComponent } from './pages/dashboard.component';
import { AuditComponent } from './pages/audit.component';
import { PoliciesComponent } from './pages/policies.component';
import { OnboardComponent } from './pages/onboard.component';
import { InvitationsComponent } from './pages/invitations.component';
import { OrgChartComponent, OrgNodeComponent } from './pages/org-chart.component';
import { MyTeamComponent } from './pages/my-team.component';
import { EmployeesComponent } from './pages/employees.component';
import { RolesComponent } from './pages/roles.component';
import { TicketsComponent } from './pages/tickets.component';

@NgModule({
  declarations: [
    AppComponent,
    IconComponent,
    MdPipe,
    SidebarComponent,
    CopilotComponent,
    LeaveComponent,
    AttendanceComponent,
    LeaveRequestsComponent,
    OnLeaveTodayComponent,
    DashboardComponent,
    AuditComponent,
    PoliciesComponent,
    AuthComponent,
    OnboardComponent,
    InvitationsComponent,
    OrgChartComponent,
    OrgNodeComponent,
    MyTeamComponent,
    EmployeesComponent,
    RolesComponent,
    TicketsComponent,
  ],
  imports: [BrowserModule, FormsModule, HttpClientModule, AppRoutingModule],
  providers: [{ provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }],
  bootstrap: [AppComponent],
})
export class AppModule {}
