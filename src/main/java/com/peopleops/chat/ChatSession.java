package com.peopleops.chat;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "chat_session")
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class ChatSession {

    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "employee_id", nullable = false)
    private Long employeeId;

    @Column(name = "org_id", nullable = false)
    private Long orgId;

    @Column(nullable = false, length = 500)
    private String title;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    void prePersist() { if (createdAt == null) createdAt = LocalDateTime.now(); }
}
