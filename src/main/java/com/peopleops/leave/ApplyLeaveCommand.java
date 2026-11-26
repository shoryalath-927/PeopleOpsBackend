package com.peopleops.leave;

import java.time.LocalDate;

/**
 * Command record passed to {@link com.peopleops.guard.PolicyGuard#checkApplyLeave} and
 * {@code LeaveService.applyLeave()}.
 *
 * <p>Phase 3 maps the incoming POST /api/leave/requests request body to this record.
 * Having it here in Phase 1 keeps the guard interface stable while Phase 3 is being built.
 */
public record ApplyLeaveCommand(
        Long leaveTypeId,
        LocalDate startDate,
        LocalDate endDate,
        String reason
) {}
