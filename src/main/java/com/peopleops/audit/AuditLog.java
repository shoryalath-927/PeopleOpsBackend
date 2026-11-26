package com.peopleops.audit;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * Insert-only audit trail — never updated after creation.
 * Every state-changing action writes one row, whether allowed or blocked.
 */
@Entity
@Table(name = "audit_log")
@Getter
@Builder @NoArgsConstructor @AllArgsConstructor
public class AuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "org_id", nullable = false)
    private Long orgId;

    @Column(name = "actor_employee_id", nullable = false)
    private Long actorEmployeeId;

    /** Action name — e.g. APPLY_LEAVE, APPROVE_LEAVE, CANCEL_LEAVE */
    @Column(nullable = false, length = 100)
    private String action;

    @Column(name = "target_employee_id")
    private Long targetEmployeeId;

    @Column(name = "payload_json", columnDefinition = "TEXT")
    private String payloadJson;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Outcome outcome;

    @Column(length = 500)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Source source;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public enum Outcome { ALLOWED, BLOCKED, FAILED }
    public enum Source  { API, AGENT }
}
