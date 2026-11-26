package com.peopleops.policydoc;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PolicyDocumentRepository extends JpaRepository<PolicyDocument, Long> {
    Optional<PolicyDocument> findByOrgIdAndActiveTrue(Long orgId);
}
