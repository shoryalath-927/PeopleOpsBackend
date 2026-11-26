package com.peopleops.policydoc;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * Stub entity — Member 2 (RAG pipeline) implements upload, versioning, and chunking.
 * The table and FK constraints are already in V1__init.sql.
 */
@Entity
@Table(name = "policy_document")
@Getter @Setter
@Builder @NoArgsConstructor @AllArgsConstructor
public class PolicyDocument {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "org_id", nullable = false)
    private Long orgId;

    @Column(nullable = false, length = 500)
    private String name;

    @Column(nullable = false, length = 50)
    private String version;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "uploaded_by", nullable = false)
    private Long uploadedBy;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
