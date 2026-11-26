export type RequestStatus = 'Approved' | 'Pending' | 'Rejected';

export interface User {
  name: string;
  role: string;
  team: string;
  location: string;
  manager: string;
  company: string;
}

export interface LeaveType {
  key: string;
  name: string;
  perYear: number;
  used: number;
  note: string;
}

export interface Holiday {
  date: string; // yyyy-MM-dd
  name: string;
}

export interface LeaveRequest {
  id: string;
  type: string;
  from: string;
  to: string;
  days: number;
  status: RequestStatus;
  approver: string;
  reason: string;
  applied: string;
}

export interface Approval {
  id: string;
  employee: string;
  team: string;
  type: string;
  from: string;
  to: string;
  days: number;
  reason: string;
  status: RequestStatus;
}

export interface AttendanceDay {
  date: string;
  checkIn: string;
  checkOut: string;
  hours: string;
  status: 'Present' | 'Late' | 'Leave' | 'Holiday' | 'Weekend';
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  detail: string;
}

export interface Policy {
  id: string;
  title: string;
  section: string;
  version: string;
  updated: string;
  summary: string;
}

export interface LeaveAction {
  type: string;
  from: string;
  to: string;
  days: number;
  note: string;
  checks: string[];
  state: 'draft' | 'applied';
  requestId?: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  citations?: string[];
  action?: LeaveAction;
  blocked?: string;
}

export interface Chat {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  typing?: boolean;
}

export interface Reminder {
  id: string;
  label: string;
  title: string;
  cta: string;
  link: string;
}
