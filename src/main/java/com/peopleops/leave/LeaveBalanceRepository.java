package com.peopleops.leave;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LeaveBalanceRepository extends JpaRepository<LeaveBalance, Long> {
    List<LeaveBalance> findByOrgIdAndEmployeeIdAndYear(Long orgId, Long employeeId, int year);
    List<LeaveBalance> findByOrgIdAndYear(Long orgId, int year);
    Optional<LeaveBalance> findByOrgIdAndEmployeeIdAndLeaveTypeIdAndYear(Long orgId, Long employeeId, Long leaveTypeId, int year);
}
