import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiResponse } from './auth.service';
import { apiErrorMessage } from './api-error';

// ---- Backend shapes (com.peopleops.policydoc / chat) ----
export interface ChatMessageDto { role: 'user' | 'assistant'; content: string; createdAt: string; }
export interface ChatSessionDto { id: string; title: string; updatedAt: string; messages: ChatMessageDto[]; }

export interface LeaveTypeOption { id: number; code: string; name: string; available: number; }
export interface LeaveFormData {
  types: LeaveTypeOption[];
  prefillCode: string | null;
  prefillStartDate: string | null;
  prefillEndDate: string | null;
}

export interface TicketFormData {
  prefillSubject: string | null;
  prefillDescription: string | null;
  prefillCategory: string | null;
  prefillPriority: string | null;
}

/** POST /api/chat → data */
export interface AgentResponse {
  sessionId: string;
  reply: string;
  requiresConfirmation: boolean;
  pendingActionSummary: string | null;
  options: string[];
  leaveForm: LeaveFormData | null;
  ticketForm: TicketFormData | null;
}

// ---- UI state ----
export interface LiveMessage {
  role: 'user' | 'assistant';
  text: string;
  requiresConfirmation?: boolean;
  pendingAction?: string | null;
  options?: string[];
  leaveForm?: LeaveFormData | null;
  ticketForm?: TicketFormData | null;
  error?: boolean;
}

export interface LiveSession {
  id: string;
  title: string;
  messages: LiveMessage[];
  typing: boolean;
}

/** crypto.randomUUID only exists in secure contexts (https / localhost) — not on http://0.0.0.0 or a LAN IP. */
export function newSessionId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(b); else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * Chat state lives here, not in CopilotComponent: navigating "/" → "/chat/:id" destroys and
 * recreates the component, so an in-flight reply must land on an object that outlives it.
 */
@Injectable({ providedIn: 'root' })
export class ChatApiService {
  private historySubject = new BehaviorSubject<ChatSessionDto[]>([]);
  readonly history$ = this.historySubject.asObservable();

  /** Sessions opened in this tab, keyed by id. */
  private live = new Map<string, LiveSession>();

  constructor(private http: HttpClient) {}

  loadHistory(): void {
    this.http.get<ApiResponse<ChatSessionDto[]>>('/api/chat/history')
      .pipe(map(r => r.data ?? []))
      .subscribe({ next: h => this.historySubject.next(h), error: () => {} });
  }

  getSession(sessionId: string): Observable<ChatMessageDto[]> {
    return this.http.get<ApiResponse<ChatMessageDto[]>>(`/api/chat/sessions/${sessionId}`)
      .pipe(map(r => r.data ?? []));
  }

  getLive(id: string): LiveSession | undefined { return this.live.get(id); }

  /** Starts a new in-memory session. */
  createLive(firstMessage: string): LiveSession {
    const s: LiveSession = {
      id: newSessionId(),
      title: firstMessage.length > 40 ? firstMessage.slice(0, 40) + '…' : firstMessage,
      messages: [],
      typing: false,
    };
    this.live.set(s.id, s);
    return s;
  }

  /** Wraps messages loaded from /api/chat/sessions/:id so later sends continue the same thread. */
  adoptLive(id: string, msgs: ChatMessageDto[]): LiveSession {
    const s: LiveSession = {
      id,
      title: msgs.find(m => m.role === 'user')?.content.slice(0, 50) ?? 'Chat',
      messages: msgs.map(m => ({ role: m.role, text: m.content })),
      typing: false,
    };
    this.live.set(id, s);
    return s;
  }

  /** Appends the user message, calls POST /api/chat, appends the reply (or an error) to the same session. */
  send(session: LiveSession, message: string): void {
    session.messages.push({ role: 'user', text: message });
    session.typing = true;

    this.http.post<ApiResponse<AgentResponse>>('/api/chat', { sessionId: session.id, message })
      .pipe(map(r => r.data))
      .subscribe({
        next: resp => {
          session.typing = false;
          if (!resp) {
            session.messages.push({ role: 'assistant', text: 'The assistant returned an empty response. Please try again.', error: true });
            return;
          }
          session.messages.push({
            role: 'assistant',
            text: resp.reply || '…',
            requiresConfirmation: resp.requiresConfirmation,
            pendingAction: resp.pendingActionSummary,
            options: resp.options ?? [],
            leaveForm: resp.leaveForm ?? null,
            ticketForm: resp.ticketForm ?? null,
          });
          // Backend may assign its own id; keep both keys pointing at this session.
          if (resp.sessionId && resp.sessionId !== session.id) this.live.set(resp.sessionId, session);
          this.loadHistory();
        },
        error: e => {
          session.typing = false;
          session.messages.push({
            role: 'assistant',
            text: apiErrorMessage(e, 'Sorry, I ran into an error. Please try again.'),
            error: true,
          });
        },
      });
  }
}
