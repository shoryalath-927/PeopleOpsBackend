package com.peopleops.policydoc;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PolicyChunkRepository extends JpaRepository<PolicyChunk, Long> {
    List<PolicyChunk> findByOrgIdAndDocumentId(Long orgId, Long documentId);
    List<PolicyChunk> findByOrgId(Long orgId);
    void deleteByDocumentId(Long documentId);
}
