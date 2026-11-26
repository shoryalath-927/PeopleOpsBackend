package com.peopleops.leave;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record LeaveRequestResponse(
        Long id,
        Long employeeId,
        Long leaveTypeId,
        LocalDate startDate,
        LocalDate endDate,
        int days,
        String reason,
        LeaveRequest.LeaveStatus status,
        Long decidedBy,
        LocalDateTime decidedAt,
        LocalDateTime createdAt
) {
    public static LeaveRequestResponse from(LeaveRequest r) {
        return new LeaveRequestResponse(r.getId(), r.getEmployeeId(), r.getLeaveTypeId(),
                r.getStartDate(), r.getEndDate(), r.getDays(), r.getReason(),
                r.getStatus(), r.getDecidedBy(), r.getDecidedAt(), r.getCreatedAt());
    }
}
