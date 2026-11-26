package com.peopleops.guard;

/**
 * Result of a {@link PolicyGuard} check.
 *
 * <p>When {@code allowed} is {@code false}, the service returns HTTP 422 with
 * {@code {"code": "...", "reason": "..."}} in the response body.
 *
 * <p>Machine-readable {@code code} values (define more in DefaultPolicyGuard):
 * <ul>
 *   <li>{@code INSUFFICIENT_BALANCE} — not enough leave days remaining</li>
 *   <li>{@code MAX_CONSECUTIVE_EXCEEDED} — request longer than policy allows</li>
 *   <li>{@code OVERLAP} — overlaps with an existing PENDING or APPROVED request</li>
 *   <li>{@code PROBATION_RESTRICTED} — leave type not permitted during probation</li>
 *   <li>{@code SELF_ONLY} — cannot apply leave for another employee</li>
 *   <li>{@code DATE_INVALID} — start > end or start more than 7 days in the past</li>
 * </ul>
 */
public record GuardResult(boolean allowed, String code, String reason) {

    public static GuardResult allow() {
        return new GuardResult(true, null, null);
    }

    public static GuardResult block(String code, String reason) {
        return new GuardResult(false, code, reason);
    }
}
