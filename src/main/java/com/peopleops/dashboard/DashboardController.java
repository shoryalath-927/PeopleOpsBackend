package com.peopleops.dashboard;

import com.peopleops.attendance.AttendanceRecord;
import com.peopleops.attendance.AttendanceRepository;
import com.peopleops.config.ApiResponse;
import com.peopleops.employee.Employee;
import com.peopleops.employee.EmployeeRepository;
import com.peopleops.leave.*;
import com.peopleops.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final EmployeeRepository employeeRepo;
    private final LeaveRequestRepository leaveRequestRepo;
    private final AttendanceRepository attendanceRepo;
    private final LeaveTypeRepository leaveTypeRepo;

    public record LeaveTypeStat(String name, String code, int daysUsed) {}

    public record DashboardDto(
            int headcount,
            int onLeaveToday,
            List<String> onLeaveTodayNames,
            int checkedInToday,
            int pendingApprovals,
            List<LeaveTypeStat> leaveByType,
            String generatedAt
    ) {}

    @GetMapping
    public ResponseEntity<ApiResponse<DashboardDto>> summary(
            @AuthenticationPrincipal AuthenticatedUser user) {

        LocalDate today = LocalDate.now();
        int year = today.getYear();

        List<Employee> employees = employeeRepo.findByOrgId(user.orgId())
                .stream().filter(Employee::isActive).toList();
        int headcount = employees.size();

        List<Long> empIds = employees.stream().map(Employee::getId).toList();
        Map<Long, String> nameById = employees.stream()
                .collect(Collectors.toMap(Employee::getId, Employee::getName));

        List<LeaveRequest> allLeaves = leaveRequestRepo.findByOrgId(user.orgId());

        // On leave today (approved, covering today)
        List<LeaveRequest> onLeaveTodayList = allLeaves.stream()
                .filter(r -> r.getStatus() == LeaveRequest.LeaveStatus.APPROVED
                        && !r.getStartDate().isAfter(today)
                        && !r.getEndDate().isBefore(today))
                .toList();
        List<String> onLeaveTodayNames = onLeaveTodayList.stream()
                .limit(5)
                .map(r -> nameById.getOrDefault(r.getEmployeeId(), "Employee #" + r.getEmployeeId()))
                .toList();

        // Checked in today (attendance record exists and has checkIn)
        List<AttendanceRecord> todayRecords = empIds.isEmpty() ? List.of()
                : attendanceRepo.findByOrgIdAndEmployeeIdInAndDateBetweenOrderByDateAscEmployeeIdAsc(
                        user.orgId(), empIds, today, today);
        int checkedInToday = (int) todayRecords.stream()
                .filter(r -> r.getCheckIn() != null)
                .count();

        // Pending approvals
        int pendingApprovals = (int) allLeaves.stream()
                .filter(r -> r.getStatus() == LeaveRequest.LeaveStatus.PENDING)
                .count();

        // Leave taken by type (approved, current year)
        LocalDate yearStart = LocalDate.of(year, 1, 1);
        LocalDate yearEnd   = LocalDate.of(year, 12, 31);
        List<LeaveType> types = leaveTypeRepo.findByOrgId(user.orgId());
        List<LeaveTypeStat> leaveByType = types.stream().map(t -> {
            int used = allLeaves.stream()
                    .filter(r -> r.getLeaveTypeId().equals(t.getId())
                            && r.getStatus() == LeaveRequest.LeaveStatus.APPROVED
                            && !r.getStartDate().isAfter(yearEnd)
                            && !r.getEndDate().isBefore(yearStart))
                    .mapToInt(LeaveRequest::getDays)
                    .sum();
            return new LeaveTypeStat(t.getName(), t.getCode(), used);
        }).toList();

        return ResponseEntity.ok(ApiResponse.ok(new DashboardDto(
                headcount,
                onLeaveTodayList.size(),
                onLeaveTodayNames,
                checkedInToday,
                pendingApprovals,
                leaveByType,
                LocalDateTime.now().toString()
        )));
    }
}
