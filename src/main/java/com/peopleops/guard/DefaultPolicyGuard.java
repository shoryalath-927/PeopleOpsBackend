package com.peopleops.guard;

import com.peopleops.employee.Employee;
import com.peopleops.employee.EmployeeRepository;
import com.peopleops.leave.ApplyLeaveCommand;
import com.peopleops.leave.LeaveBalanceRepository;
import com.peopleops.leave.LeaveRequestRepository;
import com.peopleops.leave.LeaveTypeRepository;
import com.peopleops.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;

@Component
@RequiredArgsConstructor
public class DefaultPolicyGuard implements PolicyGuard {

    private final LeaveTypeRepository leaveTypeRepository;
    private final LeaveBalanceRepository leaveBalanceRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final EmployeeRepository employeeRepository;

    @Override
    public GuardResult checkApplyLeave(AuthenticatedUser user, ApplyLeaveCommand cmd) {
        if (cmd.startDate() == null || cmd.endDate() == null || cmd.startDate().isAfter(cmd.endDate())) {
            return GuardResult.block("DATE_INVALID", "Start date must be before or equal to end date");
        }
        if (cmd.startDate().isBefore(LocalDate.now().minusDays(7))) {
            return GuardResult.block("DATE_INVALID", "Cannot apply leave more than 7 days in the past");
        }

        var leaveTypeOpt = leaveTypeRepository.findByIdAndOrgId(cmd.leaveTypeId(), user.orgId());
        if (leaveTypeOpt.isEmpty()) {
            return GuardResult.block("INVALID_LEAVE_TYPE", "Leave type not found");
        }
        var leaveType = leaveTypeOpt.get();

        Employee employee = employeeRepository.findByIdAndOrgId(user.employeeId(), user.orgId())
                .orElse(null);

        // Gender gate: block if the leave type is restricted to a gender the employee doesn't have
        if (employee != null
                && leaveType.getApplicableGender() != null
                && !leaveType.getApplicableGender().isBlank()
                && employee.getGender() != null
                && !employee.getGender().isBlank()
                && !leaveType.getApplicableGender().equalsIgnoreCase(employee.getGender())) {
            return GuardResult.block("GENDER_RESTRICTED",
                    "'" + leaveType.getName() + "' is only available to "
                            + leaveType.getApplicableGender().toLowerCase() + " employees");
        }

        if (employee != null && employee.isOnProbation() && !leaveType.isAllowedInProbation()) {
            return GuardResult.block("PROBATION_RESTRICTED",
                    "Leave type '" + leaveType.getName() + "' is not allowed during probation");
        }

        int days = (int) cmd.startDate().datesUntil(cmd.endDate().plusDays(1)).count();
        if (days > leaveType.getMaxConsecutiveDays()) {
            return GuardResult.block("MAX_CONSECUTIVE_EXCEEDED",
                    "Request exceeds max consecutive days of " + leaveType.getMaxConsecutiveDays());
        }

        int year = cmd.startDate().getYear();
        var balanceOpt = leaveBalanceRepository.findByOrgIdAndEmployeeIdAndLeaveTypeIdAndYear(
                user.orgId(), user.employeeId(), cmd.leaveTypeId(), year);
        if (balanceOpt.isPresent() && balanceOpt.get().available() < days) {
            return GuardResult.block("INSUFFICIENT_BALANCE",
                    "Insufficient leave balance. Available: " + balanceOpt.get().available() + ", Requested: " + days);
        }

        long overlaps = leaveRequestRepository.countOverlapping(
                user.orgId(), user.employeeId(), cmd.startDate(), cmd.endDate());
        if (overlaps > 0) {
            return GuardResult.block("OVERLAP", "Overlaps with an existing pending or approved leave request");
        }

        return GuardResult.allow();
    }
}
