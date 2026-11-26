import { HttpErrorResponse } from '@angular/common/http';

/** Turns a backend ApiResponse error (or a network failure) into one readable sentence. */
export function apiErrorMessage(e: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!(e instanceof HttpErrorResponse)) return (e as Error)?.message || fallback;
  if (e.status === 0) return 'Can’t reach the server. Is the backend running on :8080?';
  const body = e.error;
  if (body?.message && body.errorCode !== 'INTERNAL_ERROR') return body.message;
  if (e.status === 401) return 'Your session has expired. Please log in again.';
  if (e.status === 403) return 'You don’t have permission to do that.';
  if (e.status === 404) return 'Not found.';
  return fallback;
}
