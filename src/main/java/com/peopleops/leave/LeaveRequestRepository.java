package com.peopleops.leave;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface LeaveRequestRepository extends JpaRepository<LeaveRequest, Long> {
    List<LeaveRequest> findByOrgIdAndEmployeeId(Long orgId, Long employeeId);
    List<LeaveRequest> findByOrgId(Long orgId);
    Optional<LeaveRequest> findByIdAndOrgId(Long id, Long orgId);

    @Query("""
        SELECT COUNT(lr) FROM LeaveRequest lr
        WHERE lr.orgId = :orgId AND lr.employeeId = :employeeId
        AND lr.status IN ('PENDING','APPROVED')
        AND lr.startDate <= :endDate AND lr.endDate >= :startDate
    """)
    long countOverlapping(@Param("orgId") Long orgId, @Param("employeeId") Long employeeId,
                          @Param("startDate") LocalDate startDate, @Param("endDate") LocalDate endDate);

    @Query("""
        SELECT lr FROM LeaveRequest lr
        WHERE lr.orgId = :orgId AND lr.employeeId IN :employeeIds
    """)
    List<LeaveRequest> findByOrgIdAndEmployeeIdIn(@Param("orgId") Long orgId,
                                                   @Param("employeeIds") List<Long> employeeIds);
}
