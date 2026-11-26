package com.peopleops.leave;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LeaveTypeRepository extends JpaRepository<LeaveType, Long> {
    List<LeaveType> findByOrgId(Long orgId);
    Optional<LeaveType> findByIdAndOrgId(Long id, Long orgId);
    boolean existsByCodeAndOrgId(String code, Long orgId);
}
