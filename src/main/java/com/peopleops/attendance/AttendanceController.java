package com.peopleops.attendance;

import com.peopleops.config.ApiResponse;
import com.peopleops.employee.Employee;
import com.peopleops.employee.EmployeeRepository;
import com.peopleops.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/attendance")
@RequiredArgsConstructor
public class AttendanceController {

    private final AttendanceRepository attendanceRepository;
    private final EmployeeRepository employeeRepository;

    /** Team attendance — MANAGER sees direct reports; HR_ADMIN sees whole org. */
    @GetMapping("/team")
    @PreAuthorize("hasAnyRole('MANAGER','HR_ADMIN')")
    public ResponseEntity<ApiResponse<List<AttendanceRecord>>> teamAttendance(
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month,
            @AuthenticationPrincipal AuthenticatedUser user) {

        int y = year  != null ? year  : LocalDate.now().getYear();
        int m = month != null ? month : LocalDate.now().getMonthValue();
        LocalDate from = LocalDate.of(y, m, 1);
        LocalDate to   = from.withDayOfMonth(from.lengthOfMonth());

        List<Long> empIds;
        if ("HR_ADMIN".equals(user.roleName())) {
            empIds = employeeRepository.findByOrgId(user.orgId())
                    .stream().map(Employee::getId).toList();
        } else {
            empIds = employeeRepository.findByOrgIdAndManagerId(user.orgId(), user.employeeId())
                    .stream().map(Employee::getId).toList();
        }

        if (empIds.isEmpty()) {
            return ResponseEntity.ok(ApiResponse.ok(List.of()));
        }

        return ResponseEntity.ok(ApiResponse.ok(
                attendanceRepository.findByOrgIdAndEmployeeIdInAndDateBetweenOrderByDateAscEmployeeIdAsc(
                        user.orgId(), empIds, from, to)));
    }

    @PostMapping("/checkin")
    public ResponseEntity<ApiResponse<AttendanceRecord>> checkIn(
            @AuthenticationPrincipal AuthenticatedUser user) {
        LocalDate today = LocalDate.now();
        AttendanceRecord record = attendanceRepository
                .findByOrgIdAndEmployeeIdAndDate(user.orgId(), user.employeeId(), today)
                .orElse(AttendanceRecord.builder()
                        .orgId(user.orgId()).employeeId(user.employeeId())
                        .date(today).status(AttendanceRecord.AttendanceStatus.PRESENT).build());

        if (record.getCheckIn() != null) {
            throw new IllegalArgumentException("Already checked in today");
        }
        record.setCheckIn(LocalDateTime.now());
        return ResponseEntity.ok(ApiResponse.ok(attendanceRepository.save(record), "Checked in"));
    }

    @PostMapping("/checkout")
    public ResponseEntity<ApiResponse<AttendanceRecord>> checkOut(
            @AuthenticationPrincipal AuthenticatedUser user) {
        AttendanceRecord record = attendanceRepository
                .findByOrgIdAndEmployeeIdAndDate(user.orgId(), user.employeeId(), LocalDate.now())
                .orElseThrow(() -> new IllegalArgumentException("No check-in found for today"));

        if (record.getCheckOut() != null) {
            throw new IllegalArgumentException("Already checked out today");
        }
        record.setCheckOut(LocalDateTime.now());
        if (record.getCheckIn() != null) {
            long hours = java.time.Duration.between(record.getCheckIn(), record.getCheckOut()).toHours();
            record.setStatus(hours >= 4 ? AttendanceRecord.AttendanceStatus.PRESENT
                    : AttendanceRecord.AttendanceStatus.HALF_DAY);
        }
        return ResponseEntity.ok(ApiResponse.ok(attendanceRepository.save(record), "Checked out"));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<AttendanceRecord>>> myAttendance(
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month,
            @AuthenticationPrincipal AuthenticatedUser user) {
        if (year != null && month != null) {
            LocalDate from = LocalDate.of(year, month, 1);
            LocalDate to = from.withDayOfMonth(from.lengthOfMonth());
            return ResponseEntity.ok(ApiResponse.ok(
                    attendanceRepository.findByOrgIdAndEmployeeIdAndDateBetweenOrderByDateDesc(
                            user.orgId(), user.employeeId(), from, to)));
        }
        return ResponseEntity.ok(ApiResponse.ok(
                attendanceRepository.findByOrgIdAndEmployeeIdOrderByDateDesc(user.orgId(), user.employeeId())));
    }
}
