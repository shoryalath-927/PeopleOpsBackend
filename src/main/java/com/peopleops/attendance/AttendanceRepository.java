package com.peopleops.attendance;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AttendanceRepository extends JpaRepository<AttendanceRecord, Long> {
    List<AttendanceRecord> findByOrgIdAndEmployeeIdOrderByDateDesc(Long orgId, Long employeeId);
    Optional<AttendanceRecord> findByOrgIdAndEmployeeIdAndDate(Long orgId, Long employeeId, LocalDate date);
    List<AttendanceRecord> findByOrgIdAndEmployeeIdAndDateBetweenOrderByDateDesc(
            Long orgId, Long employeeId, LocalDate from, LocalDate to);

    List<AttendanceRecord> findByOrgIdAndEmployeeIdInAndDateBetweenOrderByDateAscEmployeeIdAsc(
            Long orgId, List<Long> employeeIds, LocalDate from, LocalDate to);
}
