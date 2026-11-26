package com.peopleops.invitation;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface InvitationRepository extends JpaRepository<EmployeeInvitation, Long> {
    Optional<EmployeeInvitation> findByToken(String token);
    List<EmployeeInvitation> findByOrgIdOrderByCreatedAtDesc(Long orgId);
    boolean existsByEmailAndOrgIdAndStatus(String email, Long orgId, EmployeeInvitation.Status status);
}
