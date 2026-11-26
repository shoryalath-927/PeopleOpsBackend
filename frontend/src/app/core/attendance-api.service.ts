import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { ApiResponse } from './auth.service';

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'ON_LEAVE' | 'HOLIDAY';

export interface AttendanceRecordDto {
  id: number;
  orgId: number;
  employeeId: number;
  date: string;         // yyyy-MM-dd
  checkIn: string | null;   // ISO datetime e.g. "2026-10-01T09:10:00"
  checkOut: string | null;
  status: AttendanceStatus;
}

/** Format "2026-10-01T09:10:00" → "09:10" or "—" */
export function fmtTime(dt: string | null | undefined): string {
  if (!dt) return '—';
  const t = dt.includes('T') ? dt.split('T')[1] : dt;
  return t.slice(0, 5);
}

/** Duration between two ISO datetimes → "8h 30m" or "—" */
export function fmtDuration(inDt: string | null | undefined, outDt: string | null | undefined): string {
  if (!inDt || !outDt) return '—';
  const diff = new Date(outDt).getTime() - new Date(inDt).getTime();
  if (diff <= 0) return '—';
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  return `${h}h ${m}m`;
}

@Injectable({ providedIn: 'root' })
export class AttendanceApiService {
  constructor(private http: HttpClient) {}

  myAttendance(year?: number, month?: number): Observable<AttendanceRecordDto[]> {
    let params = new HttpParams();
    if (year !== undefined) params = params.set('year', year);
    if (month !== undefined) params = params.set('month', month);
    return this.http
      .get<ApiResponse<AttendanceRecordDto[]>>('/api/attendance', { params })
      .pipe(map(r => r.data ?? []));
  }

  checkin(): Observable<AttendanceRecordDto> {
    return this.http
      .post<ApiResponse<AttendanceRecordDto>>('/api/attendance/checkin', {})
      .pipe(map(r => r.data!));
  }

  checkout(): Observable<AttendanceRecordDto> {
    return this.http
      .post<ApiResponse<AttendanceRecordDto>>('/api/attendance/checkout', {})
      .pipe(map(r => r.data!));
  }
}
