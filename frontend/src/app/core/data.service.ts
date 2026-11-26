import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import {
  Approval, AttendanceDay, AuditEntry, Chat, ChatMessage, Holiday, LeaveRequest,
  LeaveType, Policy, Reminder, User,
} from './models';

/**
 * In-memory mock backend. Every method here maps to a future `/api/...` call
 * (proxied to http://localhost:8080 via proxy.conf.json).
 */
@Injectable({ providedIn: 'root' })
export class DataService {
  readonly user: User = {
    name: 'Priya Sharma',
    role: 'Employee',
    team: 'Engineering',
    location: 'Bangalore',
    manager: 'Arjun Mehta',
    company: 'Krenai',
  };

  readonly leaveTypes: LeaveType[] = [
    { key: 'casual', name: 'Casual', perYear: 12, used: 7, note: 'Expires 31 Dec 2026' },
    { key: 'sick', name: 'Sick', perYear: 10, used: 2, note: 'No carry-forward' },
    { key: 'earned', name: 'Earned', perYear: 15, used: 5.5, note: '5 can carry to 2027' },
  ];

  readonly holidays: Holiday[] = [
    { date: '2026-11-10', name: 'Diwali · Balipratipada' },
    { date: '2026-12-25', name: 'Christmas' },
    { date: '2027-01-01', name: 'New Year' },
    { date: '2027-01-26', name: 'Republic Day' },
  ];

  readonly policies: Policy[] = [
    { id: 'leave', title: 'Leave Policy', section: '§4.2', version: 'v4.1', updated: 'Oct 2026', summary: 'Entitlements, eligibility and approval flow for casual, sick and earned leave.' },
    { id: 'carry', title: 'Leave Policy', section: '§6.1 Carry-forward', version: 'v4.1', updated: 'Oct 2026', summary: 'Up to 5 earned days carry into the next year; casual leave lapses on 31 Dec.' },
    { id: 'sick', title: 'Leave Policy', section: '§5.3 Medical certificate', version: 'v4.1', updated: 'Oct 2026', summary: 'Sick leave longer than 3 consecutive days needs a medical certificate.' },
    { id: 'holidays', title: 'Holiday List 2026', section: '§1', version: '2026', updated: 'Jan 2026', summary: 'Company holidays for India offices.' },
    { id: 'notice', title: 'Employment Terms', section: '§9 Notice period', version: 'v2.3', updated: 'Apr 2026', summary: 'Notice period is 60 days for confirmed employees, 15 days during probation.' },
    { id: 'attendance', title: 'Attendance Policy', section: '§2 Core hours', version: 'v1.8', updated: 'Jul 2026', summary: 'Core hours 10:30–16:30; more than 3 late marks a month deduct half a casual day.' },
  ];

  readonly attendance: AttendanceDay[] = [
    { date: '2026-11-25', checkIn: '09:48', checkOut: '—', hours: '—', status: 'Present' },
    { date: '2026-11-24', checkIn: '10:41', checkOut: '19:02', hours: '8h 21m', status: 'Late' },
    { date: '2026-11-23', checkIn: '—', checkOut: '—', hours: '—', status: 'Weekend' },
    { date: '2026-11-22', checkIn: '—', checkOut: '—', hours: '—', status: 'Weekend' },
    { date: '2026-11-21', checkIn: '09:55', checkOut: '18:40', hours: '8h 45m', status: 'Present' },
    { date: '2026-11-20', checkIn: '09:31', checkOut: '18:12', hours: '8h 41m', status: 'Present' },
    { date: '2026-11-19', checkIn: '—', checkOut: '—', hours: '—', status: 'Leave' },
    { date: '2026-11-18', checkIn: '10:02', checkOut: '19:15', hours: '9h 13m', status: 'Present' },
    { date: '2026-11-17', checkIn: '10:36', checkOut: '18:58', hours: '8h 22m', status: 'Late' },
  ];

  requests: LeaveRequest[] = [
    { id: 'A-2941', type: 'Sick', from: '2026-11-19', to: '2026-11-19', days: 1, status: 'Pending', approver: 'Arjun Mehta', reason: 'Fever', applied: '2026-11-19' },
    { id: 'A-2810', type: 'Earned', from: '2026-11-09', to: '2026-11-11', days: 2, status: 'Approved', approver: 'Arjun Mehta', reason: 'Diwali at home', applied: '2026-10-28' },
    { id: 'A-2633', type: 'Casual', from: '2026-09-14', to: '2026-09-15', days: 2, status: 'Approved', approver: 'Arjun Mehta', reason: 'Family function', applied: '2026-09-02' },
    { id: 'A-2502', type: 'Casual', from: '2026-08-07', to: '2026-08-07', days: 1, status: 'Rejected', approver: 'Arjun Mehta', reason: 'Personal', applied: '2026-08-06' },
  ];

  approvals: Approval[] = [
    { id: 'P-311', employee: 'Rahul Verma', team: 'Engineering', type: 'Casual', from: '2026-12-01', to: '2026-12-02', days: 2, reason: 'Moving house', status: 'Pending' },
    { id: 'P-312', employee: 'Neha Iyer', team: 'Design', type: 'Earned', from: '2026-12-22', to: '2026-12-31', days: 6, reason: 'Year-end travel', status: 'Pending' },
    { id: 'P-313', employee: 'Karan Malhotra', team: 'Engineering', type: 'Sick', from: '2026-11-24', to: '2026-11-24', days: 1, reason: 'Migraine', status: 'Pending' },
    { id: 'P-314', employee: 'Aisha Khan', team: 'QA', type: 'Casual', from: '2026-11-28', to: '2026-11-28', days: 1, reason: 'Bank work', status: 'Pending' },
  ];

  audit: AuditEntry[] = [
    { id: 'L-9021', at: '2026-11-25 09:48', actor: 'System', action: 'Check-in recorded', detail: 'Bangalore office · badge 4471' },
    { id: 'L-9017', at: '2026-11-19 08:12', actor: 'Priya Sharma', action: 'Leave applied', detail: '#A-2941 Sick · 1 day · Policy §5.1 passed' },
    { id: 'L-8994', at: '2026-11-12 16:30', actor: 'Copilot', action: 'Policy answer', detail: 'Carry-forward question · cited Leave Policy §6.1' },
    { id: 'L-8920', at: '2026-10-29 11:04', actor: 'Arjun Mehta', action: 'Leave approved', detail: '#A-2810 Earned · 2 days' },
  ];

  reminders: Reminder[] = [
    { id: 'r1', label: 'Needs your review', title: '4 leave requests from your team', cta: 'Open approvals', link: '/leaves/team' },
    { id: 'r2', label: 'Expiring 31 Dec', title: '5 casual days will lapse', cta: 'Plan leave', link: '/leaves/my' },
    { id: 'r3', label: 'Up next · 25 Dec', title: 'Christmas holiday', cta: 'View holidays', link: '/leaves/my' },
  ];

  private chatsSubject = new BehaviorSubject<Chat[]>(this.seedChats());
  readonly chats$ = this.chatsSubject.asObservable();

  // ---------- derived ----------

  get available(): number {
    return this.leaveTypes.reduce((s, t) => s + (t.perYear - t.used), 0);
  }

  get pendingApprovals(): number {
    return this.approvals.filter(a => a.status === 'Pending').length;
  }

  upcomingHolidays(from = '2026-11-25'): Holiday[] {
    return this.holidays.filter(h => h.date >= from);
  }

  getChat(id: string): Chat | undefined {
    return this.chatsSubject.value.find(c => c.id === id);
  }

  // ---------- chat ----------

  startChat(text: string): Chat {
    const chat: Chat = {
      id: Math.random().toString(36).slice(2, 9),
      title: text.length > 34 ? text.slice(0, 34) + '…' : text,
      messages: [],
      createdAt: new Date(),
    };
    this.chatsSubject.next([chat, ...this.chatsSubject.value]);
    this.send(chat.id, text);
    return chat;
  }

  send(chatId: string, text: string): void {
    const chat = this.getChat(chatId);
    if (!chat) return;
    chat.messages.push({ role: 'user', text });
    chat.typing = true;
    this.emit();
    setTimeout(() => {
      chat.typing = false;
      chat.messages.push(this.reply(text));
      this.emit();
    }, 900);
  }

  applyLeave(chatId: string, msg: ChatMessage): void {
    if (!msg.action || msg.action.state === 'applied') return;
    const a = msg.action;
    const id = 'A-' + (3000 + this.requests.length);
    this.requests.unshift({
      id, type: a.type, from: a.from, to: a.to, days: a.days, status: 'Pending',
      approver: this.user.manager, reason: 'Applied via Copilot', applied: '2026-11-25',
    });
    const lt = this.leaveTypes.find(t => t.name === a.type);
    if (lt) lt.used += a.days;
    this.log(this.user.name, 'Leave applied', `#${id} ${a.type} · ${a.days} day${a.days > 1 ? 's' : ''} · via Copilot`);
    a.state = 'applied';
    a.requestId = id;
    this.emit();
  }

  decide(approval: Approval, decision: 'Approved' | 'Rejected'): void {
    approval.status = decision;
    this.log(this.user.manager, `Leave ${decision.toLowerCase()}`, `#${approval.id} ${approval.employee} · ${approval.type} · ${approval.days} day(s)`);
  }

  dismissReminder(id: string): void {
    this.reminders = this.reminders.filter(r => r.id !== id);
  }

  private log(actor: string, action: string, detail: string): void {
    this.audit.unshift({ id: 'L-' + (9100 + this.audit.length), at: '2026-11-25 ' + new Date().toTimeString().slice(0, 5), actor, action, detail });
  }

  private emit(): void {
    this.chatsSubject.next([...this.chatsSubject.value]);
  }

  /** Keyword-based mock of the copilot. Replace with POST /api/copilot. */
  private reply(q: string): ChatMessage {
    const t = q.toLowerCase();
    const earned = this.leaveTypes.find(l => l.key === 'earned')!;
    const sick = this.leaveTypes.find(l => l.key === 'sick')!;
    const casual = this.leaveTypes.find(l => l.key === 'casual')!;
    const left = (l: LeaveType) => l.perYear - l.used;

    if (t.includes('sick')) {
      if (/\b([4-9]|\d{2,})\s*days?\b/.test(t)) {
        return {
          role: 'assistant',
          text: 'Sick leave longer than 3 consecutive days needs a medical certificate, so I can’t file this one directly. Upload the certificate and I’ll prepare the request.',
          citations: ['Leave Policy · §5.3'],
          blocked: 'Sick leave > 3 days needs medical certificate · Leave Policy §5.3',
        };
      }
      return {
        role: 'assistant',
        text: `Done the checks — you have **${left(sick)} sick days** left. Tomorrow (Thu, 26 Nov) is a working day, so this uses 1 day.`,
        citations: ['Leave Policy · §5.1'],
        action: {
          type: 'Sick', from: '2026-11-26', to: '2026-11-26', days: 1, state: 'draft',
          note: `1 day counted · Manager: ${this.user.manager}`,
          checks: [`Balance sufficient — ${left(sick)} days available, 1 required`, 'No certificate needed for ≤ 3 days', 'Reporting cover tagged — Rahul Verma auto-notified'],
        },
      };
    }
    if (t.includes('christmas') || t.includes('dec') || t.includes('apply') || t.includes('take')) {
      return {
        role: 'assistant',
        text: `Yes, Priya — you can. You have **${left(earned)} Earned days** left (of ${earned.perYear}/yr). 25 Dec is a company holiday (Christmas), so you only need leave for **24 & 26 Dec** — 2 days.`,
        citations: ['Leave Policy · §4.2', 'Holiday List 2026 · §1', 'Leave Policy · §6.1 Carry-forward'],
        action: {
          type: 'Earned', from: '2026-12-24', to: '2026-12-26', days: 2, state: 'draft',
          note: `2 days counted · 25 Dec auto-excluded (holiday) · Manager: ${this.user.manager}`,
          checks: [`Balance sufficient — ${left(earned)} days available, 2 required`, 'No blackout — year-end week open for Engineering (Bangalore)', 'Reporting cover tagged — Rahul Verma auto-notified'],
        },
      };
    }
    if (t.includes('carry')) {
      return {
        role: 'assistant',
        text: `Up to **5 Earned days** carry into 2027; anything above that is encashed at basic pay. Casual leave doesn’t carry — your **${left(casual)} casual days** lapse on 31 Dec, so plan them soon.`,
        citations: ['Leave Policy · §6.1 Carry-forward'],
      };
    }
    if (t.includes('notice')) {
      return {
        role: 'assistant',
        text: 'Your notice period is **60 days** as a confirmed employee. Unused earned leave can be adjusted against notice with your manager’s approval.',
        citations: ['Employment Terms · §9'],
      };
    }
    if (t.includes('holiday')) {
      const list = this.upcomingHolidays().map(h => `${h.name} (${h.date})`).join(', ');
      return { role: 'assistant', text: `Upcoming holidays for India: ${list}.`, citations: ['Holiday List 2026 · §1'] };
    }
    if (t.includes('balance') || t.includes('leave')) {
      return {
        role: 'assistant',
        text: `You have **${this.available} days** available: ${left(casual)} casual, ${left(sick)} sick and ${left(earned)} earned.`,
        citations: ['Leave Policy · §4.2'],
      };
    }
    if (t.includes('late') || t.includes('attendance')) {
      return {
        role: 'assistant',
        text: 'You have **2 late marks** this month (17 & 24 Nov). A third late mark is fine; from the 4th, half a casual day is deducted.',
        citations: ['Attendance Policy · §2'],
      };
    }
    return {
      role: 'assistant',
      text: 'I can answer from Krenai’s policies and your HR records — try leave balance, holidays, notice period, carry-forward or applying for leave.',
    };
  }

  private seedChats(): Chat[] {
    const mk = (id: string, title: string, q: string, a: string, cit: string[]): Chat => ({
      id, title, createdAt: new Date(),
      messages: [{ role: 'user', text: q }, { role: 'assistant', text: a, citations: cit }],
    });
    return [
      mk('c1', 'Carry-forward rules', 'What are the carry-forward rules?', 'Up to **5 Earned days** carry into 2027; casual leave lapses on 31 Dec.', ['Leave Policy · §6.1 Carry-forward']),
      mk('c2', 'What is my notice period?', 'What is my notice period?', 'Your notice period is **60 days** as a confirmed employee.', ['Employment Terms · §9']),
      mk('c3', 'Diwali leave eligibility', 'Can I take 3 days off around Diwali?', 'Yes — 10 Nov was a holiday, so only 2 Earned days were needed.', ['Leave Policy · §4.2', 'Holiday List 2026 · §1']),
    ];
  }
}
