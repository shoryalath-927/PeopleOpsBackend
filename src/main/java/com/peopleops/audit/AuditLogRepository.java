package com.peopleops.audit;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    List<AuditLog> findByOrgIdOrderByCreatedAtDesc(Long orgId);
    List<AuditLog> findByOrgIdAndActorEmployeeIdOrderByCreatedAtDesc(Long orgId, Long actorEmployeeId);
}
