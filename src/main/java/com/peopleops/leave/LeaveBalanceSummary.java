package com.peopleops.leave;

public record LeaveBalanceSummary(
        Long balanceId,
        Long leaveTypeId,
        String code,
        String name,
        int allocated,
        int carriedForward,
        int used,
        int available,
        int maxConsecutiveDays,
        boolean allowedInProbation,
        Integer requiresDocumentAfterDays,
        int year
) {
    public static LeaveBalanceSummary from(LeaveBalance b, LeaveType t) {
        return new LeaveBalanceSummary(
                b.getId(), t.getId(), t.getCode(), t.getName(),
                b.getAllocated(), b.getCarriedForward(), b.getUsed(), b.available(),
                t.getMaxConsecutiveDays(), t.isAllowedInProbation(),
                t.getRequiresDocumentAfterDays(), b.getYear()
        );
    }
}
