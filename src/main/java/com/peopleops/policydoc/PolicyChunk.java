package com.peopleops.policydoc;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * Stub entity — Member 2 populates {@code content} and {@code embedding} via the
 * RAG ingestion pipeline.
 *
 * <p>{@code embedding} is a JSON array of floats produced by nomic-embed-text (768 dims).
 * Stored as JSON column for Phase 1; Member 2 may switch to a vector extension or
 * a dedicated vector DB and keep this as a cache.
 */
@Entity
@Table(name = "policy_chunk")
@Getter @Setter
@Builder @NoArgsConstructor @AllArgsConstructor
public class PolicyChunk {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "org_id", nullable = false)
    private Long orgId;

    @Column(name = "document_id", nullable = false)
    private Long documentId;

    @Column(length = 500)
    private String section;

    private Integer page;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    /** Float array serialised as JSON, e.g. [0.12, -0.34, ...] */
    @Column(columnDefinition = "JSON")
    private String embedding;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
